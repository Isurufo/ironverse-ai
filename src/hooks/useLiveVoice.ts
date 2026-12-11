import { useCallback, useEffect, useRef, useState } from 'react'
import { LIVE } from '@/config/voice'
import { LiveError, openLive, type LiveEnd, type LiveSession } from '@/core/assistant/live'
import { audio } from '@/core/audio/audio'
import { PROBLEM_SHOWN_MS, type MicProblem } from '@/hooks/useDictation'

export type LiveState = 'idle' | 'connecting' | 'listening' | 'speaking'

export interface LiveVoiceCallbacks {
  /** The visitor's words so far in this turn; called again, longer, as the transcript arrives. */
  onUser: (text: string) => void
  /** NOVA's words so far in this turn. */
  onNova: (text: string) => void
  /** NOVA finished her answer: the next words start a new turn. */
  onTurnEnd: () => void
  /** Someone is speaking: the visitor is still here. */
  onActivity: () => void
}

/**
 * Live voice chat with NOVA (see core/assistant/live.ts). One tap opens a session that stays open
 * for the whole conversation. It closes on a tap, on silence, on `stop()` (the chat closed or the
 * visitor left) and at the time limit in config `LIVE`. We never record or keep the audio.
 */
export function useLiveVoice(callbacks: LiveVoiceCallbacks) {
  const [state, setState] = useState<LiveState>('idle')
  const [problem, setProblem] = useState<MicProblem | null>(null)
  /** Bumped by stop() and start(), so events from a session that was replaced are ignored. */
  const run = useRef(0)
  const session = useRef<LiveSession | null>(null)
  const muted = useRef(false)
  const heard = useRef(false)
  const said = useRef({ user: '', nova: '' })
  const sink = useRef(callbacks)
  useEffect(() => {
    sink.current = callbacks
  })

  const stop = useCallback(() => {
    run.current++
    session.current?.stop()
    session.current = null
    audio.setSpeech(false)
    setState('idle')
  }, [])
  useEffect(() => stop, [stop]) // the chat closed or the screen changed: release the mic
  useEffect(() => {
    // A mic prompt nobody answers, or a connection that never opens, must not leave the button stuck.
    if (state !== 'connecting') return
    const id = setTimeout(() => {
      stop()
      setProblem('unavailable')
    }, LIVE.connectTimeoutMs)
    return () => clearTimeout(id)
  }, [state, stop])
  useEffect(() => {
    if (!problem) return
    const id = setTimeout(() => setProblem(null), PROBLEM_SHOWN_MS)
    return () => clearTimeout(id)
  }, [problem])

  /** Opens a session. `false` = it could not start (no token, no connection): the caller may fall back. */
  const start = useCallback(async (): Promise<boolean> => {
    if (session.current) return true
    const mine = ++run.current
    const live =
      <A extends unknown[]>(fn: (...a: A) => void) =>
      (...a: A) => {
        if (mine === run.current) fn(...a)
      }
    setProblem(null)
    setState('connecting')
    heard.current = false
    said.current = { user: '', nova: '' }
    try {
      const s = await openLive({
        onReady: live(() => setState('listening')),
        onUser: live((piece: string) => {
          heard.current = true
          said.current.user += piece
          sink.current.onUser(said.current.user)
        }),
        onNova: live((piece: string) => {
          said.current.nova += piece
          sink.current.onNova(said.current.nova)
        }),
        onTurnEnd: live(() => {
          said.current = { user: '', nova: '' }
          sink.current.onTurnEnd()
        }),
        onSpeaking: live((on: boolean) => {
          audio.setSpeech(on)
          setState(on ? 'speaking' : 'listening')
        }),
        onActivity: live(() => sink.current.onActivity()),
        onEnd: live((why: LiveEnd) => {
          session.current = null
          audio.setSpeech(false)
          setState('idle')
          if (why === 'error') setProblem('unavailable')
          else if (why === 'silence' && !heard.current) setProblem('nothing')
        }),
      })
      if (mine !== run.current) {
        s.stop() // cancelled while connecting
        return true
      }
      session.current = s
      s.setMuted(muted.current)
      return true
    } catch (e) {
      if (mine !== run.current) return true
      setState('idle')
      if (e instanceof LiveError && e.kind === 'blocked') {
        setProblem('blocked')
        return true // the mic itself is refused: falling back would fail the same way
      }
      return false
    }
  }, [])

  const setMuted = useCallback((m: boolean) => {
    muted.current = m
    session.current?.setMuted(m)
  }, [])

  return { state, problem, start, stop, setMuted } as const
}
