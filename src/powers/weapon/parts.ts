import * as THREE from 'three'
import { CORES, type BarrelId, type Build, type CellId, type CoreId } from '@/config/weapon'

/**
 * Wireframe-hologram versions of the nine Weapon Lab parts, rebuilt from simple solids to match the
 * reference art. Axis = +X is the muzzle direction. Each part reports its length so they can be chained.
 */
const CYAN = 0x38e8ff

export interface Part {
  group: THREE.Group
  length: number
}

type Geo = THREE.BufferGeometry

class PartBuilder {
  readonly group = new THREE.Group()
  /** edge lines + a faint fill so solids read as glassy holograms */
  add(
    geo: Geo,
    color: number,
    x = 0,
    y = 0,
    z = 0,
    rot: [number, number, number] = [0, 0, 0],
    fill = 0.07,
  ): this {
    const lines = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo, 20),
      new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: 0.95,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: fill,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    )
    for (const o of [lines, mesh]) {
      o.position.set(x, y, z)
      o.rotation.set(...rot)
      o.renderOrder = 6
      this.group.add(o)
    }
    return this
  }
  /** cylinder along X */
  tube(r: number, len: number, color: number, x = 0, y = 0, z = 0, seg = 12, rTop = r): this {
    return this.add(new THREE.CylinderGeometry(rTop, r, len, seg), color, x, y, z, [
      0,
      0,
      Math.PI / 2,
    ])
  }
  box(w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0): this {
    return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z)
  }
  ring(
    r: number,
    tube: number,
    color: number,
    x = 0,
    y = 0,
    z = 0,
    rot: [number, number, number] = [0, Math.PI / 2, 0],
  ): this {
    return this.add(new THREE.TorusGeometry(r, tube, 6, 20), color, x, y, z, rot, 0.04)
  }
  done(length: number): Part {
    return { group: this.group, length }
  }
}

const CORE_PARTS: Record<CoreId, () => Part> = {
  // Octagonal housing, glass chamber with a plasma sphere between two electrodes, fins on top.
  plasma: () => {
    const c = CORES.plasma.color
    const b = new PartBuilder()
    b.tube(0.42, 0.8, CYAN, 0, 0, 0, 8)
    b.box(0.5, 0.44, 0.44, CYAN, 0.08, 0, 0)
    b.add(new THREE.IcosahedronGeometry(0.19, 1), c, 0.08, 0, 0, [0, 0, 0], 0.18)
    b.add(new THREE.ConeGeometry(0.07, 0.16, 8), c, -0.12, 0, 0, [0, 0, -Math.PI / 2])
    b.add(new THREE.ConeGeometry(0.07, 0.16, 8), c, 0.28, 0, 0, [0, 0, Math.PI / 2])
    for (let i = 0; i < 5; i++) b.box(0.04, 0.16, 0.3, CYAN, 0.12 + i * 0.1, 0.5, 0)
    b.tube(0.17, 0.22, CYAN, -0.54, 0, 0, 10)
    b.box(0.2, 0.2, 0.16, CYAN, 0.54, 0, 0)
    return b.done(1.1)
  },
  // Vertical coil of stacked rings around a spark, in side drums and a frame.
  ion: () => {
    const c = CORES.ion.color
    const b = new PartBuilder()
    b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.8, 12), c, 0, 0, 0, [0, 0, 0], 0.05)
    for (const y of [-0.34, -0.17, 0.17, 0.34]) b.ring(0.34, 0.035, c, 0, y, 0, [Math.PI / 2, 0, 0])
    b.add(new THREE.OctahedronGeometry(0.13), c, 0, 0, 0, [0, 0, 0], 0.25)
    b.box(0.62, 0.92, 0.5, c, 0, 0, 0)
    b.tube(0.4, 0.22, c, -0.44, 0, 0, 10)
    b.tube(0.36, 0.2, c, 0.44, 0, 0, 10)
    for (const y of [-0.28, 0.28]) b.tube(0.07, 0.14, c, -0.62, y, 0, 8)
    b.tube(0.1, 0.18, c, 0.6, 0, 0, 8)
    return b.done(1.1)
  },
  // Armoured housing with three glowing heat cylinders and ribbed collars.
  fire: () => {
    const c = CORES.fire.color
    const b = new PartBuilder()
    b.tube(0.42, 0.74, c, 0, 0, 0, 8)
    for (const y of [-0.24, 0, 0.24]) b.tube(0.09, 0.5, c, 0.02, y, 0.12, 8)
    b.box(0.2, 0.6, 0.2, c, -0.3, 0, 0)
    b.tube(0.36, 0.18, c, -0.52, 0, 0, 8)
    b.tube(0.3, 0.16, c, 0.52, 0, 0, 8)
    for (const x of [-0.5, -0.56]) b.ring(0.4, 0.02, c, x, 0, 0)
    return b.done(1.1)
  },
}

