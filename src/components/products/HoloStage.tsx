import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'
import { QUALITY } from '@/config/quality'
import { coverRect } from '@/core/tracking/coords'
import { runtime } from '@/core/tracking/runtime'
import { useSettings } from '@/stores/settings'

/** Arc layout (world units; stage height ≈ 4.4 at the arc). */
const STEP = 0.62 // radians between neighbouring items
const RADIUS = 3.2
const SCREEN_H = 1.9
const SIDE_SHIFT = -1.35 // arc moves left to make room for the info panel
const FLY_S = 0.65
const REVEAL_S = 0.9
const STAGGER_S = 0.22
const BASE_Y = -1.75
const MOTES = 70
/** Podium steps under the projector: [radius, height, top offset from BASE_Y]. */
const PODIUM = [
  [1.75, 0.18, -0.02],
  [2.3, 0.22, -0.2],
] as const
const TWIST_PER_WIDTH = 4 // radians of twist for a full screen-width hand move
const INDEX_TIP = 8

/** Drawn instead of a screenshot for products without screens. */
export interface LogoCard {
  logo: string
  logoBg: string
  name: string
  tag: string
  line: string
}

/** One arc slot: a product stack on the hub, or a single screen on a product page. */
export interface HoloItem {
  key: string
  images: string[]
  card?: LogoCard
}

/** Shared per-frame state, written by the arc and read by its items. Never React state. */
interface ArcState {
  cur: number
  target: number
  grab: number
  grabT: number
  twist: number
  shift: number
  rects: { x: number; y: number; w: number; h: number }[]
}

/** Mouse stand-in for the hand: set by the screen's DOM handlers. */
export interface PointerState {
  x: number
  /** Index of the screen the mouse is holding, or -1. */
  holding: number
}

const textures = new Map<string, Promise<THREE.Texture>>()
const loader = new THREE.TextureLoader()

function loadImage(url: string): Promise<THREE.Texture> {
  let p = textures.get(url)
  if (!p) {
    p = loader.loadAsync(url).then((t) => {
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 8
      return t
    })
    textures.set(url, p)
  }
  return p
}

function canvasTexture(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  paint(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function loadCard(card: LogoCard): Promise<THREE.Texture> {
  const key = `card:${card.name}`
  let p = textures.get(key)
  if (!p) {
    p = new Promise<HTMLImageElement>((ok, fail) => {
      const img = new Image()
      img.onload = () => ok(img)
      img.onerror = fail
      img.src = card.logo
    }).then((img) =>
      canvasTexture(1600, 1000, (g) => {
        const bg = g.createLinearGradient(0, 0, 1600, 1000)
        bg.addColorStop(0, '#062033')
        bg.addColorStop(1, '#03101b')
        g.fillStyle = bg
        g.fillRect(0, 0, 1600, 1000)
        g.strokeStyle = 'rgba(56,232,255,.12)'
        g.lineWidth = 2
        for (let x = 0; x <= 1600; x += 80) g.strokeRect(x, -2, 0, 1004)
        for (let y = 0; y <= 1000; y += 80) g.strokeRect(-2, y, 1604, 0)
        if (card.logoBg !== 'transparent') {
          g.fillStyle = card.logoBg
          g.fillRect(630, 160, 340, 340)
        }
        g.drawImage(img, 630, 160, 340, 340)
        g.textAlign = 'center'
        g.fillStyle = '#d6f6ff'
        g.font = '800 120px Orbitron, sans-serif'
        g.fillText(card.name, 800, 680)
        g.fillStyle = '#ffc94d'
        g.font = '700 54px Rajdhani, sans-serif'
        g.fillText(card.tag.split('').join(' '), 800, 780)
        g.fillStyle = '#a9c6d3'
        let px = 46
        do g.font = `600 ${px--}px Rajdhani, sans-serif`
        while (g.measureText(card.line).width > 1440 && px > 20)
        g.fillText(card.line, 800, 870)
      }),
    )
    textures.set(key, p)
  }
  return p
}

function useTextures(item: HoloItem): THREE.Texture[] {
  const [list, setList] = useState<THREE.Texture[]>([])
  useEffect(() => {
    let live = true
    const all = item.images.length
      ? item.images.map(loadImage)
      : item.card
        ? [loadCard(item.card)]
        : []
    Promise.all(all)
      .then((t) => live && setList(t))
      .catch((e: unknown) => console.error('holo texture failed', e))
    return () => {
      live = false
    }
  }, [item])
  return list
}

/** Clean when focused, hologram tint + scanlines when not, glowing edge, print-in beam. */
const VERT =
  'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }'
const FRAG = `uniform sampler2D map; uniform float uReveal, uFocus, uTime, uGrab, uBack; varying vec2 vUv;
void main(){
  float edgeY = 1.0 - uReveal;
  if (vUv.y < edgeY) discard;
  vec3 col = texture2D(map, vUv).rgb;
  float hol = max(1.0 - uFocus, uBack);
  float scan = 0.86 + 0.14 * sin(vUv.y * 700.0 - uTime * 5.0);
  vec3 tint = vec3(0.22, 0.91, 1.0) * (0.25 + dot(col, vec3(0.33)));
  col = mix(col, tint * scan, hol * 0.85);
  float e = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  col += mix(vec3(0.22, 0.91, 1.0), vec3(1.0, 0.79, 0.3), uGrab) * smoothstep(0.012, 0.0, e) * (0.6 + 0.6 * hol);
  col += vec3(0.75, 0.97, 1.0) * smoothstep(0.025, 0.0, abs(vUv.y - edgeY)) * step(uReveal, 0.999) * 2.0;
  gl_FragColor = vec4(col, (0.45 + 0.55 * uFocus) * (1.0 - uBack * 0.45));
  #include <colorspace_fragment>
}`

const screenMaterial = (back: boolean) =>
  new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    uniforms: {
      map: { value: null },
      uReveal: { value: 0 },
      uFocus: { value: 0 },
      uTime: { value: 0 },
      uGrab: { value: 0 },
      uBack: { value: back ? 1 : 0 },
    },
  })

