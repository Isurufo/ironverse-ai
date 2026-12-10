export const COMBO_WINDOW_S = 3
export const MAX_MULTIPLIER = 5

/** Combo ladder: every 3 consecutive successes adds +1×, capped at 5×. Expires after 3 s idle. */
export class Scoring {
  score = 0
  combo = 0
  /** Seconds since the last scoring event. */
  private sinceLast = 0

  get multiplier(): number {
    return Math.min(MAX_MULTIPLIER, 1 + Math.floor(this.combo / 3))
  }

  award(points: number): number {
    // Multiplier reflects the streak *before* this hit, so the 4th consecutive hit is the first at 2×.
    const gained = points * this.multiplier
    this.combo++
    this.score += gained
    this.sinceLast = 0
    return gained
  }

  breakCombo(): void {
    this.combo = 0
  }

  tick(dt: number): void {
    this.sinceLast += dt
    if (this.combo > 0 && this.sinceLast > COMBO_WINDOW_S) this.combo = 0
  }

  reset(): void {
    this.score = 0
    this.combo = 0
    this.sinceLast = 0
  }
}
