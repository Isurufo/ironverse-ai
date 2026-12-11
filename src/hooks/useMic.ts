import { useCallback } from 'react'
import { useDictation } from '@/hooks/useDictation'
import { useLiveVoice, type LiveVoiceCallbacks } from '@/hooks/useLiveVoice'
import { useAssistant } from '@/stores/assistant'

/**
 * NOVA's microphone button. When the server has live voice (`/api/health` says so) a tap starts a
 * live voice chat; if that cannot start, or live voice is off, the tap falls back to the older
 * dictation: speech to text, then a typed-style question.
 */
export function useMic(opts: LiveVoiceCallbacks & { onText: (text: string) => void }) {
  const dictation = useDictation(opts.onText)
  const live = useLiveVoice(opts)
  const liveReady = useAssistant((s) => s.live)

  const toggle = () => {
    if (live.state !== 'idle') return live.stop() // a tap while live: stop (or cancel connecting)
    if (dictation.state !== 'idle' || !liveReady) return dictation.toggle()
    void live.start().then((started) => {
      if (!started) dictation.toggle()
    })
  }
  const stopLive = live.stop
  const stopDictation = dictation.stop
  const stop = useCallback(() => {
    stopLive()
    stopDictation()
  }, [stopLive, stopDictation])

  const state =
    live.state === 'idle'
      ? dictation.state
      : live.state === 'connecting'
        ? 'connecting'
        : 'listening'
  return {
    state,
    /** Dictation only: the words heard so far. Live voice shows them in the chat instead. */
    partial: dictation.partial,
    problem: live.problem ?? dictation.problem,
    /** NOVA's live voice is playing. */
    speaking: live.state === 'speaking',
    toggle,
    stop,
    setMuted: live.setMuted,
  } as const
}
