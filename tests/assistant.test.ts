import { describe, expect, it } from 'vitest'
import { REFUSAL, knowledgeText } from '@/core/assistant/knowledge'
import { offlineAnswer } from '@/core/assistant/offline'
import { completeWord, mentionedProduct, suggest } from '@/core/assistant/suggest'

describe('NOVA offline answers', () => {
  it('answers product questions', () => {
    expect(offlineAnswer('Tell me about AXIS HRM')).toContain('AXIS HRM')
    expect(offlineAnswer('what is north beam')).toContain('NorthBeam')
  })
  it('lists products, contact and company', () => {
    expect(offlineAnswer('What products do you have?')).toContain('Plonio')
    expect(offlineAnswer('How do I contact FocalID?')).toContain('contact@focalid.tech')
    expect(offlineAnswer('What does FocalID do?')).toContain('Colombo')
  })
  it('refuses everything else', () => {
    expect(offlineAnswer('Who won the cricket match?')).toBe(REFUSAL)
    expect(offlineAnswer('what is the weather where I live')).toBe(REFUSAL)
  })
  it('knowledge text covers every product', () => {
    expect(knowledgeText()).toContain('RepDesk')
  })
})

describe('NOVA reply cleanup', () => {
  it('strips Markdown and puts list items on their own lines', async () => {
    const { toPlain } = await import('@/core/assistant/client')
    expect(toPlain('Our products: 1. **AXIS HRM**: HR. 2. *Plonio*: loans.')).toBe(
      'Our products:\n1. AXIS HRM: HR.\n2. Plonio: loans.',
    )
    expect(toPlain('## Hi\n- one\n* two')).toBe('Hi\n• one\n• two')
  })
})

describe('NOVA keyboard suggestions', () => {
  it('finishes the word being typed and offers a whole question', () => {
    const s = suggest('tell me about re')
    expect(s.words).toContain('repdesk')
    expect(s.question).toBe('tell me about repdesk')
    expect(completeWord('tell me about re', 'repdesk')).toBe('tell me about repdesk ')
  })
  it('starts with common first words and no question', () => {
    expect(suggest('')).toEqual({ words: ['what', 'tell', 'how'], question: null })
  })
  it('finds the first product a reply mentions', () => {
    expect(mentionedProduct('RepDesk is like AXIS HRM for sales')?.id).toBe('repdesk')
    expect(mentionedProduct('Hello there')).toBeNull()
  })
})