const glow = (paint: (g: CanvasRenderingContext2D) => void, w: number, h: number) =>
  canvasTexture(w, h, paint)

function Projector() {
  const ring = useRef<THREE.Mesh>(null!)
  const ring2 = useRef<THREE.Mesh>(null!)
  const motes = useRef<THREE.Points>(null!)
  const still = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const { disc, cone, points } = useMemo(() => {
    const p = new Float32Array(MOTES * 3)
    for (let i = 0; i < MOTES; i++) {
      const a = Math.random() * Math.PI * 2
      const r = Math.random() * 1.6
      p.set([Math.cos(a) * r, BASE_Y + Math.random() * 3, Math.sin(a) * r], i * 3)
    }
    return {
      disc: glow(
        (g) => {
          const r = g.createRadialGradient(128, 128, 0, 128, 128, 128)
          r.addColorStop(0, 'rgba(191,246,255,.9)')
          r.addColorStop(0.35, 'rgba(56,232,255,.35)')
          r.addColorStop(1, 'rgba(56,232,255,0)')
          g.fillStyle = r
          g.fillRect(0, 0, 256, 256)
        },
        256,
        256,
      ),
      cone: glow(
        (g) => {
          const l = g.createLinearGradient(0, 0, 0, 256)
          l.addColorStop(0, 'rgba(56,232,255,0)')
          l.addColorStop(1, 'rgba(56,232,255,.55)')
          g.fillStyle = l
          g.fillRect(0, 0, 4, 256)
        },
        4,
        256,
      ),
      points: p,
    }
  }, [])

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    ring.current.rotation.z = t * 0.3
    ring2.current.rotation.z = -t * 0.18
    if (still) return
    const a = motes.current.geometry.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < MOTES; i++) {
      const y = a.getY(i) + dt * 0.35
      a.setY(i, y > BASE_Y + 3 ? BASE_Y : y)
    }
    a.needsUpdate = true
  })

  const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }
  return (
    <group>
      {/* Podium: two dark steps with glowing rims under the projector rings. */}
      {PODIUM.map(([r, h, y]) => (
        <group key={r} position-y={BASE_Y + y}>
          <mesh position-y={-h / 2}>
            <cylinderGeometry args={[r, r * 1.02, h, 96]} />
            <meshBasicMaterial color="#141418" />
          </mesh>
          <mesh rotation-x={Math.PI / 2}>
            <torusGeometry args={[r, 0.012, 6, 160]} />
            <meshBasicMaterial color="#67e8f9" opacity={0.7} {...additive} />
          </mesh>
        </group>
      ))}
      <mesh ref={ring} rotation-x={Math.PI / 2} position-y={BASE_Y}>
        <torusGeometry args={[1.05, 0.022, 8, 120]} />
        <meshBasicMaterial color="#38e8ff" {...additive} />
      </mesh>
      <mesh ref={ring2} rotation-x={Math.PI / 2} position-y={BASE_Y}>
        <torusGeometry args={[1.32, 0.008, 6, 120, Math.PI * 1.6]} />
        <meshBasicMaterial color="#38e8ff" opacity={0.6} {...additive} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={BASE_Y + 0.01}>
        <planeGeometry args={[3.4, 3.4]} />
        <meshBasicMaterial map={disc} opacity={0.8} {...additive} />
      </mesh>
      <mesh position-y={BASE_Y + 1.6}>
        <cylinderGeometry args={[3.1, 1, 3.2, 64, 1, true]} />
        <meshBasicMaterial map={cone} opacity={0.16} side={THREE.DoubleSide} {...additive} />
      </mesh>
      <gridHelper args={[16, 32, '#38e8ff', '#38e8ff']} position-y={BASE_Y - 0.02}>
        <lineBasicMaterial attach="material" color="#38e8ff" transparent opacity={0.1} />
      </gridHelper>
      <points ref={motes}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[points, 3]} />
        </bufferGeometry>
        <pointsMaterial color="#bff6ff" size={0.03} opacity={0.7} {...additive} />
      </points>
    </group>
  )
}

