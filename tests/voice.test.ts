import { describe, expect, it } from 'vitest'
import { pickVoice, prepareSpeech } from '@/core/assistant/speech'

describe('prepareSpeech', () => {
  it('splits a reply into sentences', () => {
    expect(prepareSpeech('Hello there. How can I help? Ask away!')).toEqual([
      'Hello there.',
      'How can I help?',
      'Ask away!',
    ])
  })

  it('spells out brand words', () => {
    const [s] = prepareSpeech('FocalID makes RepDesk and NorthBeam.')
    expect(s).toBe('Focal I D makes Rep Desk and North Beam.')
  })

  it('reads emails, web addresses and phone numbers', () => {
    const [mail] = prepareSpeech('Write to contact@focalid.tech today.')
    expect(mail).toBe('Write to contact at Focal I D dot tech today.')
    const [web] = prepareSpeech('See https://axis-hrm.app now.')
    expect(web).toBe('See axis-hrm dot app now.')
    const [tel] = prepareSpeech('Call +94 770 6500 99.')
    expect(tel).toBe('Call plus 9 4 7 7 0 6 5 0 0 9 9 .')
  })

  it('turns lists and markdown into plain sentences', () => {
    expect(prepareSpeech('**Products**\n- AXIS HRM\n- Plonio')).toEqual([
      'Products.',
      'AXIS H R M.',
      'Plonio',
    ])
  })

  it('returns nothing for text with no words', () => {
    expect(prepareSpeech(' ** — ')).toEqual([])
  })
})

describe('pickVoice', () => {
  const v = (name: string, lang = 'en-US') => ({ name, lang })
  const voices = [
    v('Microsoft David', 'en-US'),
    v('Microsoft Zira', 'en-US'),
    v('Microsoft Aria Online (Natural)', 'en-US'),
    v('Microsoft Hemant', 'hi-IN'),
  ]

  it('uses the saved voice when installed', () => {
    expect(pickVoice(voices, 'Microsoft David')?.name).toBe('Microsoft David')
  })

  it('prefers natural voices, then the preference order', () => {
    expect(pickVoice(voices, null)?.name).toBe('Microsoft Aria Online (Natural)')
    expect(pickVoice(voices.slice(0, 2), null)?.name).toBe('Microsoft Zira')
  })

  it('ignores a saved voice that is gone, and non-English voices', () => {
    expect(pickVoice(voices.slice(0, 1), 'Gone')?.name).toBe('Microsoft David')
    expect(pickVoice([v('Microsoft Hemant', 'hi-IN')], null)).toBeNull()
  })
})
