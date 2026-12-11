import { describe, expect, it } from 'vitest'
import { audioMessage, pcmToFloat, readMessage, rms, setupMessage, textMessage } from '@/core/assistant/live'
import { useAssistant } from '@/stores/assistant'

/** Little-endian 16-bit PCM -> base64, the way Gemini Live sends NOVA's voice. */
const pcm64 = (samples: number[]) =>
  btoa(String.fromCharCode(...new Uint8Array(new Int16Array(samples).buffer)))

describe('live voice messages', () => {
  it('reads the fields NOVA uses and ignores the rest', () => {
    const ev = readMessage({
      serverContent: {
        modelTurn: { parts: [{ inlineData: { data: 'AAA=' } }, {}] },
        inputTranscription: { text: 'what products' },
        outputTranscription: { text: 'We offer ' },
        turnComplete: true,
      },
    })
    expect(ev).toEqual({
      ready: false,
      user: 'what products',
      nova: 'We offer ',
      audio: ['AAA='],
      interrupted: false,
      turnEnd: true,
    })
    expect(readMessage({ setupComplete: {} }).ready).toBe(true)
    expect(readMessage({}).audio).toEqual([])
  })

  it('builds the setup and audio messages the API expects', () => {
    const s = setupMessage({ token: 't', model: 'gemini-4-live', instruction: 'be NOVA' }, 'Kore').setup
    expect(s.model).toBe('models/gemini-4-live')
    expect(s.generationConfig.responseModalities).toEqual(['AUDIO'])
    expect(s.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName).toBe('Kore')
    expect(s.systemInstruction.parts[0]?.text).toBe('be NOVA')
    expect(audioMessage('QUJD').realtimeInput.audio.mimeType).toBe('audio/pcm;rate=16000')
  })

  it('sends typed text as a complete user turn on the audio conversation', () => {
    expect(textMessage('Tell me about RepDesk')).toEqual({
      clientContent: {
        turns: [{ role: 'user', parts: [{ text: 'Tell me about RepDesk' }] }],
        turnComplete: true,
      },
    })
  })

  it('decodes 16-bit PCM including negative samples', () => {
    const f = pcmToFloat(pcm64([0, 16384, -16384, -32768, 32767]))
    expect([...f]).toEqual([0, 0.5, -0.5, -1, 32767 / 32768])
  })

  it('measures loudness', () => {
    expect(rms(new Int16Array(0))).toBe(0)
    expect(rms(new Int16Array(100))).toBe(0)
    expect(rms(new Int16Array(100).fill(16384))).toBeCloseTo(0.5)
  })
})

describe('live voice transcript in the chat', () => {
  const texts = () => useAssistant.getState().msgs.map((m) => `${m.role}:${m.text}`)

  it('grows one message per side and keeps the visitor above NOVA, even if the transcript lags', () => {
    const { voiceText, voiceTurnEnd, reset } = useAssistant.getState()
    reset()
    voiceText('user', 'what')
    voiceText('user', 'what products')
    voiceText('nova', 'We have four')
    voiceText('user', 'what products do you have?') // arrives after NOVA started answering
    expect(texts().slice(1)).toEqual(['user:what products do you have?', 'nova:We have four'])
    expect(useAssistant.getState().msgs.every((m, i) => i === 0 || m.voiced)).toBe(true)

    voiceTurnEnd() // next turn starts new messages
    voiceText('user', 'and plonio?')
    expect(texts().slice(-1)).toEqual(['user:and plonio?'])
    expect(texts()).toHaveLength(4)
    reset()
  })

  it('flags a refusal as off topic', () => {
    const { voiceText, reset } = useAssistant.getState()
    reset()
    voiceText('nova', 'I only know about FocalID and its products. Ask me about one of them!')
    expect(useAssistant.getState().msgs.at(-1)?.offTopic).toBe(true)
    reset()
  })
})
