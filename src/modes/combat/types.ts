export type TargetKind = 'drone' | 'holo' | 'heavy'

export interface Target {
  id: number
  kind: TargetKind
  /** Display space (0..1). */
  x: number
  y: number
  /** Radius in stage heights. */
  radius: number
  hp: number
  maxHp: number
  points: number
  /** Path state. */
  baseX: number
  baseY: number
  phase: number
  speed: number
  pattern: 'sine' | 'orbit' | 'drift'
  dir: 1 | -1
  /** Seconds since last hit, for flash. */
  hitAge: number
  /** Seconds until this enemy fires (counts down once enemy fire has started). */
  fireIn: number
}

/** Enemy energy orb: shield it or shoot it, or it lands, costs health and breaks the combo. */
export interface Hazard {
  id: number
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  /** Where it is heading (the player zone). */
  tx: number
  ty: number
  /** Health lost if it lands. */
  damage: number
}

export type SessionPhase = 'idle' | 'countdown' | 'playing' | 'results'

export interface GameEvents {
  onTargetDestroyed?: (t: Target, points: number) => void
  onTargetHit?: (t: Target) => void
  onHazardDestroyed?: (h: Hazard) => void
  onHazardBlocked?: (h: Hazard) => void
  onHazardLanded?: (h: Hazard) => void
  onEnemyFire?: (t: Target, h: Hazard) => void
  onMiss?: () => void
  onPhase?: (p: SessionPhase) => void
}
