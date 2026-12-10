import type { HandSide } from './tracking'

export type HandPose = 'NONE' | 'OPEN_PALM' | 'FIST' | 'PINCH'

export type PowerId = 'repulsor' | 'energyBall' | 'shield' | 'shockwave'

/** IDLE → READY → CHARGING → ACTIVE / RELEASE → COOLDOWN → IDLE */
export type PowerPhase = 'IDLE' | 'READY' | 'CHARGING' | 'ACTIVE' | 'RELEASE' | 'COOLDOWN'

export type SwipeDirection = 'left' | 'right' | 'up' | 'down'

export interface Point2 {
  x: number
  y: number
}

export type GestureEvent =
  | { type: 'pose-start'; side: HandSide; pose: HandPose; time: number }
  | { type: 'pose-end'; side: HandSide; pose: HandPose; durationMs: number; time: number }
  | { type: 'swipe'; side: HandSide; direction: SwipeDirection; time: number }
  | {
      type: 'repulsor-fire'
      side: HandSide
      charge: number
      origin: Point2
      aim: Point2
      time: number
    }
  | { type: 'ball-fire'; origin: Point2; aim: Point2; size: number; time: number }
  | { type: 'shield-on' | 'shield-off'; time: number }
  | { type: 'shockwave'; origin: Point2; time: number }
  | { type: 'power-cancelled'; power: PowerId; side?: HandSide; time: number }

export interface RepulsorState {
  phase: PowerPhase
  /** 0..1 while CHARGING; held at the released value during RELEASE. */
  charge: number
  origin: Point2
  aim: Point2
}

export interface EnergyBallState {
  phase: PowerPhase
  center: Point2
  /** Distance between palms, stage heights. */
  separation: number
  /** 0 (hands far apart) .. 1 (fully compressed). Drives intensity. */
  compression: number
}

export interface ShieldState {
  phase: PowerPhase
  center: Point2
  /** Remaining shield energy, 0..1. */
  energy: number
}

export interface ShockwaveState {
  phase: PowerPhase
  origin: Point2
}

/** Full per-frame picture the renderer and HUD read. Mutated in place by the engine. */
export interface PowerSnapshot {
  poses: Record<HandSide, HandPose>
  poseDurationMs: Record<HandSide, number>
  repulsor: Record<HandSide, RepulsorState>
  energyBall: EnergyBallState
  shield: ShieldState
  shockwave: ShockwaveState
}
