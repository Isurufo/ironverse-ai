/** Standard prebuilt Gemini voices supported by Live. */
export const GEMINI_VOICES = [
  'Zephyr', 'Puck', 'Charon', 'Kore', 'Fenrir', 'Leda', 'Orus', 'Aoede', 'Callirrhoe',
  'Autonoe', 'Enceladus', 'Iapetus', 'Umbriel', 'Algieba', 'Despina', 'Erinome',
  'Algenib', 'Rasalgethi', 'Laomedeia', 'Achernar', 'Alnilam', 'Schedar', 'Gacrux',
  'Pulcherrima', 'Achird', 'Zubenelgenubi', 'Vindemiatrix', 'Sadachbia', 'Sadaltager', 'Sulafat',
] as const

export type GeminiVoice = (typeof GEMINI_VOICES)[number]

/** Also migrates saved PC voice names from older kiosk settings. */
export function geminiVoice(name: unknown): GeminiVoice {
  return GEMINI_VOICES.find((voice) => voice === name) ?? 'Kore'
}

/** Gemini Live carries typed questions, microphone input and spoken answers. */
export const LIVE = {
  apiVersion: 'v1beta',
  inRate: 16_000,
  outRate: 24_000,
  chunkMs: 100,
  echoTailMs: 250,
  cushionS: 0.08,
  speechRms: 0.02,
  silenceCloseS: 15,
  maxSessionS: 180,
  tokenTimeoutMs: 5000,
  connectTimeoutMs: 20_000,
  replyTimeoutMs: 30_000,
  problemShownMs: 6000,
  maxTextChars: 300,
  historyTurns: 8,
  historyChars: 1200,
} as const
