import type { Quality } from '@/stores/settings'

export interface QualityPreset {
  dpr: number
  bloom: boolean
  particleCapacity: number
  /** Multiplier on per-frame particle emission. */
  emission: number
  arcCount: number
  arcSegments: number
}

export const QUALITY: Record<Quality, QualityPreset> = {
  low: { dpr: 1, bloom: false, particleCapacity: 800, emission: 0.4, arcCount: 3, arcSegments: 6 },
  medium: {
    dpr: 1,
    bloom: true,
    particleCapacity: 2500,
    emission: 0.8,
    arcCount: 5,
    arcSegments: 8,
  },
  high: {
    dpr: 1.5,
    bloom: true,
    particleCapacity: 6000,
    emission: 1.3,
    arcCount: 8,
    arcSegments: 10,
  },
}
