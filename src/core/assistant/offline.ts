import { COMPANY, PRODUCTS } from '@/config/products'
import { REFUSAL } from './knowledge'

const has = (words: Set<string>, ...keys: string[]) => keys.some((k) => words.has(k))

/** Keyword answers from products.ts, used when the online model is unreachable. */
export function offlineAnswer(question: string): string {
  const q = question.toLowerCase()
  const words = new Set(q.match(/[a-z]+/g) ?? [])
  const flat = q.replace(/\s/g, '') // "north beam" -> "northbeam"
  const product = PRODUCTS.find((p) => {
    const name = p.name.toLowerCase()
    return (
      [p.id, ...name.split(' ')].some((k) => q.includes(k)) ||
      flat.includes(name.replace(/\s/g, ''))
    )
  })
  if (product) {
    const feats = product.features.map((f) => f.title).join(', ')
    return `${product.name}: ${product.purpose} Features: ${feats}.`
  }
  if (has(words, 'contact', 'email', 'phone', 'whatsapp', 'reach', 'office', 'address', 'location'))
    return `Email ${COMPANY.email}, phone ${COMPANY.phone}. Colombo office: ${COMPANY.offices[0]}.`
  if (has(words, 'products', 'product', 'offer', 'sell', 'solutions', 'software'))
    return `FocalID products: ${PRODUCTS.map((p) => `${p.name} (${p.tag.toLowerCase()})`).join(', ')}.`
  if (has(words, 'focalid', 'company') || q.includes('focal id'))
    return `${COMPANY.blurb} ${COMPANY.facts.join(', ')}.`
  if (has(words, 'hi', 'hello', 'hey')) return 'Hello! Ask me about FocalID and its products.'
  return REFUSAL
}
