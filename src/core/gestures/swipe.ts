import { GESTURE_CONFIG, type GestureConfig } from '@/config/gestures'
import type { SwipeDirection } from '@/types/gestures'
import type { HandFrame } from '@/types/tracking'

interface Sample {
  t: number
  x: number
  y: number
}

/** Fast, mostly-straight palm movement over a short window → one swipe, then a cooldown. */
export class SwipeDetector {
  private samples: Sample[] = []
  private lastFire = -Infinity

  constructor(private readonly cfg: GestureConfig = GESTURE_CONFIG) {}

  reset(): void {
    this.samples.length = 0
  }

  update(hand: HandFrame | null, now: number, aspect: number): SwipeDirection | null {
    if (!hand) {
      this.reset()
      return null
    }
    const s = this.cfg.swipe
    this.samples.push({ t: now, x: hand.palmCenter.x * aspect, y: hand.palmCenter.y })
    while (this.samples.length && now - this.samples[0]!.t > s.windowMs) this.samples.shift()
    if (this.samples.length < 3 || now - this.lastFire < s.cooldownMs) return null

    const first = this.samples[0]!
    const dx = this.samples[this.samples.length - 1]!.x - first.x
    const dy = this.samples[this.samples.length - 1]!.y - first.y
    const dist = Math.hypot(dx, dy)
    const speed = dist / ((now - first.t) / 1000 || 1)
    if (dist < s.minDistance || speed < s.minSpeed) return null

    const horizontal = Math.abs(dx) > Math.abs(dy) * s.dominance
    const vertical = Math.abs(dy) > Math.abs(dx) * s.dominance
    if (!horizontal && !vertical) return null

    this.lastFire = now
    this.samples.length = 0
    // Display space is already mirrored, so "right" is the player's right on screen.
    return horizontal ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
  }
}
