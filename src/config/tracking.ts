export const TRACKING_CONFIG = {
  /** Camera request. 720p is plenty for hand landmarks and keeps inference cheap. */
  camera: { width: 1280, height: 720, frameRate: 30 },
  /** MediaPipe's handedness label assumes a mirrored image; we feed the raw frame, so swap. */
  swapHandedness: true,
  minHandConfidence: 0.5,
  /** Hands smaller than this (stage heights, wrist→knuckle) are far-away spectators: ignored. */
  minHandSize: 0.06,
  /** Keep a hand alive this long after detector dropouts before declaring it lost. */
  lossGraceMs: 200,
  /** One Euro filter: lower minCutoff = smoother when still; higher beta = less lag when moving. */
  smoothing: { minCutoffHz: 1.8, beta: 12, derivativeCutoffHz: 1.0 },
  /** Time constant (ms) for velocity / approach-rate smoothing. */
  velocityTauMs: 90,
} as const

export type TrackingConfig = typeof TRACKING_CONFIG
