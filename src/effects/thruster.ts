import * as THREE from 'three'
import { QUAD_VERT } from './shaders/plasma'

const quad = new THREE.PlaneGeometry(1, 1)

/** Teardrop jet flame pointing down: white-hot at the nozzle, orange, then a blue tip. */
const FLAME_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uTime, uSeed;
void main(){
  float y = 1.0 - vUv.y;                       // 0 at the nozzle (top), 1 at the tip
  float wob = sin(y * 16.0 - uTime * 34.0 + uSeed) * 0.07 * y;
  float x = abs(vUv.x - 0.5 + wob) * 2.0;
  float width = pow(max(1.0 - y, 0.0), 0.75);
  float body = smoothstep(width, width * 0.35, x);
  float fade = pow(1.0 - y, 0.7);
  vec3 col = mix(vec3(0.75, 0.95, 1.0), vec3(1.0, 0.5, 0.1), smoothstep(0.0, 0.4, y));
  col = mix(col, vec3(0.9, 0.2, 0.05), smoothstep(0.4, 1.0, y));
  float core = smoothstep(0.45, 0.0, x) * (1.0 - y);
  col = mix(col, vec3(1.0), core * 0.8);
  float a = body * fade;
  gl_FragColor = vec4(col * a * 3.2, a);
}
`

export interface Thruster {
  mesh: THREE.Mesh
  /** (x, y) is the nozzle; the flame extends downward by `length`. World units, stage height = 1. */
  set(x: number, y: number, length: number, width: number, time: number): void
  hide(): void
  dispose(): void
}

export function createThruster(): Thruster {
  const mat = new THREE.ShaderMaterial({
    vertexShader: QUAD_VERT,
    fragmentShader: FLAME_FRAG,
    uniforms: { uTime: { value: 0 }, uSeed: { value: Math.random() * 100 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const mesh = new THREE.Mesh(quad, mat)
  mesh.frustumCulled = false
  mesh.visible = false // pooled
  mesh.renderOrder = 3 // just behind the sprite (4) so the feet sit in front of the flame
  return {
    mesh,
    set(x, y, length, width, time) {
      mesh.visible = true
      mesh.position.set(x, y - length / 2, 0)
      mesh.scale.set(width, length, 1)
      mat.uniforms.uTime!.value = time
    },
    hide() {
      mesh.visible = false
    },
    dispose() {
      mat.dispose()
    },
  }
}