const BARREL_PARTS: Record<BarrelId, () => Part> = {
  // Long thin precision barrel with stabiliser fins and a lens at the tip.
  beam: () => {
    const b = new PartBuilder()
    b.tube(0.1, 1.45, CYAN, 0.05, 0, 0, 10)
    b.tube(0.28, 0.26, CYAN, -0.78, 0, 0, 10)
    b.box(1.0, 0.2, 0.2, CYAN, -0.1, 0, 0)
    for (const s of [-1, 1]) {
      b.box(0.9, 0.2, 0.015, CYAN, 0.05, s * 0.16, 0)
      b.box(0.9, 0.015, 0.2, CYAN, 0.05, 0, s * 0.16)
    }
    b.add(new THREE.ConeGeometry(0.1, 0.18, 10), CYAN, 0.84, 0, 0, [0, 0, -Math.PI / 2], 0.2)
    return b.done(1.8)
  },
  // Short body that flares out to a wide muzzle with four emitters.
  scatter: () => {
    const b = new PartBuilder()
    b.tube(0.3, 0.14, CYAN, -0.45, 0, 0, 10)
    b.tube(0.25, 0.6, CYAN, -0.12, 0, 0, 10)
    b.tube(0.25, 0.4, CYAN, 0.3, 0, 0, 10, 0.45)
    for (const [y, z] of [
      [0.18, 0.18],
      [-0.18, 0.18],
      [0.18, -0.18],
      [-0.18, -0.18],
    ] as const)
      b.tube(0.06, 0.12, CYAN, 0.5, y, z, 8)
    b.box(0.5, 0.12, 0.3, CYAN, -0.15, 0.3, 0)
    return b.done(1.0)
  },
  // Thick tube with armour plates and a slotted muzzle brake.
  cannon: () => {
    const b = new PartBuilder()
    b.tube(0.4, 0.16, CYAN, -0.62, 0, 0, 10)
    b.tube(0.28, 0.9, CYAN, -0.2, 0, 0, 10)
    b.box(0.6, 0.1, 0.4, CYAN, -0.2, 0.34, 0)
    b.box(0.6, 0.1, 0.4, CYAN, -0.2, -0.34, 0)
    b.tube(0.33, 0.4, CYAN, 0.5, 0, 0, 10)
    for (let i = 0; i < 3; i++) b.box(0.06, 0.1, 0.4, CYAN, 0.42 + i * 0.12, 0, 0)
    b.ring(0.33, 0.02, CYAN, 0.7, 0, 0)
    return b.done(1.4)
  },
}

const CELL_PARTS: Record<CellId, () => Part> = {
  // Capsule battery with a charge-bar strip and a pin connector on the right.
  compact: () => {
    const b = new PartBuilder()
    b.add(new THREE.CapsuleGeometry(0.28, 0.5, 4, 12), CYAN, -0.05, 0, 0, [0, 0, Math.PI / 2])
    for (let i = 0; i < 8; i++) b.box(0.035, 0.1, 0.02, CYAN, -0.25 + i * 0.06, 0, 0.28)
    b.tube(0.14, 0.14, CYAN, 0.45, 0, 0, 8)
    for (const y of [-0.06, 0, 0.06]) b.tube(0.012, 0.1, CYAN, 0.55, y, 0, 4)
    return b.done(1.0)
  },
  // Two parallel cylinders joined by a bridge.
  dual: () => {
    const b = new PartBuilder()
    for (const y of [-0.23, 0.23]) {
      b.tube(0.22, 0.8, CYAN, -0.1, y, 0, 12)
      b.tube(0.08, 0.3, CYAN, -0.1, y, 0, 8)
      b.ring(0.23, 0.02, CYAN, -0.48, y, 0)
    }
    b.box(0.2, 0.7, 0.5, CYAN, 0.38, 0, 0)
    b.tube(0.1, 0.12, CYAN, 0.52, 0, 0, 8)
    return b.done(1.0)
  },
  // Big octagonal reactor with a glowing triangle core, a ring and cooling fins.
  reactor: () => {
    const b = new PartBuilder()
    b.tube(0.55, 0.6, CYAN, -0.12, 0, 0, 8)
    b.ring(0.42, 0.04, CYAN, 0.2, 0, 0)
    b.add(
      new THREE.CylinderGeometry(0.22, 0.22, 0.1, 3),
      CYAN,
      0.2,
      0,
      0,
      [0, 0, Math.PI / 2],
      0.25,
    )
    for (let i = 0; i < 7; i++) b.box(0.04, 0.2, 0.34, CYAN, -0.34 + i * 0.08, 0.66, 0)
    b.tube(0.2, 0.26, CYAN, 0.5, 0, 0, 8)
    b.ring(0.22, 0.03, CYAN, 0.62, 0, 0)
    return b.done(1.1)
  },
}

/** Assembled weapon: cell (rear) → core → barrel (muzzle), centred on the origin. */
export function buildWeapon(b: Build): THREE.Group {
  const cell = CELL_PARTS[b.cell]()
  const core = CORE_PARTS[b.core]()
  const barrel = BARREL_PARTS[b.barrel]()
  const total = cell.length + core.length + barrel.length
  let x = -total / 2
  const root = new THREE.Group()
  for (const p of [cell, core, barrel]) {
    p.group.position.x = x + p.length / 2
    root.add(p.group)
    x += p.length
  }
  root.userData.length = total
  return root
}

export function disposeWeapon(g: THREE.Group): void {
  g.traverse((o) => {
    const m = o as THREE.Mesh | THREE.LineSegments
    if (m.geometry) m.geometry.dispose()
    const mat = (m as THREE.Mesh).material as THREE.Material | undefined
    mat?.dispose()
  })
}

export const PART_ART: Record<CoreId | BarrelId | CellId, string> = {
  plasma: 'plasma-core.webp',
  ion: 'ion-core.webp',
  fire: 'fire-core.webp',
  beam: 'beam-barrel.webp',
  scatter: 'scatter-barrel.webp',
  cannon: 'cannon-barrel.webp',
  compact: 'compact-cell.webp',
  dual: 'dual-cell.webp',
  reactor: 'reactor-cell.webp',
}
