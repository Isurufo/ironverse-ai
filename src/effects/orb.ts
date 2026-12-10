import * as THREE from 'three'
import { PLASMA_FRAG, QUAD_VERT, RING_FRAG, SHIELD_FRAG } from './shaders/plasma'

const quad = new THREE.PlaneGeometry(1, 1)
const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const

export interface Orb {
  mesh: THREE.Mesh
  /** radius in world units (stage height = 1). */
  set(x: number, y: number, radius: number, intensity: number, time: number): void
  /** Recolour the orb (e.g. per equipped weapon); null restores the default look. */
  tint(color: number | null): void
  dispose(): void
}

export function createPlasmaOrb(core = 0xe9fdff, edge = 0x1a8cff, glow = 0x2fd0ff): Orb {
  const mat = new THREE.ShaderMaterial({
    vertexShader: QUAD_VERT,
    fragmentShader: PLASMA_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.5 },
      uSeed: { value: Math.random() * 100 },
      uCoreColor: { value: new THREE.Color(core) },
      uEdgeColor: { value: new THREE.Color(edge) },
      uGlowColor: { value: new THREE.Color(glow) },
    },
    ...additive,
  })
  const mesh = new THREE.Mesh(quad, mat)
  mesh.frustumCulled = false
  mesh.visible = false // shown on first set(); pooled orbs must not flash at the origin
  mesh.renderOrder = 5
  return {
    mesh,
    tint(color) {
      const edgeC = mat.uniforms.uEdgeColor!.value as THREE.Color
      const glowC = mat.uniforms.uGlowColor!.value as THREE.Color
      if (color === null) {
        edgeC.set(edge)
        glowC.set(glow)
      } else {
        edgeC.set(color)
        glowC.set(color)
      }
    },
    set(x, y, radius, intensity, time) {
      mesh.visible = true
      mesh.position.set(x, y, 0)
      mesh.scale.setScalar(radius * 6) // quad spans 3× radius each side → 6× across the diameter
      mat.uniforms.uTime!.value = time
      mat.uniforms.uIntensity!.value = intensity
    },
    dispose() {
      mat.dispose()
    },
  }
}

export interface RingFx {
  mesh: THREE.Mesh
  /** progress 0..1 expands the ring to `radius`. */
  set(x: number, y: number, radius: number, progress: number): void
  dispose(): void
}

export function createRingFx(color = 0x6beaff): RingFx {
  const mat = new THREE.ShaderMaterial({
    vertexShader: QUAD_VERT,
    fragmentShader: RING_FRAG,
    uniforms: { uProgress: { value: 0 }, uColor: { value: new THREE.Color(color) } },
    ...additive,
  })
  const mesh = new THREE.Mesh(quad, mat)
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.renderOrder = 4
  return {
    mesh,
    set(x, y, radius, progress) {
      mesh.visible = progress > 0 && progress < 1
      mesh.position.set(x, y, 0)
      mesh.scale.setScalar(radius * 2)
      mat.uniforms.uProgress!.value = progress
    },
    dispose() {
      mat.dispose()
    },
  }
}

export interface ShieldFx {
  mesh: THREE.Mesh
  set(x: number, y: number, radius: number, activate: number, energy: number, time: number): void
  hit(x: number, y: number, time: number): void
  dispose(): void
}

export function createShieldFx(color = 0x4de0ff): ShieldFx {
  const ripples = Array.from({ length: 4 }, () => new THREE.Vector3(0, 0, -100))
  let next = 0
  const mat = new THREE.ShaderMaterial({
    vertexShader: QUAD_VERT,
    fragmentShader: SHIELD_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uActivate: { value: 0 },
      uEnergy: { value: 1 },
      uRipples: { value: ripples },
      uColor: { value: new THREE.Color(color) },
    },
    ...additive,
  })
  const mesh = new THREE.Mesh(quad, mat)
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.renderOrder = 3
  return {
    mesh,
    set(x, y, radius, activate, energy, time) {
      mesh.visible = activate > 0.01
      mesh.position.set(x, y, 0)
      mesh.scale.setScalar(radius * 2)
      mat.uniforms.uActivate!.value = activate
      mat.uniforms.uEnergy!.value = energy
      mat.uniforms.uTime!.value = time
    },
    hit(x, y, time) {
      ripples[next]!.set(x, y, time)
      next = (next + 1) % ripples.length
    },
    dispose() {
      mat.dispose()
    },
  }
}

/** Three tilted rings that spin: reads as a holographic arc-reactor halo under ortho projection. */
export function createRings(color = 0x7defff): {
  group: THREE.Group
  update(t: number, intensity: number): void
  dispose(): void
} {
  const group = new THREE.Group()
  const geo = new THREE.TorusGeometry(1, 0.012, 6, 64)
  const mats: THREE.MeshBasicMaterial[] = []
  const tilts: Array<[number, number, number]> = [
    [1.1, 0.2, 0.9],
    [0.4, 1.2, -0.7],
    [0.0, 0.0, 0.5],
  ]
  tilts.forEach(([rx, ry, speed], i) => {
    const m = new THREE.MeshBasicMaterial({ color, ...additive })
    mats.push(m)
    const mesh = new THREE.Mesh(geo, m)
    mesh.rotation.set(rx, ry, 0)
    mesh.scale.setScalar(1 + i * 0.22)
    mesh.userData.speed = speed
    mesh.renderOrder = 6
    group.add(mesh)
  })
  return {
    group,
    update(t, intensity) {
      group.visible = intensity > 0.02
      group.children.forEach((c) => {
        c.rotation.z = t * (c.userData.speed as number) * (1 + intensity)
      })
      mats.forEach((m) => (m.opacity = Math.min(1, 0.25 + intensity * 0.6)))
    },
    dispose() {
      geo.dispose()
      mats.forEach((m) => m.dispose())
    },
  }
}
