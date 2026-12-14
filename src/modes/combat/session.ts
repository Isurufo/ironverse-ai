import { ROUND_S } from '@/config/combat'
import type { SessionPhase } from './types'

export const SESSION_CONFIG = {
  countdownS: 3,
  resultsS: 10,
} as const

/** Phase machine for one arcade run: idle → countdown → playing → results → idle. Time-driven. */
export class Session {
  phase: SessionPhase = 'idle'
  /** Seconds left in the current phase. */
  remaining = 0
  onPhase?: (p: SessionPhase) => void
  /** Seconds of the playing phase of the current run (the round length). Set by `start`. */
  playS: number = ROUND_S.default

  /** Starts a run; `playS` is the round length, fixed for this run. */
  start(playS: number = ROUND_S.default): void {
    this.playS = playS
    this.enter('countdown', SESSION_CONFIG.countdownS)
  }

  /** Back to idle immediately (emergency reset, player left). */
  abort(): void {
    this.enter('idle', 0)
  }

  /** Practice mode: no countdown, no results. */
  startPlaying(): void {
    this.enter('playing', this.playS)
  }

  /** Player knocked out: straight to the results screen. */
  finish(): void {
    if (this.phase === 'playing') this.enter('results', SESSION_CONFIG.resultsS)
  }

  tick(dt: number): void {
    if (this.phase === 'idle') return
    this.remaining = Math.max(0, this.remaining - dt)
    if (this.remaining > 0) return
    if (this.phase === 'countdown') this.enter('playing', this.playS)
    else if (this.phase === 'playing') this.enter('results', SESSION_CONFIG.resultsS)
    else this.enter('idle', 0)
  }

  private enter(p: SessionPhase, seconds: number): void {
    this.phase = p
    this.remaining = seconds
    this.onPhase?.(p)
  }
}
