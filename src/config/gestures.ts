/** All gesture thresholds in one place. `sensitivity` (operator setting) scales confirmation times. */
export const GESTURE_CONFIG = {
  aiming: { lockMs: 300 },
  pose: {
    // Mean extension of index..pinky. Enter/exit differ on purpose (hysteresis).
    open: { enterMean: 0.78, exitMean: 0.6, enterMin: 0.55, exitMin: 0.35 },
    fist: { enterMean: 0.3, exitMean: 0.45 },
    pinch: { enterDist: 0.3, exitDist: 0.55 },
    confirmMs: { OPEN_PALM: 80, FIST: 80, PINCH: 100, NONE: 70 },
  },
  repulsor: {
    /** Palm must roughly face the camera to arm the repulsor. */
    minPalmFacing: 0.25,
    fullChargeMs: 1500,
    /** Releasing below this charge just cancels (accidental open/close flicker). */
    minReleaseCharge: 0.12,
    /** Tolerated pose dropout while charging (detector flicker in a fist). */
    chargeGraceMs: 250,
    cooldownMs: 250,
    releaseMs: 200,
    /** A palm must stay open this long before a fist can start a charge: aim first, then fire. Blocks accidental shots from hand flicker. */
    armMs: 300,
    /** Optional forward-thrust blast: relative hand growth per second. Off by default. */
    thrust: { enabled: false, approachRate: 1.2, charge: 0.35 },
    /** How far palm tilt shifts the aim point (stage units per unit of normal.xy). */
    aimTilt: 0.5,
  },
  energyBall: {
    maxFacing: 0.65,
    minSeparation: 0.1,
    maxSeparation: 1.3,
    /** Separation mapped to compression 0..1. */
    compressNear: 0.2,
    compressFar: 0.9,
    maxVerticalOffset: 0.4,
    confirmMs: 250,
    exitGraceMs: 250,
    /** Both hands clench into fists within this window → throw. */
    throwWindowMs: 300,
    thrustApproachRate: 1.0,
    cooldownMs: 800,
  },
  shield: {
    crossMargin: 0.03,
    confirmMs: 300,
    exitGraceMs: 300,
    drainPerSec: 0.12,
    rechargePerSec: 0.25,
    minToActivate: 0.2,
    cooldownMs: 400,
  },
  shockwave: {
    /** Must exceed repulsor.fullChargeMs so normal dual blasts are not mistaken for the ultimate. */
    fistHoldMs: 1800,
    openWindowMs: 350,
    cooldownMs: 6000,
  },
  swipe: { windowMs: 250, minSpeed: 1.6, minDistance: 0.22, cooldownMs: 600, dominance: 1.8 },
} as const

export type GestureConfig = typeof GESTURE_CONFIG

/** Hologram manipulation (pinch to grab, twist to rotate, two hands to resize). */
export const HOLOGRAM_CONFIG = {
  /** Base object radius, stage heights. */
  baseRadius: 0.085,
  /** Extra reach around an object that still counts as touching it. */
  grabMargin: 0.07,
  minScale: 0.5,
  maxScale: 3,
  /** Pinch flicker tolerance before an object is let go. */
  releaseGraceMs: 150,
} as const
