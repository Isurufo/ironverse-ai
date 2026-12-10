import { create } from 'zustand'
import { VOICE } from '@/config/voice'
import { audio } from '@/core/audio/audio'
import { prepareSpeech, pickVoice } from '@/core/assistant/speech'
import { useSettings } from '@/stores/settings'

/** What the UI needs: is NOVA talking right now, and which English voices this PC has. */
export const useVoice = create<{ speaking: boolean; voices: string[]; failed: boolean }>(() => ({
  speaking: false,
  voices: [],
  /** The last attempt to speak failed (blocked by the browser, or the engine hung): show the text. */
  failed: false,
}))

const synth = (): SpeechSynthesis | null =>
  typeof speechSynthesis === 'undefined' ? null : speechSynthesis

/** Bumped on every speak/cancel, so events from an utterance that was replaced are ignored. */
let run = 0
let guard: ReturnType<typeof setTimeout> | undefined

function finish(): void {
  clearTimeout(guard)
  if (!useVoice.getState().speaking) return
  useVoice.setState({ speaking: false })
  audio.setSpeech(false)
}

function refreshVoices(): void {
  const all = synth()?.getVoices() ?? []
  const en = all.filter((v) => v.lang.toLowerCase().startsWith(VOICE.lang))
  useVoice.setState({ voices: en.map((v) => v.name) })
}
// Voices load asynchronously in Chrome; the list is empty until `voiceschanged` fires.
synth()?.addEventListener('voiceschanged', refreshVoices)
refreshVoices()

export const voice = {
  /** Reads `text` aloud, replacing anything already being said. Silent when voice is off or no voice is installed. */
  speak(text: string): void {
    voice.cancel()
    const s = synth()
    const { voiceOn, voiceName, voiceRate } = useSettings.getState()
    const voices = s?.getVoices() ?? []
    if (!s || !voiceOn || voices.length === 0) return
    const parts = prepareSpeech(text)
    if (parts.length === 0) return
    const picked = pickVoice(voices, voiceName)
    const id = ++run
    const abort = () => {
      if (run !== id) return
      run++ // late events from the rest of this queue are ignored
      s.cancel()
      useVoice.setState({ failed: true })
      finish()
    }
    guard = setTimeout(abort, text.length * VOICE.maxMsPerChar + VOICE.graceMs)
    parts.forEach((part, i) => {
      const u = new SpeechSynthesisUtterance(part)
      if (picked) {
        u.voice = picked
        u.lang = picked.lang
      }
      u.rate = voiceRate
      u.pitch = VOICE.pitch
      u.volume = VOICE.volume
      if (i === 0) {
        u.onstart = () => {
          if (run !== id) return
          useVoice.setState({ speaking: true, failed: false })
          audio.setSpeech(true)
        }
      }
      u.onend = () => {
        if (run === id && i === parts.length - 1) finish()
      }
      u.onerror = abort // e.g. "not-allowed": the browser wants a click before it will speak
      s.speak(u)
    })
  },

  cancel(): void {
    run++
    synth()?.cancel()
    finish()
  },
}
