import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { VOICE } from '@/config/voice'

export type Quality = 'low' | 'medium' | 'high'

export interface Settings {
  cameraDeviceId: string | null
  /** 0.5 (relaxed, slower confirm) .. 1.5 (twitchy, faster confirm). */
  gestureSensitivity: number
  quality: Quality
  volume: number
  screenShake: boolean
  showLandmarks: boolean
  /** NOVA talks. Staff switch; visitors only get a per-visit mute (stores/assistant). */
  voiceOn: boolean
  /** Chosen speech voice by name; null = auto-pick the best English one. */
  voiceName: string | null
  /** Speaking speed, see VOICE.rate. */
  voiceRate: number
  /** Staff default: NOVA's replies are spoken only, no text. A visitor can switch text on (stores/assistant). */
  voiceOnly: boolean
}

interface SettingsStore extends Settings {
  set: (patch: Partial<Settings>) => void
}

export const DEFAULT_SETTINGS: Settings = {
  cameraDeviceId: null,
  gestureSensitivity: 1,
  quality: 'medium',
  volume: 0.7,
  screenShake: true,
  showLandmarks: false,
  voiceOn: true,
  voiceName: null,
  voiceRate: VOICE.rate.default,
  voiceOnly: false,
}

export const useSettings = create<SettingsStore>()(
  persist((set) => ({ ...DEFAULT_SETTINGS, set: (patch) => set(patch) }), {
    name: 'ironverse.settings',
  }),
)
