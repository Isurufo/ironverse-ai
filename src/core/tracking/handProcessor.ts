import { TRACKING_CONFIG, type TrackingConfig } from '@/config/tracking'
import type { HandFrame, HandSide, RawHand, TrackingFrame, Vec3 } from '@/types/tracking'
import { realSide, toDisplay } from './coords'
import {
  distance,
  fingerExtensions,
  handSize,
  palmCenter,
  palmOrientation,
  pinchDistance,
} from './geometry'
import { OneEuroFilter } from './oneEuro'

interface Track {
  filters: OneEuroFilter[]
  frame: HandFrame
  lastSeen: number
  trackedSince: number
  velocity: Vec3
  approachRate: number
}

/**
 * Turns raw detector output into stable, smoothed, mirrored `TrackingFrame`s.
 * Identity is by the player's real side (Left/Right), so smoothing state and gesture
 * state follow a hand across frames. Pure logic: no DOM, no MediaPipe import.
 */
export class HandProcessor {
  private tracks: Record<HandSide, Track | null> = { Left: null, Right: null }

  constructor(private readonly cfg: TrackingConfig = TRACKING_CONFIG) {}

  reset(): void {
    this.tracks = { Left: null, Right: null }
  }

  /** `cameraMirrored`: the camera already mirrors its picture (see `toDisplay`, `realSide`). */
  process(raw: RawHand[], timestamp: number, aspect: number, cameraMirrored = false): TrackingFrame {
    const assigned = this.assignSides(raw, aspect, cameraMirrored)
    for (const side of ['Left', 'Right'] as const) {
      const hand = assigned[side]
      if (hand) this.updateTrack(side, hand, timestamp, aspect, cameraMirrored)
      else this.expireTrack(side, timestamp)
    }
    const left = this.tracks.Left?.frame ?? null
    const right = this.tracks.Right?.frame ?? null
    return {
      timestamp,
      left,
      right,
      handsDistance: left && right ? distance(left.palmCenter, right.palmCenter, aspect) : null,
      aspect,
    }
  }

  private assignSides(
    raw: RawHand[],
    aspect: number,
    cameraMirrored: boolean,
  ): Record<HandSide, RawHand | null> {
    const usable = raw
      .filter(
        (h) =>
          h.score >= this.cfg.minHandConfidence &&
          h.landmarks.length === 21 &&
          handSize(h.landmarks, aspect) >= this.cfg.minHandSize,
      )
      .sort((a, b) => b.score - a.score)
      .slice(0, 2)
    const out: Record<HandSide, RawHand | null> = { Left: null, Right: null }
    const sideOf = (h: RawHand): HandSide => realSide(h.label, cameraMirrored)

    if (usable.length === 2 && sideOf(usable[0]!) === sideOf(usable[1]!)) {
      // Detector gave both hands the same label: fall back to screen position (mirrored).
      const [a, b] = usable as [RawHand, RawHand]
      const aLeft =
        toDisplay(a.landmarks[0]!, cameraMirrored).x < toDisplay(b.landmarks[0]!, cameraMirrored).x
      out.Left = aLeft ? a : b
      out.Right = aLeft ? b : a
      return out
    }
    for (const h of usable) out[sideOf(h)] ??= h
    return out
  }

  private updateTrack(
    side: HandSide,
    hand: RawHand,
    now: number,
    aspect: number,
    cameraMirrored: boolean,
  ): void {
    const prev = this.tracks[side]
    const track = prev ?? this.createTrack(now)
    const landmarks = hand.landmarks.map((p, i) => {
      const m = toDisplay(p, cameraMirrored)
      return {
        x: track.filters[i * 3]!.filter(m.x, now),
        y: track.filters[i * 3 + 1]!.filter(m.y, now),
        z: track.filters[i * 3 + 2]!.filter(m.z, now),
      }
    })
    const center = palmCenter(landmarks)
    const size = handSize(landmarks, aspect)
    const { normal, facing } = palmOrientation(landmarks, side, aspect)

    if (prev) {
      const dt = Math.max((now - prev.lastSeen) / 1000, 1e-3)
      const a = 1 - Math.exp(-(dt * 1000) / this.cfg.velocityTauMs)
      const pc = prev.frame.palmCenter
      const inst = { x: (center.x - pc.x) / dt, y: (center.y - pc.y) / dt, z: 0 }
      track.velocity = {
        x: track.velocity.x + a * (inst.x - track.velocity.x),
        y: track.velocity.y + a * (inst.y - track.velocity.y),
        z: 0,
      }
      const rate = (size - prev.frame.handSize) / Math.max(prev.frame.handSize, 1e-3) / dt
      track.approachRate += a * (rate - track.approachRate)
    }

    track.lastSeen = now
    track.frame = {
      side,
      landmarks,
      palmCenter: center,
      palmNormal: normal,
      palmFacing: facing,
      handSize: size,
      fingerExtension: fingerExtensions(landmarks, aspect),
      pinchDistance: pinchDistance(landmarks, aspect),
      velocity: track.velocity,
      approachRate: track.approachRate,
      confidence: hand.score,
      trackedSince: track.trackedSince,
    }
    this.tracks[side] = track
  }

  private expireTrack(side: HandSide, now: number): void {
    const t = this.tracks[side]
    if (t && now - t.lastSeen > this.cfg.lossGraceMs) this.tracks[side] = null
  }

  private createTrack(now: number): Track {
    const s = this.cfg.smoothing
    return {
      filters: Array.from(
        { length: 63 },
        () => new OneEuroFilter(s.minCutoffHz, s.beta, s.derivativeCutoffHz),
      ),
      frame: undefined as unknown as HandFrame,
      lastSeen: now,
      trackedSince: now,
      velocity: { x: 0, y: 0, z: 0 },
      approachRate: 0,
    }
  }
}