const badgeTexture = (n: number) =>
  canvasTexture(256, 64, (g) => {
    g.fillStyle = 'rgba(2,6,13,.85)'
    g.fillRect(0, 0, 256, 64)
    g.strokeStyle = '#ffc94d'
    g.lineWidth = 4
    g.strokeRect(2, 2, 252, 60)
    g.fillStyle = '#ffc94d'
    g.font = '700 34px Rajdhani, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(`${n} SCREENS`, 128, 34)
  })

const haloTexture = () =>
  canvasTexture(256, 160, (g) => {
    g.shadowColor = '#38e8ff'
    g.shadowBlur = 40
    g.fillStyle = 'rgba(56,232,255,.5)'
    g.fillRect(40, 40, 176, 80)
  })

const ease = (x: number) => 1 - (1 - x) ** 3
const tmp = new THREE.Vector3()
const corner = new THREE.Vector3()

function Item({
  item,
  index,
  st,
  stack,
  hits,
}: {
  item: HoloItem
  index: number
  st: ArcState
  stack: boolean
  hits: RefObject<(HTMLElement | null)[]>
}) {
  const tex = useTextures(item)
  const group = useRef<THREE.Group>(null!)
  const halo = useRef<THREE.Mesh>(null!)
  const frontMesh = useRef<THREE.Mesh>(null!)
  const badgeMesh = useRef<THREE.Mesh>(null)
  const front = useMemo(() => screenMaterial(false), [])
  const backs = useMemo(
    () => (stack ? item.images.slice(1).map(() => screenMaterial(true)) : []),
    [stack, item],
  )
  const backMeshes = useRef<(THREE.Mesh | null)[]>([])
  const badge = useMemo(
    () => (stack && item.images.length > 1 ? badgeTexture(item.images.length) : null),
    [stack, item],
  )
  const haloMap = useMemo(haloTexture, [])
  const born = useRef(-1)
  const { camera, size } = useThree()
  const still = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])

  const aspectOf = (t?: THREE.Texture) => {
    const img = t?.image as { width: number; height: number } | undefined
    return img ? img.width / img.height : 16 / 10
  }
  const w = SCREEN_H * aspectOf(tex[0])

  useEffect(() => {
    front.uniforms.map!.value = tex[0] ?? null
    backs.forEach((m, k) => (m.uniforms.map!.value = tex[k + 1] ?? null))
  }, [tex, front, backs])

  useEffect(
    () => () => {
      front.dispose()
      backs.forEach((m) => m.dispose())
      badge?.dispose()
      haloMap.dispose()
    },
    [front, backs, badge, haloMap],
  )

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (!tex.length) return
    if (born.current < 0) born.current = t + index * STAGGER_S
    const age = t - born.current
    const d = index - st.cur
    const ad = Math.abs(d)
    const isTarget = index === st.target
    const focus =
      Math.max(0, 1 - ad * 1.4) * (1 - Math.min(1, Math.abs(st.target - st.cur) * 3) * 0.5)
    const held = isTarget ? st.grabT : 0
    const x = Math.sin(d * STEP) * RADIUS + st.shift
    const z = Math.cos(d * STEP) * RADIUS - RADIUS
    let s = (stack ? 0.8 : st.shift < -0.01 ? 0.82 : 1) - Math.min(ad, 2) * 0.12
    const p = tmp.set(x, 0.15, z)
    let ry = -d * STEP * 0.9

    // Hit box (centre + half size, px) for the DOM button over this item, from the settled pose so it holds still.
    const g = group.current
    corner.set(x + (w * s) / 2, 0.15 + (SCREEN_H * s) / 2, z).project(camera)
    const c = p.clone().project(camera)
    const rect = {
      x: Math.round(((c.x + 1) / 2) * size.width),
      y: Math.round(((1 - c.y) / 2) * size.height),
      w: Math.round((Math.abs(corner.x - c.x) / 2) * size.width),
      h: Math.round((Math.abs(corner.y - c.y) / 2) * size.height),
    }
    const prev = st.rects[index]
    if (!prev || prev.x !== rect.x || prev.y !== rect.y || prev.w !== rect.w || prev.h !== rect.h) {
      st.rects[index] = rect
      const el = hits.current?.[index]
      if (el) {
        el.style.transform = `translate(${rect.x - rect.w}px, ${rect.y - rect.h}px)`
        el.style.width = `${rect.w * 2}px`
        el.style.height = `${rect.h * 2}px`
      }
    }

    if (!still) p.y += Math.sin(t * 1.1 + index * 1.7) * 0.035 * (1 - focus * 0.7)
    if (held > 0.01) {
      p.x = p.x * (1 - held) + st.shift * 0.5 * held
      p.z += held * 1.6
      p.y = p.y * (1 - held) + 0.25 * held
      ry = ry * (1 - held) + st.twist * held
      s += held * 0.3
    }
    // Every item flies out of the projector together; the print-in reveal is what staggers.
    const fly = Math.min(1, Math.max(0, (age + index * STAGGER_S) / FLY_S))
    if (fly < 1) {
      const k = ease(fly)
      p.set(p.x * k, 0.15, p.z * k)
      s *= 0.55 + 0.45 * k
    }
    g.position.copy(p)
    g.rotation.y = ry
    g.scale.setScalar(s)

    const order = Math.round(100 - ad * 10 + held * 50)
    const u = front.uniforms
    u.uReveal!.value = Math.min(1, Math.max(0, age / REVEAL_S))
    u.uFocus!.value = Math.min(1, focus + held)
    u.uTime!.value = t
    u.uGrab!.value = held
    backMeshes.current.forEach((m, k) => {
      if (!m) return
      m.position.set(
        (0.16 + focus * 0.08) * (k + 1),
        (0.12 + focus * 0.05) * (k + 1),
        -0.09 * (k + 1),
      )
      m.renderOrder = order - 1
      const bu = (m.material as THREE.ShaderMaterial).uniforms
      bu.uReveal!.value = u.uReveal!.value
      bu.uFocus!.value = 0.4
      bu.uTime!.value = t
    })
    halo.current.renderOrder = order - 2
    ;(halo.current.material as THREE.MeshBasicMaterial).opacity =
      0.18 + 0.3 * (1 - u.uFocus!.value) + 0.25 * held
    frontMesh.current.renderOrder = order + 1
    if (badgeMesh.current) badgeMesh.current.renderOrder = order + 2
  })

  return (
    <group ref={group} visible={tex.length > 0}>
      <mesh ref={halo} position-z={-0.02} scale={[w * 1.25, SCREEN_H * 1.4, 1]}>
        <planeGeometry />
        <meshBasicMaterial
          map={haloMap}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      {backs.map((m, k) => (
        <mesh
          key={k}
          ref={(el) => {
            backMeshes.current[k] = el
          }}
          rotation-z={-0.035 * (k + 1)}
          scale={[SCREEN_H * aspectOf(tex[k + 1]), SCREEN_H, 1]}
          material={m}
        >
          <planeGeometry />
        </mesh>
      ))}
      <mesh ref={frontMesh} scale={[w, SCREEN_H, 1]} material={front}>
        <planeGeometry />
      </mesh>
      {badge && (
        <mesh ref={badgeMesh} position={[w / 2 - 0.3, SCREEN_H / 2 + 0.16, 0.02]}>
          <planeGeometry args={[0.62, 0.155]} />
          <meshBasicMaterial map={badge} transparent depthWrite={false} />
        </mesh>
      )}
    </group>
  )
}

