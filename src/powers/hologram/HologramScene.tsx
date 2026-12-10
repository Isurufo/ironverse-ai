import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { HOLOGRAM_CONFIG } from '@/config/gestures'
import { displayToWorld } from '@/core/tracking/coords'
import { runtime } from '@/core/tracking/runtime'
import { fx } from '@/effects/fx'
import type { HandFrame, HandSide } from '@/types/tracking'
import { HologramField, type HoloHand, type HoloKind } from './hologramField'

const GEOMETRY: Record<HoloKind, () => THREE.BufferGeometry> = {
  cube: () => new THREE.BoxGeometry(1.1, 1.1, 1.1),
  ico: () => new THREE.IcosahedronGeometry(1, 0),
  octa: () => new THREE.OctahedronGeometry(1.15, 0),
}
const IDLE = new THREE.Color(0x38e8ff)
const HELD = new THREE.Color(0xffc247)
const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const

export function toHoloHand(
  h: HandFrame | null,
  pinching: boolean,
  aspect: number,
): HoloHand | null {
  if (!h) return null
  const t = h.landmarks[4]!
  const i = h.landmarks[8]!
  const w = h.landmarks[0]!
  const m = h.landmarks[9]!
  return {
    pinching,
    point: { x: (t.x + i.x) / 2, y: (t.y + i.y) / 2 },
    // 0 = fingers up; positive = clockwise on screen.
    roll: Math.atan2((m.x - w.x) * aspect, -(m.y - w.y)),
  }
}

/** Wireframe holograms the player can pinch, drag, twist and (two hands) resize. */
export function HologramScene() {
  const field = useMemo(() => new HologramField(), [])
  const visuals = useMemo(
    () =>
      field.objects.map((o) => {
        const geo = GEOMETRY[o.kind]()
        const edgeMat = new THREE.LineBasicMaterial({ color: IDLE, ...additive })
        const fillMat = new THREE.MeshBasicMaterial({ color: IDLE, opacity: 0.08, ...additive })
        const ringGeo = new THREE.TorusGeometry(1.5, 0.025, 6, 48)
        const ringMat = new THREE.MeshBasicMaterial({ color: IDLE, opacity: 0.6, ...additive })
        const group = new THREE.Group()
        const body = new THREE.Group()
        body.add(
          new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat),
          new THREE.Mesh(geo, fillMat),
        )
        const ring = new THREE.Mesh(ringGeo, ringMat)
        ring.rotation.x = 1.2
        group.add(body, ring)
        group.visible = false
        return {
          o,
          group,
          body,
          ring,
          mats: [edgeMat, fillMat, ringMat],
          disposables: [geo, ringGeo, edgeMat, fillMat, ringMat],
        }
      }),
    [field],
  )

  useEffect(() => {
    // Debug hook for e2e tests (only exists when the debug flag created window.__ironverse).
    const dbg = (window as unknown as { __ironverse?: Record<string, unknown> }).__ironverse
    if (dbg) dbg.holo = field
  }, [field])

  useEffect(
    () => () => {
      field.release()
      visuals.forEach((v) => v.disposables.forEach((d) => d.dispose()))
    },
    [field, visuals],
  )

  useFrame(() => {
    const snap = runtime.engine.snapshot
    const a = runtime.aspect
    const sides: HandSide[] = ['Left', 'Right']
    const hands = { Left: null, Right: null } as Record<HandSide, HoloHand | null>
    for (const s of sides) {
      hands[s] = toHoloHand(
        s === 'Left' ? runtime.frame.left : runtime.frame.right,
        snap.poses[s] === 'PINCH',
        a,
      )
    }
    const blocked =
      snap.shield.phase === 'ACTIVE' ||
      snap.energyBall.phase === 'ACTIVE' ||
      snap.shockwave.phase === 'CHARGING' ||
      snap.shockwave.phase === 'RELEASE'
    field.update(hands, blocked, performance.now(), a)

    const t = fx.particles?.now ?? 0
    for (const v of visuals) {
      const [x, y] = displayToWorld(v.o.x, v.o.y, a)
      const held = field.holders(v.o).length > 0
      v.group.visible = true
      v.group.position.set(x, y, 0)
      v.group.scale.setScalar(HOLOGRAM_CONFIG.baseRadius * v.o.scale)
      v.group.rotation.z = -v.o.rot
      v.body.rotation.y = t * 0.7 + v.o.id
      v.body.rotation.x = 0.5 + Math.sin(t * 0.5 + v.o.id) * 0.15
      v.ring.rotation.z = t * (held ? 2.5 : 0.8)
      const c = held ? HELD : IDLE
      v.mats.forEach((m) => m.color.copy(c))
      ;(v.mats[0] as THREE.LineBasicMaterial).opacity = held ? 1 : 0.75
      if (held && fx.particles && Math.random() < 0.5) {
        fx.particles.spawn({
          x: x + (Math.random() - 0.5) * 0.1,
          y: y + (Math.random() - 0.5) * 0.1,
          vy: 0.08,
          life: 0.5,
          size: 0.007,
          r: 1,
          g: 0.8,
          b: 0.3,
        })
      }
    }
  })

  return (
    <>
      {visuals.map((v) => (
        <primitive key={v.o.id} object={v.group} />
      ))}
    </>
  )
}
