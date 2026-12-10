import type { GestureConfig } from '@/config/gestures'
import type {
  EnergyBallState,
  GestureEvent,
  HandPose,
  PowerPhase,
  RepulsorState,
  ShieldState,
  ShockwaveState,
} from '@/types/gestures'
import type { HandFrame, HandSide, TrackingFrame } from '@/types/tracking'
import { distance } from '../tracking/geometry'
import { aimPoint } from './aim'

type Emit = (e: GestureEvent) => void

export interface HandInput {
  hand: HandFrame | null
  pose: HandPose
  /** ms the current pose has been held. */
  poseMs: number
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
})

/** Shared timing for the RELEASE → COOLDOWN → IDLE tail every power ends with. */
class Tail {
  private since = 0
  constructor(
    private readonly releaseMs: number,
    private readonly cooldownMs: number,
  ) {}
  start(now: number) {
    this.since = now
  }
  /** Returns the next phase if the tail should advance, else null. */
  advance(phase: PowerPhase, now: number): PowerPhase | null {
    if (phase === 'RELEASE' && now - this.since >= this.releaseMs) {
      this.since = now
      return 'COOLDOWN'
    }
    if (phase === 'COOLDOWN' && now - this.since >= this.cooldownMs) return 'IDLE'
    return null
  }
}

/** Open palm → READY, fist → CHARGING, open again → RELEASE (blast). One per hand. */
export class RepulsorMachine {
  readonly state: RepulsorState = {
    phase: 'IDLE',
    charge: 0,
    origin: { x: 0.5, y: 0.5 },
    aim: { x: 0.5, y: 0.5 },
  }
  private readonly tail: Tail
  private lastFistAt = 0
  private readySince = 0
  private lostPoseSince: number | null = null

  constructor(
    readonly side: HandSide,
    private readonly cfg: GestureConfig,
    private readonly emit: Emit,
  ) {
    this.tail = new Tail(cfg.repulsor.releaseMs, cfg.repulsor.cooldownMs)
  }

  /** `blocked`: a two-hand power owns this hand. `freeze`: hold state without firing/cancelling. */
  update(i: HandInput, now: number, aspect: number, blocked: boolean, freeze: boolean): void {
    const s = this.state
    const c = this.cfg.repulsor

    if (i.hand) {
      s.origin = { ...i.hand.palmCenter }
      s.aim = aimPoint(i.hand, aspect, c.aimTilt)
    }

    // Tail phases always run to completion on the clock, even if the hand vanishes.
    const next = this.tail.advance(s.phase, now)
    if (next) {
      s.phase = next
      if (next === 'IDLE') s.charge = 0
    }
    if (s.phase === 'RELEASE' || s.phase === 'COOLDOWN') return

    if (freeze && s.phase === 'CHARGING' && i.hand) {
      s.charge = clamp01(i.poseMs / c.fullChargeMs)
      return
    }

    if (!i.hand || blocked) {
      if (s.phase === 'CHARGING') this.cancel(now)
      this.toIdle()
      return
    }

    switch (s.phase) {
      case 'IDLE':
        if (i.pose === 'OPEN_PALM' && i.hand.palmFacing >= c.minPalmFacing) {
          s.phase = 'READY'
          this.readySince = now
        }
        break
      case 'READY':
        if (i.pose === 'FIST' && now - this.readySince < c.armMs) {
          // Not armed yet: a fist right after the palm opened is flicker, not a trigger.
        } else if (i.pose === 'FIST') {
          s.phase = 'CHARGING'
          this.lostPoseSince = null
          this.lastFistAt = now
        } else if (i.pose === 'NONE' || i.pose === 'PINCH') {
          this.lostPoseSince ??= now
          if (now - this.lostPoseSince > c.chargeGraceMs) this.toIdle()
        } else {
          this.lostPoseSince = null
          if (c.thrust.enabled && i.hand.approachRate > c.thrust.approachRate)
            this.fire(now, c.thrust.charge)
        }
        break
      case 'CHARGING':
        if (i.pose === 'FIST') {
          this.lastFistAt = now
          this.lostPoseSince = null
          s.charge = clamp01(i.poseMs / c.fullChargeMs)
        } else if (i.pose === 'OPEN_PALM') {
          if (s.charge >= c.minReleaseCharge) this.fire(now, s.charge)
          else this.toIdle()
        } else if (now - this.lastFistAt > c.chargeGraceMs) {
          this.cancel(now)
          this.toIdle()
        }
        break
    }
  }

  /** Abort charging without firing (higher-priority power, lost tracking, failed ultimate). */
  cancel(now: number): void {
    if (this.state.phase === 'CHARGING') {
      this.emit({ type: 'power-cancelled', power: 'repulsor', side: this.side, time: now })
    }
    this.state.charge = 0
    this.state.phase = 'IDLE'
  }

