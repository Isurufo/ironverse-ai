/** Aspect-corrected distance between two display-space points, in stage heights. */
export function distAspect(ax: number, ay: number, bx: number, by: number, aspect: number): number {
  return Math.hypot((ax - bx) * aspect, ay - by)
}

export function circleHit(
  px: number,
  py: number,
  pr: number,
  cx: number,
  cy: number,
  cr: number,
  aspect: number,
): boolean {
  return distAspect(px, py, cx, cy, aspect) <= pr + cr
}

/**
 * Has an expanding ring (radius `r1` this frame, `r0` last frame) swept over a circle?
 * Handles fast waves that would otherwise skip over small targets between frames.
 */
export function ringSwept(
  ox: number,
  oy: number,
  r0: number,
  r1: number,
  cx: number,
  cy: number,
  cr: number,
  aspect: number,
): boolean {
  const d = distAspect(ox, oy, cx, cy, aspect)
  return d + cr >= r0 && d - cr <= r1
}
