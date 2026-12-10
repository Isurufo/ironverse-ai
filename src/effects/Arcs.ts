import * as THREE from 'three'

/**
 * Jagged electric arcs as one LineSegments mesh. Arcs are regenerated at ~24 Hz (not every
 * frame): fast flicker reads as electricity and keeps CPU cost trivial.
 */
export class ArcBundle {
  readonly object: THREE.LineSegments
  private readonly attr: THREE.BufferAttribute
  private acc = 0
  private readonly arcs: number
  private readonly segs: number

  constructor(arcs: number, segments: number, color = 0xbff6ff) {
    this.arcs = arcs
    this.segs = segments
    const verts = arcs * segments * 2
    this.attr = new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(
      THREE.DynamicDrawUsage,
    )
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', this.attr)
    this.object = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({
        color,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.object.frustumCulled = false
  }

  /** `inner`/`outer` radii in local units; `intensity` 0..1 sets opacity and how many arcs show. */
  update(dt: number, inner: number, outer: number, intensity: number): void {
    const mat = this.object.material as THREE.LineBasicMaterial
    mat.opacity = Math.min(1, intensity)
    this.object.visible = intensity > 0.02
    this.acc += dt
    if (this.acc < 1 / 24 || !this.object.visible) return
    this.acc = 0
    const a = this.attr.array as Float32Array
    const live = Math.max(1, Math.round(this.arcs * Math.min(1, intensity)))
    let w = 0
    for (let k = 0; k < this.arcs; k++) {
      const on = k < live
      const a0 = Math.random() * Math.PI * 2
      const a1 = a0 + (Math.random() - 0.5) * 1.4
      const sx = Math.cos(a0) * inner
      const sy = Math.sin(a0) * inner
      const ex = Math.cos(a1) * outer
      const ey = Math.sin(a1) * outer
      const nx = -(ey - sy)
      const ny = ex - sx
      const nl = Math.hypot(nx, ny) || 1
      let px = sx
      let py = sy
      for (let s = 1; s <= this.segs; s++) {
        const t = s / this.segs
        const jitter =
          s === this.segs ? 0 : (Math.random() - 0.5) * outer * 0.45 * Math.sin(Math.PI * t)
        const qx = sx + (ex - sx) * t + (nx / nl) * jitter
        const qy = sy + (ey - sy) * t + (ny / nl) * jitter
        if (on) {
          a[w++] = px
          a[w++] = py
          a[w++] = 0
          a[w++] = qx
          a[w++] = qy
          a[w++] = 0
        } else {
          for (let z = 0; z < 6; z++) a[w++] = 0
        }
        px = qx
        py = qy
      }
    }
    this.attr.needsUpdate = true
  }

  dispose(): void {
    this.object.geometry.dispose()
    ;(this.object.material as THREE.Material).dispose()
  }
}