  /** Silent reset used when a two-hand power consumed the charge. */
  consume(now: number): void {
    this.state.charge = 0
    this.state.phase = 'COOLDOWN'
    this.tail.start(now)
  }

  private toIdle() {
    this.state.phase = 'IDLE'
    this.state.charge = 0
    this.lostPoseSince = null
  }

  private fire(now: number, charge: number) {
    const s = this.state
    s.phase = 'RELEASE'
    s.charge = charge
    this.tail.start(now)
    this.emit({
      type: 'repulsor-fire',
      side: this.side,
      charge,
      origin: { ...s.origin },
      aim: { ...s.aim },
      time: now,
    })
  }
}

/** Two open palms facing each other → ball; hands apart/together resize it; clench both → throw. */
export class EnergyBallMachine {
  readonly state: EnergyBallState = {
    phase: 'IDLE',
    center: { x: 0.5, y: 0.5 },
    separation: 0,
    compression: 0,
  }
  private readonly tail: Tail
  private since = 0
  private lostSince: number | null = null

  constructor(
    private readonly cfg: GestureConfig,
    private readonly emit: Emit,
  ) {
    this.tail = new Tail(300, cfg.energyBall.cooldownMs)
  }

  /** True while this power owns both hands. */
  get owns(): boolean {
    return this.state.phase === 'ACTIVE' || this.state.phase === 'RELEASE'
  }

  update(l: HandInput, r: HandInput, frame: TrackingFrame, now: number, blocked: boolean): void {
    const s = this.state
    const c = this.cfg.energyBall

    const next = this.tail.advance(s.phase, now)
    if (next) s.phase = next
    if (s.phase === 'RELEASE' || s.phase === 'COOLDOWN') return

    if (blocked || !l.hand || !r.hand) {
      this.abort(now)
      return
    }

    const sep = distance(l.hand.palmCenter, r.hand.palmCenter, frame.aspect)
    const centerPt = mid(l.hand.palmCenter, r.hand.palmCenter)
    const bothOpen = l.pose === 'OPEN_PALM' && r.pose === 'OPEN_PALM'
    const geometryOk =
      Math.abs(l.hand.palmFacing) <= c.maxFacing &&
      Math.abs(r.hand.palmFacing) <= c.maxFacing &&
      sep >= c.minSeparation &&
      sep <= c.maxSeparation &&
      Math.abs(l.hand.palmCenter.y - r.hand.palmCenter.y) <= c.maxVerticalOffset &&
      l.hand.palmCenter.x <= r.hand.palmCenter.x // not crossed (crossing is the shield)

    if (s.phase === 'IDLE' || s.phase === 'READY') {
      if (bothOpen && geometryOk) {
        if (s.phase === 'IDLE') {
          s.phase = 'READY'
          this.since = now
        } else if (now - this.since >= c.confirmMs) {
          s.phase = 'ACTIVE'
          this.lostSince = null
        }
      } else {
        s.phase = 'IDLE'
      }
      this.track(centerPt, sep)
      return
    }

    // ACTIVE
    this.track(centerPt, sep)
    const clenched = l.pose === 'FIST' && r.pose === 'FIST'
    const thrust =
      l.hand.approachRate > c.thrustApproachRate && r.hand.approachRate > c.thrustApproachRate
    if (clenched || thrust) {
      s.phase = 'RELEASE'
      this.tail.start(now)
      this.emit({
        type: 'ball-fire',
        origin: { ...s.center },
        aim: { ...s.center },
        size: 1 - s.compression,
        time: now,
      })
      return
    }
    if (bothOpen && geometryOk) {
      this.lostSince = null
    } else {
      this.lostSince ??= now
      if (now - this.lostSince > c.exitGraceMs) this.abort(now)
    }
  }

  abort(now: number): void {
    if (this.state.phase === 'ACTIVE') {
      this.emit({ type: 'power-cancelled', power: 'energyBall', time: now })
    }
    if (this.state.phase !== 'RELEASE' && this.state.phase !== 'COOLDOWN') this.state.phase = 'IDLE'
    this.lostSince = null
  }

  private track(center: { x: number; y: number }, sep: number) {
    const c = this.cfg.energyBall
    const s = this.state
    s.center = center
    s.separation = sep
    s.compression = clamp01(1 - (sep - c.compressNear) / (c.compressFar - c.compressNear))
  }
}

/** Crossed hands → translucent shield that drains while held and recharges while down. */
export class ShieldMachine {
  readonly state: ShieldState = { phase: 'IDLE', center: { x: 0.5, y: 0.5 }, energy: 1 }
  private since = 0
  private lostSince: number | null = null
  private lastT: number | null = null

  constructor(
    private readonly cfg: GestureConfig,
    private readonly emit: Emit,
  ) {}

  get owns(): boolean {
    return this.state.phase === 'ACTIVE'
  }

