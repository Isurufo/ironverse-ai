import { FINGER_CHAINS, LM } from '@/config/landmarks'
import type { HandSide, Vec3 } from '@/types/tracking'

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Maps v from [a,b] to [0,1], clamped. */
export const inverseLerp01 = (a: number, b: number, v: number) => clamp((v - a) / (b - a), 0, 1)

/** Converts a display-space point to aspect-corrected units (stage height = 1). */
const metric = (p: Vec3, aspect: number): Vec3 => ({ x: p.x * aspect, y: p.y, z: p.z * aspect })
const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z
const len = (a: Vec3) => Math.hypot(a.x, a.y, a.z)
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
})
const normalize = (a: Vec3): Vec3 => {
  const l = len(a) || 1
  return { x: a.x / l, y: a.y / l, z: a.z / l }
}

/** Distance in aspect-corrected units. */
export function distance(a: Vec3, b: Vec3, aspect: number): number {
  return len(sub(metric(a, aspect), metric(b, aspect)))
}

/** Interior angle at b, in degrees (180 = straight line). */
export function angleAt(a: Vec3, b: Vec3, c: Vec3, aspect: number): number {
  const ba = sub(metric(a, aspect), metric(b, aspect))
  const bc = sub(metric(c, aspect), metric(b, aspect))
  const denom = len(ba) * len(bc)
  if (denom === 0) return 180
  return (Math.acos(clamp(dot(ba, bc) / denom, -1, 1)) * 180) / Math.PI
}

export function handSize(lm: Vec3[], aspect: number): number {
  return distance(lm[LM.WRIST]!, lm[LM.MIDDLE_MCP]!, aspect)
}

export function palmCenter(lm: Vec3[]): Vec3 {
  const ids = [LM.WRIST, LM.INDEX_MCP, LM.MIDDLE_MCP, LM.RING_MCP, LM.PINKY_MCP]
  const c = { x: 0, y: 0, z: 0 }
  for (const i of ids) {
    c.x += lm[i]!.x
    c.y += lm[i]!.y
    c.z += lm[i]!.z
  }
  return { x: c.x / ids.length, y: c.y / ids.length, z: c.z / ids.length }
}

/**
 * Palm normal and how squarely the palm faces the camera.
 * Computed in the mirrored display space: for a right hand showing its palm to the camera,
 * (index knuckle − wrist) × (pinky knuckle − wrist) points along +z; left hand is the reverse.
 */
export function palmOrientation(
  lm: Vec3[],
  side: HandSide,
  aspect: number,
): { normal: Vec3; facing: number } {
  const w = metric(lm[LM.WRIST]!, aspect)
  const n = normalize(
    cross(sub(metric(lm[LM.INDEX_MCP]!, aspect), w), sub(metric(lm[LM.PINKY_MCP]!, aspect), w)),
  )
  const sign = side === 'Right' ? 1 : -1
  return {
    normal: { x: n.x * sign, y: n.y * sign, z: n.z * sign },
    facing: clamp(n.z * sign, -1, 1),
  }
}

/**
 * Per-finger straightness 0..1 from joint bend angles.
 * Fingers: mean of PIP and DIP interior angles, 100° (curled) → 165° (straight).
 * Thumb: mean of MCP and IP angles plus how far the tip sits from the index knuckle.
 */
export function fingerExtensions(
  lm: Vec3[],
  aspect: number,
): [number, number, number, number, number] {
  const out = [0, 0, 0, 0, 0] as [number, number, number, number, number]
  const size = handSize(lm, aspect) || 1
  FINGER_CHAINS.forEach(([base, j1, j2, tip], i) => {
    const a1 = angleAt(lm[base]!, lm[j1]!, lm[j2]!, aspect)
    const a2 = angleAt(lm[j1]!, lm[j2]!, lm[tip]!, aspect)
    if (i === 0) {
      const bend = inverseLerp01(120, 170, (a1 + a2) / 2)
      const reach = inverseLerp01(
        0.3,
        0.7,
        distance(lm[LM.THUMB_TIP]!, lm[LM.INDEX_MCP]!, aspect) / size,
      )
      out[0] = bend * 0.7 + reach * 0.3
    } else {
      out[i] = inverseLerp01(100, 165, (a1 + a2) / 2)
    }
  })
  return out
}

export function pinchDistance(lm: Vec3[], aspect: number): number {
  const size = handSize(lm, aspect) || 1
  return distance(lm[LM.THUMB_TIP]!, lm[LM.INDEX_TIP]!, aspect) / size
}
