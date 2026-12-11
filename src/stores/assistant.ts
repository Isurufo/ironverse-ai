import { create } from 'zustand'
import { LIVE, geminiVoice } from '@/config/voice'
import { isRefusal } from '@/core/assistant/knowledge'
import { LiveError, openLive, type LiveSession, type LiveTurn, type MicProblem } from '@/core/assistant/live'
import { offlineAnswer } from '@/core/assistant/offline'
import { audio } from '@/core/audio/audio'
import { useSettings } from '@/stores/settings'

export interface NovaMsg {
  id: number
  role: 'user' | 'nova'
  text: string
  offTopic?: boolean
  /** The text and audio arrive together from Gemini. */
  voiced?: boolean
}

export const GREETING = "Hello! I'm NOVA. Ask me anything about FocalID and our products."
const fresh = (): NovaMsg[] => [{ id: 0, role: 'nova', text: GREETING }]

interface AssistantStore {
  open: boolean
  msgs: NovaMsg[]
  thinking: boolean
  offline: boolean
  live: boolean
  keys: boolean
  muted: boolean
  captions: boolean | null
  speaking: boolean
  voiceFailed: boolean
  micState: 'idle' | 'connecting' | 'listening'
  problem: MicProblem | null
  activityAt: number
  setOpen: (open: boolean) => void
  setOffline: (offline: boolean) => void
  setLive: (live: boolean) => void
  voiceText: (role: 'user' | 'nova', text: string) => void
  voiceTurnEnd: () => void
  toggleKeys: () => void
  toggleMute: () => void
  setCaptions: (on: boolean) => void
  syncVoice: () => void
  toggleMic: () => Promise<void>
  stopMic: () => void
  ask: (text: string) => Promise<void>
  openWith: (text: string) => Promise<void>
  reset: () => void
}

let seq = 1
let epoch = 0
let micRequest = 0
let turn: { user?: number; nova?: number } = {}
let pendingText = ''
let session: LiveSession | null = null
let sessionVoice = ''

function closeSession(): void {
  const previous = session
  session = null
  previous?.stop()
  micRequest++
  audio.setSpeech(false)
}

