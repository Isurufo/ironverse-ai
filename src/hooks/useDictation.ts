import { CommitStrategy, useScribe, type UseScribeReturn } from '@elevenlabs/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { PRODUCTS } from '@/config/products'
import { MIC } from '@/config/voice'
import { voice } from '@/core/assistant/voice'

/** Words the recogniser must get right: brand names are easy to mishear. */
const KEYTERMS = ['FocalID', 'NOVA', ...PRODUCTS.map((p) => p.name)]
export const PROBLEM_SHOWN_MS = 6000

/** What went wrong, for the visitor-facing message in Nova.tsx. */
export type MicProblem = 'unavailable' | 'blocked' | 'nothing'

/**
 * Tap-to-talk. One tap listens, the first finished sentence goes to `onText`, then the mic closes.
 * Audio streams live to ElevenLabs Scribe with a one-time token from /api/scribe-token (the key
 * stays on the server). We never record or keep it: closing the chat, a tap, silence, leaving
 * and a hard time limit all release the mic.
 */
export function useDictation(onText: (text: string) => void) {
  const [starting, setStarting] = useState(false)
  const [problem, setProblem] = useState<MicProblem | null>(null)
  /** Bumped by stop(), so a start() still connecting when the visitor cancels does not open the mic. */
  const run = useRef(0)
  // Latest values for callbacks that outlive a render (scribe events, timers, unmount).
  const live = useRef<UseScribeReturn | null>(null)
  const sink = useRef(onText)
  useEffect(() => {
    sink.current = onText
  })

  /** Release the mic and drop anything half-heard. */
  const stop = useCallback(() => {
    run.current++
    live.current?.disconnect()
  }, [])

  /** Release the mic but keep what was heard so far: a tap to finish, or the time limit. */
  const finish = useCallback(() => {
    const said = live.current?.partialTranscript.trim()
    stop()
    if (said) sink.current(said)
    else setProblem('nothing')
  }, [stop])

  const scribe = useScribe({
    modelId: MIC.model,
    languageCode: MIC.language,
    commitStrategy: CommitStrategy.VAD,
    vadSilenceThresholdSecs: MIC.silenceS,
    keyterms: KEYTERMS,
    noVerbatim: true,
    onCommittedTranscript: ({ text }) => {
      const said = text.trim()
      if (!said) return // a noise-only commit: keep listening
      stop()
      sink.current(said)
    },
    onError: () => {
      stop()
      setProblem('unavailable')
    },
  })
  useEffect(() => {
    live.current = scribe
  })
  useEffect(() => stop, [stop]) // the chat closed or the screen changed: release the mic
  useEffect(() => {
    if (!problem) return
    const id = setTimeout(() => setProblem(null), PROBLEM_SHOWN_MS)
    return () => clearTimeout(id)
  }, [problem])

  const start = useCallback(async () => {
    voice.cancel() // NOVA must not hear itself
    setProblem(null)
    setStarting(true)
    const mine = ++run.current
    try {
      const r = await fetch('/api/scribe-token', { signal: AbortSignal.timeout(MIC.tokenTimeoutMs) })
      const { token } = (await r.json()) as { token?: string }
      if (!r.ok || !token) throw new Error('no token')
      if (mine !== run.current) return // cancelled while fetching
      await live.current?.connect({
        token,
        microphone: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      })
      if (mine !== run.current) return live.current?.disconnect() // cancelled while connecting
    } catch (e) {
      stop()
      setProblem(/NotAllowed|denied|permission/i.test(String(e)) ? 'blocked' : 'unavailable')
    } finally {
      setStarting(false)
    }
  }, [stop])

  const listening = scribe.status === 'connected' || scribe.status === 'transcribing'
  const state = starting || scribe.status === 'connecting' ? 'connecting' : listening ? 'listening' : 'idle'
  // The limits run from when each phase really begins, so a slow network cannot eat the listening time.
  useEffect(() => {
    if (state !== 'listening') return
    const id = setTimeout(finish, MIC.maxListenS * 1000)
    return () => clearTimeout(id)
  }, [state, finish])
  useEffect(() => {
    if (state !== 'connecting') return
    const id = setTimeout(() => {
      stop()
      setProblem('unavailable')
    }, MIC.connectTimeoutMs)
    return () => clearTimeout(id)
  }, [state, stop])
  // idle: start. listening: the visitor is done talking, send what was heard. connecting: cancel.
  const toggle = () => (state === 'idle' ? void start() : state === 'listening' ? finish() : stop())
  return { state, partial: scribe.partialTranscript, problem, toggle, stop } as const
}
