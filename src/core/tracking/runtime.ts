import { GestureEngine } from '../gestures/gestureEngine'
import { useSettings } from '@/stores/settings'
import type { RawHand, TrackingFrame } from '@/types/tracking'
import { HandProcessor } from './handProcessor'
import type { HandTracker } from './handTracker'

export interface TrackingStats {
  /** Detector frames processed per second. */
  trackingFps: number
  /** Mean inference time (ms) over the last second. */
  inferenceMs: number
  delegate: 'GPU' | 'CPU' | 'SIM' | '—'
}

type FrameCallbackVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: () => void) => number
  cancelVideoFrameCallback?: (id: number) => void
}

/**
 * Owns the high-frequency data path: camera frame → detector → processor → gesture engine.
 * Lives outside React on purpose; renderers read `frame` / `engine.snapshot` in their own
 * animation loops, so 30 Hz tracking never triggers a React render.
 */
export class TrackingRuntime {
  readonly processor = new HandProcessor()
  engine = new GestureEngine()
  frame: TrackingFrame = {
    timestamp: 0,
    left: null,
    right: null,
    handsDistance: null,
    aspect: 16 / 9,
  }
  aspect = 16 / 9
  readonly stats: TrackingStats = { trackingFps: 0, inferenceMs: 0, delegate: '—' }

  /** When set, replaces the camera detector (dev panel, tests, attract demos). */
  simulator: (() => RawHand[]) | null = null
  /** Idle demo hands. Real hands always win: the first one seen clears this and fires onRealHand. */
  attract: (() => RawHand[]) | null = null
  onRealHand: (() => void) | null = null

  private tracker: HandTracker | null = null
  private video: FrameCallbackVideo | null = null
  private handle = 0
  private running = false
  private lastVideoTime = -1
  private windowStart = 0
  private windowFrames = 0
  private windowInference = 0

  /**
   * The camera already mirrors its picture (some laptops). Read from the staff setting on every
   * use, so there is one source of truth and a saved choice applies from the first frame.
   */
  get cameraMirrored(): boolean {
    return useSettings.getState().cameraMirrored
  }

  /** Replace the engine (e.g. sensitivity changed). Subscribers must re-subscribe to `engine.bus`. */
  setEngine(engine: GestureEngine): void {
    engine.powersEnabled = this.engine.powersEnabled
    this.engine = engine
  }

  attach(video: HTMLVideoElement | null, tracker: HandTracker | null): void {
    this.video = video
    this.tracker = tracker
    this.stats.delegate = tracker?.delegate ?? (this.simulator ? 'SIM' : '—')
    this.lastVideoTime = -1
    this.processor.reset()
    this.engine.reset(performance.now())
    if (!this.running) this.start()
  }

  start(): void {
    if (this.running) return
    this.running = true
    this.schedule()
  }

  stop(): void {
    this.running = false
    if (this.video?.cancelVideoFrameCallback) this.video.cancelVideoFrameCallback(this.handle)
    cancelAnimationFrame(this.handle)
  }

  private schedule(): void {
    if (!this.running) return
    const v = this.video
    // Real camera: wake once per *new* video frame (no wasted inference on duplicates).
    if (v?.requestVideoFrameCallback && !this.simulator) {
      this.handle = v.requestVideoFrameCallback(() => this.tick())
    } else {
      this.handle = requestAnimationFrame(() => this.tick())
    }
  }

  private tick(): void {
    const now = performance.now()
    try {
      let hands: RawHand[] | null = null
      let inference = 0
      if (this.simulator) {
        hands = this.simulator()
        this.stats.delegate = 'SIM'
      } else {
        let real: RawHand[] | null = null
        if (
          this.tracker &&
          this.video &&
          this.video.readyState >= 2 &&
          this.video.currentTime !== this.lastVideoTime
        ) {
          this.lastVideoTime = this.video.currentTime
          if (this.video.videoWidth > 0)
            this.aspect = this.video.videoWidth / this.video.videoHeight
          const t0 = performance.now()
          real = this.tracker.detect(this.video, now)
          inference = performance.now() - t0
        }
        if (this.attract && real && real.length > 0) {
          this.attract = null
          this.onRealHand?.()
        }
        hands = this.attract ? this.attract() : real
      }
      if (hands) {
        this.frame = this.processor.process(hands, now, this.aspect, this.cameraMirrored)
        this.engine.update(this.frame)
        this.recordStats(now, inference)
      }
    } catch (err) {
      console.error('[tracking] frame failed', err)
    }
    this.schedule()
  }

  private recordStats(now: number, inference: number): void {
    this.windowFrames++
    this.windowInference += inference
    if (now - this.windowStart >= 1000) {
      const secs = (now - this.windowStart) / 1000
      this.stats.trackingFps = this.windowFrames / secs
      this.stats.inferenceMs = this.windowInference / this.windowFrames
      this.windowStart = now
      this.windowFrames = 0
      this.windowInference = 0
    }
  }
}

export const runtime = new TrackingRuntime()