function Arc({
  items,
  target,
  stack,
  side,
  hits,
  pointer,
  onHold,
}: {
  items: HoloItem[]
  target: number
  stack: boolean
  side: boolean
  hits: RefObject<(HTMLElement | null)[]>
  pointer: RefObject<PointerState>
  onHold: (held: boolean) => void
}) {
  const st = useRef<ArcState>({
    cur: target,
    target,
    grab: -1,
    grabT: 0,
    twist: 0,
    shift: 0,
    rects: [],
  }).current
  const grip = useRef({ pinchWas: false, hand: false, x0: 0, twist0: 0 })
  const world = useRef<THREE.Group>(null!)

  useFrame((_, dt) => {
    st.target = target
    // Hand: pinch over the centre screen holds it while the pinch lasts; moving sideways twists it.
    // Mouse: pressing the centre screen's button does the same (PointerState.holding).
    const f = runtime.frame
    const hand = f.right ?? f.left
    const g = grip.current
    let x = pointer.current?.x ?? 0.5
    let holding = !stack && pointer.current?.holding === target
    if (hand && !stack) {
      const r = coverRect(window.innerWidth, window.innerHeight, runtime.aspect)
      const tip = hand.landmarks[INDEX_TIP]!
      const px = r.left + tip.x * r.width
      const py = r.top + tip.y * r.height
      const pinching = runtime.engine.snapshot.poses[hand.side] === 'PINCH'
      const rc = st.rects[target]
      if (pinching && !g.pinchWas && rc && Math.abs(px - rc.x) < rc.w && Math.abs(py - rc.y) < rc.h)
        g.hand = true
      if (!pinching) g.hand = false
      g.pinchWas = pinching
      if (g.hand) {
        holding = true
        x = px / window.innerWidth
      }
    }
    const was = st.grab >= 0
    if (holding && !was) {
      st.grab = target
      g.x0 = x
      g.twist0 = st.twist
      onHold(true)
    } else if (!holding && was) {
      st.grab = -1
      st.twist = 0
      onHold(false)
    }
    if (holding) st.twist = g.twist0 + (x - g.x0) * TWIST_PER_WIDTH

    const k = (rate: number) => Math.min(1, dt * rate)
    st.cur += (target - st.cur) * k(6)
    st.grabT += ((st.grab >= 0 ? 1 : 0) - st.grabT) * k(7)
    st.shift += ((side ? SIDE_SHIFT : 0) - st.shift) * k(5)
    // Gentle parallax from the pointer / hand position.
    world.current.rotation.y += ((x - 0.5) * 0.14 - world.current.rotation.y) * k(3)
  })

  return (
    <group ref={world}>
      {items.map((it, i) => (
        <Item key={it.key} item={it} index={i} st={st} stack={stack} hits={hits} />
      ))}
    </group>
  )
}

/**
 * The products hologram: a projector base and an arc of floating screens.
 * Items are positioned per frame; invisible DOM buttons (`hits`) follow them so the gesture
 * cursor, mouse, keyboard and tests all select items the same way as any other button.
 */
export function HoloStage(props: Parameters<typeof Arc>[0] & { viewKey: string }) {
  const { viewKey, ...arc } = props
  const quality = useSettings((s) => s.quality)
  return (
    <Canvas
      flat
      dpr={QUALITY[quality].dpr}
      camera={{ fov: 38, position: [0, 0.25, 6.2], near: 0.1, far: 50 }}
      gl={{ alpha: true, antialias: false }}
      className="!absolute inset-0"
    >
      <Projector />
      <Arc key={viewKey} {...arc} />
    </Canvas>
  )
}
