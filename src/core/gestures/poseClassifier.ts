import { GESTURE_CONFIG, type GestureConfig } from '@/config/gestures'
import type { HandPose } from '@/types/gestures'
import type { HandFrame } from '@/types/tracking'

export interface PoseChange {
  from: HandPose
  to: HandPose
  /** How long `from` had been held. */
  fromDurationMs: number
}

/**
 * Static pose per hand with hysteresis (different enter/exit thresholds) and confirmation
 * (a new pose must be seen continuously for `confirmMs` before it counts). Together these stop
 * flicker at the edge of a threshold and ignore one-frame detector glitches.
 */
export class PoseClassifier {
  pose: HandPose = 'NONE'
  poseSince = 0
  private candidate: HandPose = 'NONE'
  private candidateSince = 0

  constructor(
    private readonly cfg: GestureConfig = GESTURE_CONFIG,
    /** Operator sensitivity: >1 confirms faster (more sensitive), <1 slower. */
    private readonly sensitivity = 1,
  ) {}

  /** ms the current pose has been held. */
  duration(now: number): number {
    return now - this.poseSince
  }

  reset(now = 0): PoseChange | null {
    const change =
      this.pose !== 'NONE'
        ? { from: this.pose, to: 'NONE' as const, fromDurationMs: now - this.poseSince }
        : null
    this.pose = this.candidate = 'NONE'
    this.poseSince = this.candidateSince = now
    return change
  }

  update(hand: HandFrame | null, now: number): PoseChange | null {
    // Lost hand: drop to NONE immediately so powers deactivate safely.
    if (!hand) return this.reset(now)

    const raw = this.rawPose(hand)
    if (raw !== this.candidate) {
      this.candidate = raw
      this.candidateSince = now
    }
    if (raw === this.pose) return null
    const need = this.cfg.pose.confirmMs[raw] / this.sensitivity
    if (now - this.candidateSince < need) return null

    const change = { from: this.pose, to: raw, fromDurationMs: now - this.poseSince }
    this.pose = raw
    this.poseSince = now
    return change
  }

  private rawPose(hand: HandFrame): HandPose {
    const [, index, middle, ring, pinky] = hand.fingerExtension
    const mean = (index + middle + ring + pinky) / 4
    const min = Math.min(index, middle, ring, pinky)
    const p = this.cfg.pose
    const was = this.pose

    const pinchLimit = was === 'PINCH' ? p.pinch.exitDist : p.pinch.enterDist
    if (hand.pinchDistance < pinchLimit && middle > 0.4 && ring > 0.4) return 'PINCH'

    const fistLimit = was === 'FIST' ? p.fist.exitMean : p.fist.enterMean
    if (mean <= fistLimit) return 'FIST'

    const openMean = was === 'OPEN_PALM' ? p.open.exitMean : p.open.enterMean
    const openMin = was === 'OPEN_PALM' ? p.open.exitMin : p.open.enterMin
    if (mean >= openMean && min >= openMin) return 'OPEN_PALM'
    return 'NONE'
  }
}