  update(l: HandInput, r: HandInput, frame: TrackingFrame, now: number, blocked: boolean): void {
    const s = this.state
    const c = this.cfg.shield
    const dt = this.lastT === null ? 0 : (now - this.lastT) / 1000
    this.lastT = now

    if (s.phase === 'COOLDOWN') {
      s.energy = clamp01(s.energy + c.rechargePerSec * dt)
      if (now - this.since >= c.cooldownMs) s.phase = 'IDLE'
      return
    }

    const crossedBy =
      l.hand && r.hand ? (l.hand.palmCenter.x - r.hand.palmCenter.x) * frame.aspect : -1
    const holding = s.phase === 'ACTIVE' ? crossedBy > -0.0 : crossedBy > c.crossMargin
    const crossed = !blocked && !!l.hand && !!r.hand && holding

    if (s.phase === 'IDLE' || s.phase === 'READY') {
      s.energy = clamp01(s.energy + c.rechargePerSec * dt)
      if (crossed && s.energy >= c.minToActivate) {
        if (s.phase === 'IDLE') {
          s.phase = 'READY'
          this.since = now
        } else if (now - this.since >= c.confirmMs) {
          s.phase = 'ACTIVE'
          this.lostSince = null
          this.emit({ type: 'shield-on', time: now })
        }
      } else {
        s.phase = 'IDLE'
      }
      if (l.hand && r.hand) s.center = mid(l.hand.palmCenter, r.hand.palmCenter)
      return
    }

    // ACTIVE
    if (l.hand && r.hand) s.center = mid(l.hand.palmCenter, r.hand.palmCenter)
    s.energy = clamp01(s.energy - c.drainPerSec * dt)
    if (crossed) this.lostSince = null
    else this.lostSince ??= now
    const expired = this.lostSince !== null && now - this.lostSince > c.exitGraceMs
    if (expired || s.energy <= 0 || blocked) this.deactivate(now)
  }

  /** Damage from a blocked projectile (game layer calls this). */
  absorb(amount: number): void {
    this.state.energy = clamp01(this.state.energy - amount)
  }

  deactivate(now: number): void {
    if (this.state.phase === 'ACTIVE') this.emit({ type: 'shield-off', time: now })
    this.state.phase = 'COOLDOWN'
    this.since = now
  }
}

/** Both fists held past full charge, then both open together → expanding shockwave. */
export class ShockwaveMachine {
  readonly state: ShockwaveState = { phase: 'IDLE', origin: { x: 0.5, y: 0.5 } }
  private readonly tail: Tail
  private firstOpenAt: number | null = null

  constructor(
    private readonly cfg: GestureConfig,
    private readonly emit: Emit,
  ) {
    this.tail = new Tail(700, cfg.shockwave.cooldownMs)
  }

  /** True while repulsors must not fire/cancel on their own (armed, waiting for the release). */
  get claimsHands(): boolean {
    return this.state.phase === 'CHARGING'
  }

  /** Returns what happened so the engine can settle the repulsors. */
  update(l: HandInput, r: HandInput, now: number): 'fired' | 'cancelled' | null {
    const s = this.state
    const c = this.cfg.shockwave
    const next = this.tail.advance(s.phase, now)
    if (next) s.phase = next
    if (s.phase === 'RELEASE' || s.phase === 'COOLDOWN') return null

    if (l.hand && r.hand) {
      s.origin = mid(l.hand.palmCenter, r.hand.palmCenter)
    }
    const bothFist = l.pose === 'FIST' && r.pose === 'FIST'
    const bothOpen = l.pose === 'OPEN_PALM' && r.pose === 'OPEN_PALM'

    if (s.phase === 'IDLE') {
      if (bothFist && l.poseMs >= c.fistHoldMs && r.poseMs >= c.fistHoldMs) {
        s.phase = 'CHARGING'
        this.firstOpenAt = null
      }
      return null
    }

    // CHARGING (armed)
    if (!l.hand || !r.hand) return this.cancel(now)
    if (bothFist) {
      this.firstOpenAt = null
      return null
    }
    const anyOpen = l.pose === 'OPEN_PALM' || r.pose === 'OPEN_PALM'
    if (anyOpen) this.firstOpenAt ??= now
    if (bothOpen) {
      s.phase = 'RELEASE'
      this.tail.start(now)
      this.emit({ type: 'shockwave', origin: { ...s.origin }, time: now })
      return 'fired'
    }
    if (this.firstOpenAt !== null && now - this.firstOpenAt > c.openWindowMs)
      return this.cancel(now)
    // Neither fist nor open for too long (hands wandered off): give up.
    if (!anyOpen && !bothFist && now - (this.firstOpenAt ?? now) > c.openWindowMs)
      return this.cancel(now)
    return null
  }

  private cancel(now: number): 'cancelled' {
    this.emit({ type: 'power-cancelled', power: 'shockwave', time: now })
    this.state.phase = 'COOLDOWN'
    this.tail.start(now)
    return 'cancelled'
  }
}
