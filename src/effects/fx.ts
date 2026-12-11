import type { ParticleSystem } from './particles/ParticleSystem'

export type ImpactKind = 'repulsor' | 'ball' | 'shockwave'
type ImpactListener = (x: number, y: number, kind: ImpactKind, power: number) => void

/**
 * Imperative effects hub shared by renderers, audio and game logic. Everything here is
 * mutated outside React so per-frame effects never cause re-renders.
 */
export const fx = {
  particles: null as ParticleSystem | null,
  /** Camera shake amplitude in stage-heights; decays every frame. */
  shake: 0,
  /** Shield ripples: x,y in disc space (−1..1), start time (s on the `fxClock`). */
  shieldHits: [] as Array<{ x: number; y: number; t: number }>,
  /** Optional aim assist (Combat): snaps a shot to a target near the aim point; `follow` homes it onto the target as it moves. Display space in/out. */
  aimAssist: null as
    | ((p: { x: number; y: number }, side?: 'Left' | 'Right') => {
        x: number
        y: number
        follow?: () => { x: number; y: number } | null
      })
    | null,
  impactListeners: new Set<ImpactListener>(),
  /** Called every frame a shockwave front moves: (originX, originY, prevRadius, radius) in display origin / stage-height radii. */
  shockwaveListeners: new Set<(ox: number, oy: number, r0: number, r1: number) => void>(),

  addShake(amount: number) {
    this.shake = Math.min(0.03, this.shake + amount)
  },
  impact(x: number, y: number, kind: ImpactKind, power: number) {
    for (const l of this.impactListeners) l(x, y, kind, power)
  },
}

export const fxClock = () => performance.now() / 1000
