import { GESTURE_CONFIG, type GestureConfig } from '@/config/gestures'
import type { GestureEvent, PowerSnapshot } from '@/types/gestures'
import type { HandSide, TrackingFrame } from '@/types/tracking'
import { GestureEventBus } from '../events/eventBus'
import {
  EnergyBallMachine,
  RepulsorMachine,
  ShieldMachine,
  ShockwaveMachine,
  type HandInput,
} from './powerMachines'
import { PoseClassifier } from './poseClassifier'
import { SwipeDetector } from './swipe'

const SIDES: HandSide[] = ['Left', 'Right']

/**
 * Tracking frames in, gesture events + a live `PowerSnapshot` out. No rendering, no React.
 *
 * Priority (highest first): shockwave > shield > energy ball > repulsor.
 * A higher power that claims both hands cancels or blocks lower ones, so conflicting powers
 * can never be ACTIVE at once. Lost tracking cancels whatever that hand was doing.
 */
export class GestureEngine {
  readonly bus: GestureEventBus
  readonly snapshot: PowerSnapshot
  /**
   * Game powers (repulsor, shield, energy ball, shockwave). When off, poses and swipes still work
   * (pointer, pinch, navigation) but no power can start, and any running one is cancelled.
   */
  powersEnabled = true
  private powersWereOn = true

  private readonly poses: Record<HandSide, PoseClassifier>
  private readonly swipes: Record<HandSide, SwipeDetector>
  private readonly repulsors: Record<HandSide, RepulsorMachine>
  private readonly ball: EnergyBallMachine
  private readonly shield: ShieldMachine
  private readonly shockwave: ShockwaveMachine

  constructor(cfg: GestureConfig = GESTURE_CONFIG, sensitivity = 1, bus = new GestureEventBus()) {
    this.bus = bus
    const emit = (e: GestureEvent) => this.bus.emit(e)
    this.poses = {
      Left: new PoseClassifier(cfg, sensitivity),
      Right: new PoseClassifier(cfg, sensitivity),
    }
    this.swipes = { Left: new SwipeDetector(cfg), Right: new SwipeDetector(cfg) }
    this.repulsors = {
      Left: new RepulsorMachine('Left', cfg, emit),
      Right: new RepulsorMachine('Right', cfg, emit),
    }
    this.ball = new EnergyBallMachine(cfg, emit)
    this.shield = new ShieldMachine(cfg, emit)
    this.shockwave = new ShockwaveMachine(cfg, emit)
    this.snapshot = {
      poses: { Left: 'NONE', Right: 'NONE' },
      poseDurationMs: { Left: 0, Right: 0 },
      repulsor: { Left: this.repulsors.Left.state, Right: this.repulsors.Right.state },
      energyBall: this.ball.state,
      shield: this.shield.state,
      shockwave: this.shockwave.state,
    }
  }

  /** Game layer hook: a projectile hit the shield. */
  absorbWithShield(amount: number): void {
    this.shield.absorb(amount)
  }

  private cancelPowers(now: number): void {
    for (const side of SIDES) this.repulsors[side].cancel(now)
    this.ball.abort(now)
    this.shield.deactivate(now)
    this.shockwave.state.phase = 'IDLE'
  }

  /** Hard reset (session end / emergency reset). Does not emit events. */
  reset(now = 0): void {
    for (const side of SIDES) {
      this.poses[side].reset(now)
      this.swipes[side].reset()
      this.repulsors[side].cancel(now)
    }
    this.ball.abort(now)
    this.shield.deactivate(now)
    this.shield.state.energy = 1
    this.shield.state.phase = 'IDLE'
    this.shockwave.state.phase = 'IDLE'
  }

  update(frame: TrackingFrame): void {
    const now = frame.timestamp
    const hands = { Left: frame.left, Right: frame.right }
    const input = {} as Record<HandSide, HandInput>

    for (const side of SIDES) {
      const hand = hands[side]
      const clf = this.poses[side]
      const change = clf.update(hand, now)
      if (change) {
        if (change.from !== 'NONE') {
          this.bus.emit({
            type: 'pose-end',
            side,
            pose: change.from,
            durationMs: change.fromDurationMs,
            time: now,
          })
        }
        if (change.to !== 'NONE')
          this.bus.emit({ type: 'pose-start', side, pose: change.to, time: now })
      }
      input[side] = { hand, pose: clf.pose, poseMs: clf.duration(now) }
      this.snapshot.poses[side] = clf.pose
      this.snapshot.poseDurationMs[side] = input[side].poseMs

      // Swipes only from an open palm, so fists/pinches never navigate by accident.
      const dir = this.swipes[side].update(
        clf.pose === 'OPEN_PALM' ? hand : null,
        now,
        frame.aspect,
      )
      if (dir) this.bus.emit({ type: 'swipe', side, direction: dir, time: now })
    }

    if (!this.powersEnabled) {
      if (this.powersWereOn) this.cancelPowers(now)
      this.powersWereOn = false
      return
    }
    this.powersWereOn = true

    const L = input.Left
    const R = input.Right

    // 1. Shockwave (highest). Armed state freezes repulsors; firing consumes their charge.
    const shockResult = this.shockwave.update(L, R, now)
    if (shockResult === 'fired') for (const s of SIDES) this.repulsors[s].consume(now)
    if (shockResult === 'cancelled') for (const s of SIDES) this.repulsors[s].cancel(now)
    const shockClaims = this.shockwave.claimsHands
    const shockBusy = this.shockwave.state.phase === 'RELEASE'

    // 2. Shield. 3. Energy ball. Each is blocked by anything above it.
    this.shield.update(L, R, frame, now, shockClaims || shockBusy)
    this.ball.update(L, R, frame, now, shockClaims || shockBusy || this.shield.owns)

    // 4. Repulsors, one per hand, blocked by any two-hand power.
    const twoHandOwned = this.shield.owns || this.ball.owns || shockBusy
    for (const side of SIDES) {
      this.repulsors[side].update(input[side], now, frame.aspect, twoHandOwned, shockClaims)
    }
  }
}
