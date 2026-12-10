import * as THREE from 'three'

const VERT = /* glsl */ `
precision highp float;
attribute vec3 aVel;
attribute float aBirth;
attribute float aLife;
attribute float aSize;
attribute vec3 aColor;
uniform float uTime;
uniform float uPx;
uniform float uDrag;
varying float vAlpha;
varying vec3 vColor;
void main(){
  float age = uTime - aBirth;
  float k = age / aLife;
  if (k < 0.0 || k > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vAlpha = 0.0; vColor = vec3(0.0); return; }
  // Velocity decays exponentially: integral of v*exp(-drag*t) is v*(1-exp(-drag*t))/drag.
  float travel = uDrag > 0.001 ? (1.0 - exp(-uDrag * age)) / uDrag : age;
  vec3 p = position + aVel * travel;
  vAlpha = (1.0 - k) * (1.0 - k);
  vColor = aColor;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = max(aSize * uPx * (1.0 - 0.55 * k), 0.0);
}
`
const FRAG = /* glsl */ `
precision highp float;
varying float vAlpha;
varying vec3 vColor;
void main(){
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = smoothstep(1.0, 0.0, d);
  a *= a;
  gl_FragColor = vec4(vColor * vAlpha * 1.4, a * vAlpha);
}
`

export interface Spawn {
  x: number
  y: number
  vx?: number
  vy?: number
  life?: number
  /** Stage-height fraction (0.01 = 1% of stage height). */
  size?: number
  r?: number
  g?: number
  b?: number
}

const REBASE_AT = 600

/**
 * Ring-buffer particle pool simulated entirely in the vertex shader: the CPU only writes an
 * initial position/velocity/birth per particle at spawn time, so thousands of particles cost
 * nearly nothing per frame and never allocate.
 */
export class ParticleSystem {
  readonly points: THREE.Points
  private readonly capacity: number
  private head = 0
  private dirty = false
  private t0 = performance.now()
  private readonly pos: Float32Array
  private readonly vel: Float32Array
  private readonly birth: Float32Array
  private readonly life: Float32Array
  private readonly size: Float32Array
  private readonly color: Float32Array
  private readonly geo = new THREE.BufferGeometry()
  private readonly mat: THREE.ShaderMaterial
  /** Multiplier applied to every burst count (quality preset). */
  emission = 1

  constructor(capacity: number) {
    this.capacity = capacity
    this.pos = new Float32Array(capacity * 3)
    this.vel = new Float32Array(capacity * 3)
    this.birth = new Float32Array(capacity).fill(-1e6)
    this.life = new Float32Array(capacity).fill(1)
    this.size = new Float32Array(capacity)
    this.color = new Float32Array(capacity * 3)
    const attr = (a: Float32Array, n: number) =>
      new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage)
    this.geo.setAttribute('position', attr(this.pos, 3))
    this.geo.setAttribute('aVel', attr(this.vel, 3))
    this.geo.setAttribute('aBirth', attr(this.birth, 1))
    this.geo.setAttribute('aLife', attr(this.life, 1))
    this.geo.setAttribute('aSize', attr(this.size, 1))
    this.geo.setAttribute('aColor', attr(this.color, 3))
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uTime: { value: 0 }, uPx: { value: 1080 }, uDrag: { value: 2.2 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.points = new THREE.Points(this.geo, this.mat)
    this.points.frustumCulled = false
    this.points.renderOrder = 10
  }

  get now(): number {
    return (performance.now() - this.t0) / 1000
  }

  spawn(s: Spawn): void {
    const i = this.head
    this.head = (i + 1) % this.capacity
    this.pos[i * 3] = s.x
    this.pos[i * 3 + 1] = s.y
    this.pos[i * 3 + 2] = 0
    this.vel[i * 3] = s.vx ?? 0
    this.vel[i * 3 + 1] = s.vy ?? 0
    this.birth[i] = this.now
    this.life[i] = s.life ?? 0.6
    this.size[i] = s.size ?? 0.012
    this.color[i * 3] = s.r ?? 0.4
    this.color[i * 3 + 1] = s.g ?? 0.9
    this.color[i * 3 + 2] = s.b ?? 1
    this.dirty = true
  }

  /** Radial burst. `count` is scaled by the quality preset. */
  burst(
    x: number,
    y: number,
    count: number,
    speed: number,
    s: Omit<Spawn, 'x' | 'y' | 'vx' | 'vy'> = {},
  ): void {
    const n = Math.max(1, Math.round(count * this.emission))
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2
      const v = speed * (0.35 + Math.random() * 0.65)
      this.spawn({
        ...s,
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: (s.life ?? 0.7) * (0.6 + Math.random() * 0.6),
      })
    }
  }

  /** Call once per frame. Uploads only if something spawned. */
  update(pxHeight: number): void {
    const now = this.now
    if (now > REBASE_AT) this.rebase(now)
    this.mat.uniforms.uTime!.value = this.now
    this.mat.uniforms.uPx!.value = pxHeight
    if (this.dirty) {
      for (const name of ['position', 'aVel', 'aBirth', 'aLife', 'aSize', 'aColor']) {
        ;(this.geo.getAttribute(name) as THREE.BufferAttribute).needsUpdate = true
      }
      this.dirty = false
    }
  }

  /** Keep float32 shader time small so particles stay smooth after hours of uptime. */
  private rebase(now: number): void {
    for (let i = 0; i < this.capacity; i++) this.birth[i] = this.birth[i]! - now
    this.t0 += now * 1000
    this.dirty = true
  }

  dispose(): void {
    this.geo.dispose()
    this.mat.dispose()
  }
}
