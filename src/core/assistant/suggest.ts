import { PRODUCTS, type Product } from '@/config/products'

/** Whole questions the on-screen keyboard offers once the draft matches their start. */
export const QUESTIONS = [
  'what products do you have',
  'tell me about axis hrm',
  'tell me about plonio',
  'tell me about repdesk',
  'tell me about northbeam',
  'how do i contact focalid',
  'who uses repdesk',
  'can i see a demo',
]

const WORDS = [
  ...new Set([
    ...PRODUCTS.flatMap((p) => p.name.toLowerCase().split(' ')),
    ...'focalid products product contact demo price tell about what who how where does do is the me can you have uses'.split(
      ' ',
    ),
  ]),
]
const STARTERS = ['what', 'tell', 'how']
const MAX_WORDS = 3

/** Keyboard predictions for a draft: words that finish the last word, plus a whole question if one fits. */
export function suggest(draft: string): { words: string[]; question: string | null } {
  const text = draft.toLowerCase()
  const last = text.split(' ').pop() ?? ''
  const words = last
    ? WORDS.filter((w) => w.startsWith(last) && w !== last).slice(0, MAX_WORDS)
    : STARTERS
  const start = text.trim()
  const question =
    start.length >= 3 ? (QUESTIONS.find((q) => q.startsWith(start) && q !== start) ?? null) : null
  return { words, question }
}

/** Replaces the word being typed with `word`, ready for the next one. */
export const completeWord = (draft: string, word: string) => draft.replace(/\S*$/, '') + word + ' '

/** First FocalID product a NOVA reply talks about, for the "show me" card. */
export function mentionedProduct(text: string): Product | null {
  const t = text.toLowerCase()
  let best: { p: Product; at: number } | null = null
  for (const p of PRODUCTS) {
    const at = t.indexOf(p.name.toLowerCase())
    if (at >= 0 && (!best || at < best.at)) best = { p, at }
  }
  return best?.p ?? null
}
