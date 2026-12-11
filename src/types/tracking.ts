export interface Vec3 {
  x: number
  y: number
  z: number
}

/** The player's real hand (what they would call it), not MediaPipe's mirrored label. */
export type HandSide = 'Left' | 'Right'

export type FingerName = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky'

/**
 * Everything the gesture engine needs about one hand, in normalized display space:
 * mirrored, x/y in 0..1 over the stage, y down. Derived scalars use aspect-corrected units
 * (unit = stage height) so a 16:9 frame does not distort distances or angles.
 */
export interface HandFrame {
  side: HandSide
  /** 21 smoothed landmarks, display space. */
  landmarks: Vec3[]
  palmCenter: Vec3
  /** Unit vector out of the palm (aspect-corrected space). */
  palmNormal: Vec3
  /** -1 (back of hand to camera) .. +1 (palm squarely facing camera). ~0 = palm sideways. */
  palmFacing: number
  /** Wrist → middle-finger knuckle length, stage-height units. The "ruler" for the hand. */
  handSize: number
  /** 0 = fully curled, 1 = fully straight: thumb, index, middle, ring, pinky. */
  fingerExtension: [number, number, number, number, number]
  /** Thumb tip ↔ index tip distance divided by handSize. */
  pinchDistance: number
  /** Palm velocity in stage-heights per second, display space. */
  velocity: Vec3
  /** Rate of change of handSize (per second, relative). Positive = hand moving toward camera. */
  approachRate: number
  /** MediaPipe handedness score, 0..1. */
  confidence: number
  /** ms timestamp this hand was first seen in the current track. */
  trackedSince: number
}

export interface TrackingFrame {
  timestamp: number
  left: HandFrame | null
  right: HandFrame | null
  /** Distance between palm centers in stage-heights, or null unless both hands visible. */
  handsDistance: number | null
  /** Stage width / height; needed to interpret normalized x. */
  aspect: number
}

/** Raw detector output: one hand, image space (not mirrored unless the camera mirrors), as delivered by MediaPipe. */
export interface RawHand {
  landmarks: Vec3[]
  /** MediaPipe label, which assumes a mirrored input image (see `realSide`). */
  label: 'Left' | 'Right'
  score: number
}
