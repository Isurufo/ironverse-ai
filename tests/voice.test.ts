// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { GEMINI_VOICES, geminiVoice } from '@/config/voice'
import { useSettings } from '@/stores/settings'

describe('Gemini voice settings', () => {
  it('preserves supported names and replaces old PC voice preferences', () => {
    expect(geminiVoice('Puck')).toBe('Puck')
    expect(geminiVoice('Microsoft Zira')).toBe('Kore')
    expect(geminiVoice(null)).toBe('Kore')
    expect(geminiVoice('')).toBe('Kore')
    expect(new Set(GEMINI_VOICES).size).toBe(GEMINI_VOICES.length)
  })

  it('loads old kiosk settings while migrating the voice selection', () => {
    const merge = useSettings.persist.getOptions().merge!
    const migrated = merge({ voiceName: 'Microsoft David', voiceRate: 1.3, micOn: false, volume: 0.4 }, useSettings.getState())
    expect(migrated.voiceName).toBe('Kore')
    expect(migrated.micOn).toBe(false)
    expect(migrated.volume).toBe(0.4)
    expect(merge({ voiceName: 'Aoede' }, useSettings.getState()).voiceName).toBe('Aoede')
  })
})
