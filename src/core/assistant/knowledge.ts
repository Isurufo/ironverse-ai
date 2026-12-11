import { COMPANY, PRODUCTS } from '@/config/products'

/** Exact refusal sentence, also used by the server prompt (server/assist.mjs). */
export const REFUSAL = 'I only know about FocalID and its products. Ask me about one of them!'
export const REFUSAL_SI = 'මට උදව් කළ හැක්කේ FocalID සහ එහි නිෂ්පාදන ගැන පමණයි. ඒ ගැන මගෙන් අහන්න!'
export const isRefusal = (text: string) =>
  text.startsWith(REFUSAL.slice(0, 24)) || text.startsWith(REFUSAL_SI.slice(0, 24))

/** Plain-text knowledge sent to the model; single source of truth is config/products.ts. */
export function knowledgeText(): string {
  const products = PRODUCTS.map(
    (p) =>
      `${p.name} (${p.tag}): ${p.purpose} For: ${p.audience}${p.reference ? ` Used by: ${p.reference}.` : ''}${p.url ? ` Site: ${p.url}.` : ''} Features: ${p.features.map((f) => `${f.title} - ${f.text}`).join(' ')}`,
  ).join('\n')
  return `${COMPANY.name}: ${COMPANY.blurb} Facts: ${COMPANY.facts.join(', ')}. Website ${COMPANY.site}. Email ${COMPANY.email}. Phone ${COMPANY.phone}. WhatsApp ${COMPANY.whatsapp} (messages only). Offices: ${COMPANY.offices.join('; ')}.\nPRODUCTS:\n${products}`
}
