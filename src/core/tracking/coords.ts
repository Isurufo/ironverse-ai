import type { Vec3 } from '@/types/tracking'

/** Raw detector point (camera image, not mirrored) → display space (mirrored). */
export const mirrorPoint = (p: Vec3): Vec3 => ({ x: 1 - p.x, y: p.y, z: p.z })

/**
 * Display space (0..1, y down) → Three.js world for the orthographic stage camera.
 * Stage height = 1 world unit, width = aspect, origin at stage center, y up.
 */
export const displayToWorld = (nx: number, ny: number, aspect: number): [number, number] => [
  (nx - 0.5) * aspect,
  0.5 - ny,
]

export const worldToDisplay = (wx: number, wy: number, aspect: number): [number, number] => [
  wx / aspect + 0.5,
  0.5 - wy,
]

/**
 * Stage rectangle that makes a `aspect`-shaped frame cover a viewport (CSS object-fit: cover),
 * centered. Returns pixel size and offset relative to the viewport.
 */
export function coverRect(viewW: number, viewH: number, aspect: number) {
  const width = Math.max(viewW, viewH * aspect)
  const height = width / aspect
  return { width, height, left: (viewW - width) / 2, top: (viewH - height) / 2 }
}
