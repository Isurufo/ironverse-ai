import type { Vec3 } from '@/types/tracking'

/**
 * Raw detector point → display space (always mirrored, like a mirror). A normal camera gives an
 * unmirrored picture, so x is flipped; a camera that already mirrors (some laptops) needs no flip.
 */
export const toDisplay = (p: Vec3, cameraMirrored: boolean): Vec3 =>
  cameraMirrored ? p : { x: 1 - p.x, y: p.y, z: p.z }

/**
 * Real side of a hand from MediaPipe's label. MediaPipe assumes a mirrored picture, so its label
 * is right only for a camera that mirrors; for a normal camera Left and Right are swapped.
 * (Also its own inverse: use it to build the label a detector would report for a real side.)
 */
export const realSide = (label: 'Left' | 'Right', cameraMirrored: boolean): 'Left' | 'Right' =>
  cameraMirrored === (label === 'Left') ? 'Left' : 'Right'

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
