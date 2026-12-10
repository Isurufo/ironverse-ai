import { SAY, VOICE } from '@/config/voice'

/**
 * Turns a chat reply into sentences a speech engine reads well: brand words, emails, web
 * addresses and phone numbers spelled out, markdown symbols dropped. One string per sentence,
 * because Chrome cuts off long utterances.
 */
export function prepareSpeech(text: string): string[] {
  let t = text
  for (const [re, say] of SAY) t = t.replace(re, say)
  t = t
    .replace(/https?:\/\//gi, '')
    .replace(/@/g, ' at ')
    .replace(/(?<=[a-z0-9])\.(?=[a-z][a-z0-9-]*\b)/gi, ' dot ') // axis-hrm.app, a.b@c.tech
    .replace(/\+?\d[\d ()-]{6,}\d/g, (m) => m.replace('+', 'plus ').replace(/[()-]/g, '').replace(/\d/g, '$& '))
    .replace(/[*_#`•·|]/g, ' ')
    .replace(/(^|\n)[^\S\n]*-[^\S\n]+/g, '$1') // list bullets
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/([.!?:;,])?[^\S\n]*\n+\s*/g, (_, p: string | undefined) => `${p ?? '.'} `)
    .replace(/\s+/g, ' ')
    .trim()
  return t.split(/(?<=[.!?])\s+/).filter((s) => /[a-z0-9]/i.test(s))
}

type Pickable = { name: string; lang: string }

/** The saved voice if it is still installed, else the best English one by `VOICE.prefer`, else any English one. */
export function pickVoice<T extends Pickable>(voices: readonly T[], saved: string | null): T | null {
  const named = saved ? voices.find((v) => v.name === saved) : undefined
  if (named) return named
  const en = voices.filter((v) => v.lang.toLowerCase().startsWith(VOICE.lang))
  for (const re of VOICE.prefer) {
    const hit = en.find((v) => re.test(v.name))
    if (hit) return hit
  }
  return en[0] ?? null
}
