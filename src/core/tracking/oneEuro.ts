/**
 * One Euro filter (Casiez et al.): adaptive low-pass. Heavy smoothing while the signal is
 * slow (kills jitter), light smoothing when it moves fast (kills lag). Uses real timestamps,
 * so behaviour does not depend on frame rate.
 */
export class OneEuroFilter {
  private x = 0
  private dx = 0
  private t = 0
  private ready = false

  constructor(
    private readonly minCutoffHz: number,
    private readonly beta: number,
    private readonly dCutoffHz: number,
  ) {}

  filter(value: number, tMs: number): number {
    if (!this.ready) {
      this.ready = true
      this.x = value
      this.t = tMs
      return value
    }
    const dt = Math.max((tMs - this.t) / 1000, 1e-4)
    this.t = tMs
    const dRaw = (value - this.x) / dt
    this.dx += alpha(dt, this.dCutoffHz) * (dRaw - this.dx)
    const cutoff = this.minCutoffHz + this.beta * Math.abs(this.dx)
    this.x += alpha(dt, cutoff) * (value - this.x)
    return this.x
  }
}

function alpha(dt: number, cutoffHz: number): number {
  const tau = 1 / (2 * Math.PI * cutoffHz)
  return 1 / (1 + tau / dt)
}
