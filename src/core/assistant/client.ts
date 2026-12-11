import { knowledgeText } from './knowledge'
import { offlineAnswer } from './offline'

export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
}

/** The chat shows plain text: drop Markdown marks and put each numbered item on its own line. */
export function toPlain(text: string): string {
  return text
    .replace(/^\s*[-*•]\s+/gm, '• ')
    .replace(/[*`]|__|^#+\s*/gm, '')
    .replace(/\s+(\d+\.\s)/g, '\n$1')
    .trim()
}

/** Asks the online model through /api/assist; any failure falls back to the saved answers. */
export async function askNova(history: ChatTurn[]): Promise<{ text: string; offline: boolean }> {
  try {
    const r = await fetch('/api/assist', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ knowledge: knowledgeText(), messages: history }),
      signal: AbortSignal.timeout(15000),
    })
    const reply = r.ok ? ((await r.json()) as { reply?: unknown }).reply : null
    if (typeof reply === 'string' && reply) return { text: toPlain(reply), offline: false }
  } catch {
    /* fall through to offline */
  }
  return { text: offlineAnswer(history.at(-1)?.content ?? ''), offline: true }
}

/** `online`: the chat brain works. `live`: the server also offers live voice chat. */
export async function novaStatus(): Promise<{ online: boolean; live: boolean }> {
  try {
    const r = await fetch('/api/health', { signal: AbortSignal.timeout(3000) })
    const body = (await r.json().catch(() => ({}))) as { live?: unknown }
    return { online: r.ok, live: body.live === true }
  } catch {
    return { online: false, live: false }
  }
}
