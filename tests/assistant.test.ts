import { describe, expect, it } from 'vitest'
import { REFUSAL, REFUSAL_SI, knowledgeText } from '@/core/assistant/knowledge'
import { offlineAnswer } from '@/core/assistant/offline'
import { completeWord, mentionedProducts, suggest } from '@/core/assistant/suggest'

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
  it('answers common Sinhala questions in Sinhala and recognizes Sinhala product names', () => {
    expect(offlineAnswer('AXIS HRM ගැන කියන්න')).toContain('වැටුප්')
    expect(offlineAnswer('ප්ලෝනියෝ ගැන කියන්න')).toContain('ක්ෂුද්‍ර මූල්‍ය')
    expect(offlineAnswer('FocalID එකේ නිෂ්පාදන මොනවාද?')).toContain('RepDesk')
    expect(offlineAnswer('FocalID සම්බන්ධ කරගන්නේ කොහොමද?')).toContain('දුරකථන')
    expect(offlineAnswer('කවුද ක්‍රිකට් තරගය දිනුවේ?')).toBe(REFUSAL_SI)
  })
  it('knowledge text covers every product', () => {
    expect(knowledgeText()).toContain('RepDesk')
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
  it('finds every product a reply mentions in reply order', () => {
    expect(mentionedProducts('RepDesk is like AXIS HRM for sales').map((p) => p.id)).toEqual([
      'repdesk',
      'axis-hrm',
    ])
    expect(mentionedProducts('Hello there')).toEqual([])
  })
})
