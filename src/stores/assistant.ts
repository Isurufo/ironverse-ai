import { create } from 'zustand'
import { askNova } from '@/core/assistant/client'
import { REFUSAL } from '@/core/assistant/knowledge'

export interface NovaMsg {
  id: number
  role: 'user' | 'nova'
  text: string
  offTopic?: boolean
}

export const GREETING ="Hello! I'm NOVA. Ask me anything about FocalID and our products."
const fresh = (): NovaMsg[] => [{ id: 0, role: 'nova', text: GREETING }]

interface AssistantStore {
  open: boolean
  msgs: NovaMsg[]
  thinking: boolean
  offline: boolean
  keys: boolean
  /** This visitor muted NOVA's voice. Cleared by reset(), so the next visitor hears it again. */
  muted: boolean
  /** This visitor chose to show (true) or hide (false) NOVA's text. null = follow the staff default. Cleared by reset(). */
  captions: boolean | null
  setOpen: (o: boolean) => void
  setOffline: (o: boolean) => void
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

export const useAssistant = create<AssistantStore>((set, get) => ({
  open: false,
  msgs: fresh(),
  thinking: false,
  offline: false,
  keys: false,
  muted: false,
  captions: null,
  setOpen: (open) => set({ open }),
  setOffline: (offline) => set({ offline }),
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
    set({ open: false, msgs: fresh(), thinking: false, keys: false, muted: false, captions: null })
  },
}))
