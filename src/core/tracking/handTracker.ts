import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'
import type { RawHand } from '@/types/tracking'

const base = import.meta.env.BASE_URL
const GPU_INIT_TIMEOUT_MS = 8000

/** Thin wrapper over MediaPipe HandLandmarker. All assets load from /public: works offline. */
export class HandTracker {
  private constructor(
    private readonly landmarker: HandLandmarker,
    readonly delegate: 'GPU' | 'CPU',
  ) {}

  static async create(): Promise<HandTracker> {
    const fileset = await FilesetResolver.forVisionTasks(`${base}wasm`)
    const make = (delegate: 'GPU' | 'CPU') =>
      HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: `${base}models/hand_landmarker.task`, delegate },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      })
    const forceCpu = new URLSearchParams(location.search).get('delegate') === 'cpu'
    if (!forceCpu) {
      try {
        // Some drivers hang instead of throwing, so a stuck GPU init must not stall the kiosk.
        const gpu = await Promise.race([
          make('GPU'),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('GPU init timeout')), GPU_INIT_TIMEOUT_MS),
          ),
        ])
        return new HandTracker(gpu, 'GPU')
      } catch (err) {
        console.warn('[tracking] GPU delegate unavailable, falling back to CPU', err)
      }
    }
    return new HandTracker(await make('CPU'), 'CPU')
  }

  detect(video: HTMLVideoElement, timestampMs: number): RawHand[] {
    const result = this.landmarker.detectForVideo(video, timestampMs)
    return result.landmarks.map((lm, i) => {
      const cat = result.handedness[i]?.[0]
      return {
        landmarks: lm.map((p) => ({ x: p.x, y: p.y, z: p.z })),
        label: cat?.categoryName === 'Left' ? 'Left' : 'Right',
        score: cat?.score ?? 0,
      }
    })
  }

  close(): void {
    this.landmarker.close()
  }
}
