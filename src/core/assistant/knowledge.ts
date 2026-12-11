import { COMPANY, PRODUCTS } from '@/config/products'

/** Exact refusal sentence, also used by the server prompt (server/assist.mjs). */
export const REFUSAL = 'I only know about FocalID and its products. Ask me about one of them!'

/** Plain-text knowledge sent to the model; single source of truth is config/products.ts. */
export function knowledgeText(): string {
  const products = PRODUCTS.map(
    (p) =>
      `${p.name} (${p.tag}): ${p.purpose} For: ${p.audience}${p.reference ? ` Used by: ${p.reference}.` : ''}${p.url ? ` Site: ${p.url}.` : ''} Features: ${p.features.map((f) => `${f.title} - ${f.text}`).join(' ')}`,
  ).join('\n')
  return `${COMPANY.name}: ${COMPANY.blurb} Facts: ${COMPANY.facts.join(', ')}. Website ${COMPANY.site}. Email ${COMPANY.email}. Phone ${COMPANY.phone}. WhatsApp ${COMPANY.whatsapp} (messages only). Offices: ${COMPANY.offices.join('; ')}.\nPRODUCTS:\n${products}`
}
