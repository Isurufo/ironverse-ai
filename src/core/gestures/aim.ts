import type { Point2 } from '@/types/gestures'
import type { HandFrame } from '@/types/tracking'

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/**
 * Screen-space aim for a palm blast. Model: the blast flies along the palm normal *into* the
 * screen, so with the palm square to the camera it lands exactly where the palm is drawn.
 * Tilting the palm shifts the landing point along the tilt. No reliance on webcam depth.
 * `tilt` is stage-height units of shift per unit of normal.xy.
 */
export function aimPoint(hand: HandFrame, aspect: number, tilt: number): Point2 {
  const c = hand.palmCenter
  return {
    x: clamp01(c.x + (hand.palmNormal.x * tilt) / aspect),
    y: clamp01(c.y + hand.palmNormal.y * tilt),
  }
}
