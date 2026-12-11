import { create } from 'zustand'
import { askNova } from '@/core/assistant/client'
import { REFUSAL } from '@/core/assistant/knowledge'

export interface NovaMsg {
  id: number
  role: 'user' | 'nova'
  text: string
  offTopic?: boolean
  /** Came from the live voice chat: spoken by the voice model itself and shown as it streams in. */
  voiced?: boolean
}

export const GREETING = "Hello! I'm NOVA. Ask me anything about FocalID and our products."
const fresh = (): NovaMsg[] => [{ id: 0, role: 'nova', text: GREETING }]

interface AssistantStore {
  open: boolean
  msgs: NovaMsg[]
  thinking: boolean
  offline: boolean
  /** The server offers live voice chat (from /api/health). */
  live: boolean
  keys: boolean
  /** This visitor muted NOVA's voice. Cleared by reset(), so the next visitor hears it again. */
  muted: boolean
  /** This visitor chose to show (true) or hide (false) NOVA's text. null = follow the staff default. Cleared by reset(). */
  captions: boolean | null
  setOpen: (o: boolean) => void
  setOffline: (o: boolean) => void
  setLive: (l: boolean) => void
  /**
   * Live voice: the words of one side of the current turn so far. The same message grows in place
   * as the transcript streams in; the visitor's words always sit above NOVA's answer.
   */
  voiceText: (role: 'user' | 'nova', text: string) => void
  /** Live voice: the turn is over; the next words start new messages. */
  voiceTurnEnd: () => void
  toggleKeys: () => void
  toggleMute: () => void
  setCaptions: (on: boolean) => void
  ask: (text: string) => Promise<void>
  /** Opens the panel and asks straight away (product screen button). */
  openWith: (text: string) => Promise<void>
  /** New visitor: close and forget the chat. */
  reset: () => void
}

let seq = 1
/** Bumped by reset() so a reply that arrives after the visitor left is dropped. */
let epoch = 0
/** Message ids of the live-voice turn in progress, so each transcript piece updates the right one. */
let turn: { user?: number; nova?: number } = {}

export const useAssistant = create<AssistantStore>((set, get) => ({
  open: false,
  msgs: fresh(),
  thinking: false,
  offline: false,
  live: false,
  keys: false,
  muted: false,
  captions: null,
  setOpen: (open) => set({ open }),
  setOffline: (offline) => set({ offline }),
  setLive: (live) => set({ live }),
  voiceText: (role, text) =>
    set((s) => {
      const id = (turn[role] ??= seq++)
      const msg: NovaMsg = {
        id,
        role,
        text,
        voiced: true,
        offTopic: role === 'nova' && text.startsWith(REFUSAL.slice(0, 24)),
      }
      if (s.msgs.some((m) => m.id === id))
        return { msgs: s.msgs.map((m) => (m.id === id ? msg : m)) }
      // A late transcript of the visitor's words still goes above NOVA's answer.
      const answer = role === 'user' ? s.msgs.findIndex((m) => m.id === turn.nova) : -1
      return {
        msgs:
          answer < 0
            ? [...s.msgs, msg]
            : [...s.msgs.slice(0, answer), msg, ...s.msgs.slice(answer)],
      }
    }),
  voiceTurnEnd: () => {
    turn = {}
  },
  toggleKeys: () => set((s) => ({ keys: !s.keys })),
  toggleMute: () => set((s) => ({ muted: !s.muted })),
  setCaptions: (captions) => set({ captions }),
  ask: async (raw) => {
    const text = raw.trim().slice(0, 300)
    if (!text || get().thinking) return
    set((s) => ({ msgs: [...s.msgs, { id: seq++, role: 'user', text }], thinking: true }))
    const mine = epoch
    const history = get()
      .msgs.slice(1) // drop the canned greeting
      .map((m) => ({
        role: m.role === 'user' ? ('user' as const) : ('assistant' as const),
        content: m.text,
      }))
    const r = await askNova(history)
    if (mine !== epoch) return
    set((s) => ({
      thinking: false,
      offline: r.offline,
      msgs: [
        ...s.msgs,
        {
          id: seq++,
          role: 'nova',
          text: r.text,
          offTopic: r.text.startsWith(REFUSAL.slice(0, 24)),
        },
      ],
    }))
  },
  openWith: async (text) => {
    set({ open: true })
    await get().ask(text)
  },
  reset: () => {
    epoch++
    turn = {}
    set({ open: false, msgs: fresh(), thinking: false, keys: false, muted: false, captions: null })
  },
}))
