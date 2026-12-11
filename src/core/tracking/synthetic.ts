import { FINGER_CHAINS } from '@/config/landmarks'
import type { HandSide, Vec3 } from '@/types/tracking'
import { realSide, toDisplay } from './coords'

/**
 * Procedural 21-landmark hand for tests, the debug panel and webcam-less development.
 * Output is in display space (mirrored, 0..1), i.e. exactly what HandProcessor produces
 * after mirroring, so it can also be fed back through `toRawHand` to test the full pipeline.
 */
export interface SyntheticHandOptions {
  side?: HandSide
  /** Palm center in display space. */
  at?: { x: number; y: number }
  /** Wrist→middle-knuckle length in stage heights. Smaller = smaller hand / farther away. */
  size?: number
  /** Per finger curl, thumb..pinky: 0 open, 1 fully curled. */
  curl?: [number, number, number, number, number] | number
  /** Rotation about the vertical axis, degrees. 0 = palm to camera, 90 = palm sideways, 180 = back of hand. */
  yaw?: number
  /** In-plane roll, degrees (clockwise on screen). */
  roll?: number
  /** Thumb–index pinch amount 0..1 (overrides thumb/index curl). */
  pinch?: number
  aspect?: number
}

// Canonical RIGHT hand, palm to camera, fingers up (y down), unit = wrist→middle knuckle.
const OPEN: Vec3[] = [
  { x: 0, y: 0, z: 0 },
  { x: -0.35, y: -0.25, z: 0 },
  { x: -0.55, y: -0.55, z: 0 },
  { x: -0.75, y: -0.8, z: 0 },
  { x: -0.92, y: -1.0, z: 0 },
  { x: -0.3, y: -1.0, z: 0 },
  { x: -0.32, y: -1.5, z: 0 },
  { x: -0.33, y: -1.8, z: 0 },
  { x: -0.33, y: -2.05, z: 0 },
  { x: 0, y: -1.0, z: 0 },
  { x: 0, y: -1.55, z: 0 },
  { x: 0, y: -1.88, z: 0 },
  { x: 0, y: -2.15, z: 0 },
  { x: 0.28, y: -0.97, z: 0 },
  { x: 0.3, y: -1.5, z: 0 },
  { x: 0.31, y: -1.8, z: 0 },
  { x: 0.31, y: -2.05, z: 0 },
  { x: 0.52, y: -0.88, z: 0 },
  { x: 0.56, y: -1.3, z: 0 },
  { x: 0.58, y: -1.55, z: 0 },
  { x: 0.59, y: -1.75, z: 0 },
]
// Thumb tucked across the palm.
const THUMB_CLOSED: Vec3[] = [
  { x: -0.35, y: -0.25, z: 0 },
  { x: -0.45, y: -0.5, z: -0.15 },
  { x: -0.2, y: -0.62, z: -0.35 },
  { x: 0.05, y: -0.7, z: -0.4 },
]

const rad = (d: number) => (d * Math.PI) / 180

function curlFinger(chain: readonly number[], c: number, out: Vec3[]) {
  const base = OPEN[chain[0]!]!
  out[chain[0]!] = base
  // Cumulative flexion about the knuckle toward the camera (-z).
  const flex = [rad(c * 90), rad(c * 100), rad(c * 70)]
  let phi = 0
  let p = base
  for (let j = 1; j < 4; j++) {
    const prev = OPEN[chain[j - 1]!]!
    const cur = OPEN[chain[j]!]!
    const segLen = Math.hypot(cur.x - prev.x, cur.y - prev.y)
    const dirX = (cur.x - prev.x) / segLen
    const dirY = (cur.y - prev.y) / segLen
    phi += flex[j - 1]!
    p = {
      x: p.x + dirX * segLen * Math.cos(phi),
      y: p.y + dirY * segLen * Math.cos(phi),
      z: p.z - segLen * Math.sin(phi),
    }
    out[chain[j]!] = p
  }
}

export function makeSyntheticHand(opts: SyntheticHandOptions = {}): Vec3[] {
  const {
    side = 'Right',
    at = { x: 0.5, y: 0.5 },
    size = 0.18,
    yaw = 0,
    roll = 0,
    aspect = 16 / 9,
  } = opts
  const curl: number[] = Array.isArray(opts.curl) ? opts.curl : Array(5).fill(opts.curl ?? 0)
  const local: Vec3[] = OPEN.map((p) => ({ ...p }))

  FINGER_CHAINS.forEach((chain, i) => {
    if (i === 0) {
      const c = curl[0]!
      for (let j = 0; j < 4; j++) {
        const o = OPEN[chain[j]!]!
        const k = THUMB_CLOSED[j]!
        local[chain[j]!] = {
          x: o.x + (k.x - o.x) * c,
          y: o.y + (k.y - o.y) * c,
          z: o.z + (k.z - o.z) * c,
        }
      }
    } else {
      curlFinger(chain, curl[i]!, local)
    }
  })

  if (opts.pinch !== undefined) {
    const tip = local[8]!
    const t = local[4]!
    local[4] = {
      x: t.x + (tip.x - t.x) * opts.pinch,
      y: t.y + (tip.y - t.y) * opts.pinch,
      z: t.z + (tip.z - t.z) * opts.pinch,
    }
  }

  const cy = Math.cos(rad(yaw))
  const sy = Math.sin(rad(yaw))
  const cr = Math.cos(rad(roll))
  const sr = Math.sin(rad(roll))
  const mirror = side === 'Left' ? -1 : 1
  // Center the local frame on the palm center (mean of wrist + 4 knuckles) so `at` is the palm.
  const idx = [0, 5, 9, 13, 17]
  const cx0 = idx.reduce((s, i) => s + OPEN[i]!.x, 0) / 5
  const cy0 = idx.reduce((s, i) => s + OPEN[i]!.y, 0) / 5

  return local.map((p) => {
    let x = (p.x - cx0) * mirror
    const y = p.y - cy0
    let z = p.z
    // yaw about vertical axis
    const x1 = x * cy + z * sy
    const z1 = -x * sy + z * cy
    x = x1
    z = z1
    // roll in the screen plane
    const x2 = x * cr - y * sr
    const y2 = x * sr + y * cr
    return {
      x: (at.x * aspect + x2 * (opts.size ?? size)) / aspect,
      y: at.y + y2 * (opts.size ?? size),
      z: (z * (opts.size ?? size)) / aspect,
    }
  })
}

/**
 * Inverse of the processor: what MediaPipe would report for this display-space hand, seen by a
 * normal camera or (`cameraMirrored`) one that already mirrors. Both helpers are their own inverse.
 */
export function toRawHand(display: Vec3[], side: HandSide, score = 0.95, cameraMirrored = false) {
  return {
    landmarks: display.map((p) => toDisplay(p, cameraMirrored)),
    label: realSide(side, cameraMirrored),
    score,
  }
}
