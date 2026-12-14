import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { ROUND_S, roundSeconds, type RoundS } from '@/config/combat'
import { geminiVoice } from '@/config/voice'

export type Quality = 'low' | 'medium' | 'high'

export interface Settings {
  cameraDeviceId: string | null
  /**
   * The camera (or its driver) already mirrors its picture, as some laptops do. Without this, the
   * picture looks reversed, hands move the wrong way and Left/Right are swapped.
   */
  cameraMirrored: boolean
  /** 0.5 (relaxed, slower confirm) .. 1.5 (twitchy, faster confirm). */
  gestureSensitivity: number
  quality: Quality
  volume: number
  screenShake: boolean
  showLandmarks: boolean
  /** NOVA talks. Staff switch; visitors only get a per-visit mute (stores/assistant). */
  voiceOn: boolean
  /** Selected Gemini Live voice. Older PC voice names migrate to the default. */
  voiceName: string
  /** Staff default: NOVA's replies are spoken only, no text. A visitor can switch text on (stores/assistant). */
  voiceOnly: boolean
  /** Visitors may talk to NOVA (mic button). Staff switch; needs internet at the venue. */
  micOn: boolean
  /** Combat round length in seconds (staff). The leaderboard is kept per length. */
  roundS: RoundS
}

interface SettingsStore extends Settings {
  set: (patch: Partial<Settings>) => void
}

export const DEFAULT_SETTINGS: Settings = {
  cameraDeviceId: null,
  cameraMirrored: false,
  gestureSensitivity: 1,
  quality: 'medium',
  volume: 0.7,
  screenShake: true,
  showLandmarks: false,
  voiceOn: true,
  voiceName: geminiVoice(null),
  voiceOnly: false,
  micOn: true,
  roundS: ROUND_S.default,
}

export const useSettings = create<SettingsStore>()(
  persist((set) => ({ ...DEFAULT_SETTINGS, set: (patch) => set(patch) }), {
    name: 'ironverse.settings',
    merge: (persisted, current) => {
      const saved = persisted as Partial<Settings> | undefined
      return {
        ...current,
        ...saved,
        voiceName: geminiVoice(saved?.voiceName),
        roundS: roundSeconds(saved?.roundS),
      }
    },
  }),
)
