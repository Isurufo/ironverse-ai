import { NOISE_GLSL } from './noise'

export const QUAD_VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
`

/**
 * Plasma orb on a billboard quad. The quad spans 3× the orb radius so the outer glow has
 * room. A fake sphere normal gives the swirling noise a volumetric feel without geometry.
 */
export const PLASMA_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uTime, uIntensity, uSeed;
uniform vec3 uCoreColor, uEdgeColor, uGlowColor;
${NOISE_GLSL}
void main(){
  vec2 p = (vUv - 0.5) * 6.0;      // orb radius = 1.0
  float r = length(p);
  float glow = exp(-max(r - 0.9, 0.0) * 2.4) * (0.35 + 0.5 * uIntensity);
  vec3 col = uGlowColor * glow;
  float a = glow * 0.55;
  if (r < 1.0) {
    float z = sqrt(1.0 - r * r);
    vec3 n = vec3(p, z);
    float t = uTime * (0.6 + uIntensity);
    float s1 = snoise(n * 2.2 + vec3(0.0, t, uSeed));
    float s2 = snoise(n * 4.6 - vec3(t * 1.3, 0.0, uSeed));
    float plasma = 0.5 + 0.5 * (s1 * 0.65 + s2 * 0.35);
    float rim = pow(1.0 - z, 2.2);
    float core = pow(z, 3.0);
    vec3 body = mix(uEdgeColor, uCoreColor, clamp(core * 1.2 + plasma * 0.45, 0.0, 1.0));
    body += uCoreColor * pow(plasma, 3.0) * 0.8 * uIntensity;
    body += uEdgeColor * rim * 1.4;
    float edge = smoothstep(1.0, 0.92, r);
    col = mix(col, body * (0.9 + uIntensity), edge);
    a = mix(a, 1.0, edge);
  }
  gl_FragColor = vec4(col, a);
}
`

/** Shockwave / impact ring: bright thin front with soft wake. uProgress 0→1. */
export const RING_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uProgress;
uniform vec3 uColor;
void main(){
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float front = uProgress;
  float d = r - front;
  float ring = exp(-pow(d * 18.0, 2.0));
  float wake = smoothstep(-0.35, 0.0, d) * step(d, 0.0) * 0.35;
  float fade = (1.0 - uProgress);
  float a = (ring + wake) * fade * smoothstep(1.0, 0.85, r);
  gl_FragColor = vec4(uColor * (ring * 1.6 + wake), a);
}
`

/** Energy shield: hex lattice, rim glow, expanding ripples, activation sweep. */
export const SHIELD_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uTime, uActivate, uEnergy;
uniform vec3 uRipples[4];   // x, y (−1..1 disc space), start time
uniform vec3 uColor;
${NOISE_GLSL}
float hexDist(vec2 p){
  p = abs(p);
  return max(dot(p, normalize(vec2(1.0, 1.7320508))), p.x);
}
vec4 hexCoords(vec2 uv){
  vec2 r = vec2(1.0, 1.7320508);
  vec2 h = r * 0.5;
  vec2 a = mod(uv, r) - h;
  vec2 b = mod(uv - h, r) - h;
  vec2 gv = dot(a, a) < dot(b, b) ? a : b;
  return vec4(gv, uv - gv);
}
void main(){
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;
  float reveal = smoothstep(uActivate * 1.15 - 0.15, uActivate * 1.15, 1.0 - r + 0.0);
  reveal = 1.0 - smoothstep(uActivate - 0.1, uActivate + 0.05, r);
  vec4 hc = hexCoords(p * 7.0);
  float edge = smoothstep(0.42, 0.5, hexDist(hc.xy));
  float pulse = 0.55 + 0.45 * sin(uTime * 2.0 + length(hc.zw) * 1.3);
  float fres = pow(r, 3.0);
  float n = 0.5 + 0.5 * snoise(vec3(p * 3.0, uTime * 0.5));
  float a = edge * (0.45 + 0.55 * pulse) + fres * 0.9 + 0.07 + n * 0.05;
  vec3 col = uColor * (0.4 + a);
  for (int i = 0; i < 4; i++) {
    float t = uTime - uRipples[i].z;
    if (t > 0.0 && t < 1.4) {
      float d = distance(p, uRipples[i].xy) - t * 1.3;
      float w = exp(-pow(d * 9.0, 2.0)) * (1.0 - t / 1.4);
      a += w * 1.4;
      col += vec3(1.0, 0.92, 0.8) * w;
    }
  }
  a *= reveal * (0.35 + 0.65 * uEnergy);
  gl_FragColor = vec4(col * reveal, clamp(a, 0.0, 0.95));
}
`