/** One owner for typed and microphone turns, including calls from product cards. */
export const useAssistant = create<AssistantStore>((set, get) => {
  const fallback = () => {
    if (!pendingText) return
    const text = offlineAnswer(pendingText)
    set((s) => ({
      thinking: false,
      offline: true,
      voiceFailed: true,
      msgs: turn.nova ? s.msgs : [...s.msgs, { id: seq++, role: 'nova', text, offTopic: isRefusal(text) }],
    }))
    pendingText = ''
    turn = {}
  }

  const connect = async () => {
    if (!get().live) throw new LiveError('unavailable')
    const settings = useSettings.getState()
    const voiceName = geminiVoice(settings.voiceName)
    if (session && sessionVoice !== voiceName) closeSession()
    if (session) {
      await session.ready
      return session
    }
    const mine = epoch
    // The current typed question is sent after ready, so only completed turns seed the session.
    const history: LiveTurn[] = get().msgs
      .filter((m) => m.id !== 0 && m.id !== turn.user && m.text.trim())
      .slice(-LIVE.historyTurns)
      .map((m) => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.text.slice(0, LIVE.historyChars) }],
      }))
    let user = ''
    let nova = ''
    const current = () => mine === epoch && session === next
    const next = openLive({
      onUser: (piece) => {
        if (!current()) return
        user += piece
        set({ thinking: true })
        get().voiceText('user', user)
      },
      onNova: (piece) => {
        if (!current()) return
        nova += piece
        set({ thinking: false })
        get().voiceText('nova', nova)
      },
      onTurnEnd: () => {
        if (!current()) return
        user = nova = ''
        get().voiceTurnEnd()
      },
      onSpeaking: (speaking) => {
        if (!current()) return
        set({ speaking, ...(speaking ? { thinking: false } : {}) })
        const s = useSettings.getState()
        audio.setSpeech(speaking && s.voiceOn && !get().muted && s.volume > 0)
      },
      onMicrophone: (on) => {
        if (current() && (on || get().micState === 'listening'))
          set({ micState: on ? 'listening' : 'idle' })
      },
      onActivity: () => {
        if (current()) set({ activityAt: performance.now() })
      },
      onEnd: (why) => {
        if (!current()) return
        session = null
        micRequest++
        audio.setSpeech(false)
        set({
          speaking: false,
          micState: 'idle',
          thinking: false,
          ...(why === 'error' ? { voiceFailed: true, problem: 'unavailable' as const } : {}),
        })
        fallback()
        turn = {}
      },
    }, { voiceName, history, muted: !settings.voiceOn || get().muted, volume: settings.volume })
    session = next
    sessionVoice = voiceName
    await next.ready
    if (!current()) throw new LiveError('unavailable')
    set({ offline: false, live: true, voiceFailed: false })
    return next
  }

  return {
    open: false,
    msgs: fresh(),
    thinking: false,
    offline: false,
    live: false,
    keys: false,
    muted: false,
    captions: null,
    speaking: false,
    voiceFailed: false,
    micState: 'idle',
    problem: null,
    activityAt: 0,
    setOpen: (open) => {
      if (!open) get().reset()
      else set({ open })
    },
    setOffline: (offline) => set({ offline }),
    setLive: (live) => set({ live }),
    voiceText: (role, text) => set((s) => {
      const id = (turn[role] ??= seq++)
      const msg: NovaMsg = { id, role, text, voiced: true, offTopic: role === 'nova' && isRefusal(text) }
      if (s.msgs.some((m) => m.id === id))
        return { msgs: s.msgs.map((m) => m.id === id ? msg : m) }
      const answer = role === 'user' ? s.msgs.findIndex((m) => m.id === turn.nova) : -1
      return {
        msgs: answer < 0 ? [...s.msgs, msg] : [...s.msgs.slice(0, answer), msg, ...s.msgs.slice(answer)],
      }
    }),
    voiceTurnEnd: () => {
      pendingText = ''
      turn = {}
      set({ thinking: false })
    },
    toggleKeys: () => set((s) => ({ keys: !s.keys })),
    toggleMute: () => {
      set((s) => ({ muted: !s.muted }))
      get().syncVoice()
    },
    setCaptions: (captions) => set({ captions }),
    syncVoice: () => {
      const s = useSettings.getState()
      session?.setMuted(!s.voiceOn || get().muted, s.volume)
      audio.setSpeech(get().speaking && s.voiceOn && !get().muted && s.volume > 0)
    },
    stopMic: () => {
      micRequest++
      void session?.setMicrophone(false)
      set({ micState: 'idle' })
    },
    toggleMic: async () => {
      if (get().micState !== 'idle') return get().stopMic()
      if (!useSettings.getState().micOn || get().thinking) return
      const request = ++micRequest
      const mine = epoch
      set({ micState: 'connecting', problem: null })
      const timer = setTimeout(() => {
        if (request !== micRequest) return
        get().stopMic()
        set({ problem: 'unavailable' })
      }, LIVE.connectTimeoutMs)
      try {
        const s = await connect()
        if (request !== micRequest || mine !== epoch) return
        await s.setMicrophone(true)
      } catch (error) {
        if (mine !== epoch || request !== micRequest) return
        set({ micState: 'idle', problem: error instanceof LiveError ? error.kind : 'unavailable' })
      } finally {
        clearTimeout(timer)
      }
    },
    ask: async (raw) => {
      const text = raw.trim().slice(0, LIVE.maxTextChars)
      if (!text || get().thinking) return
      get().stopMic()
      pendingText = text
      turn = { user: seq++ }
      set((s) => ({
        msgs: [...s.msgs, { id: turn.user!, role: 'user', text }],
        thinking: true,
        problem: null,
      }))
      const mine = epoch
      try {
        const s = await connect()
        if (mine === epoch) s.sendText(text)
      } catch {
        if (mine === epoch) fallback()
      }
    },
    openWith: async (text) => {
      set({ open: true })
      await get().ask(text)
    },
    reset: () => {
      epoch++
      closeSession()
      pendingText = ''
      turn = {}
      set({ open: false, msgs: fresh(), thinking: false, keys: false, muted: false, captions: null, speaking: false, micState: 'idle', problem: null, voiceFailed: false })
    },
  }
})
