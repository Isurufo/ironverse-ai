/** NOVA's spoken voice (browser speechSynthesis, works offline). Tune here only. */
export const VOICE = {
  /** Only voices whose language starts with this are offered or auto-picked. */
  lang: 'en',
  /** Speaking speed: default, and the range of the F2 slider. */
  rate: { default: 1.1, min: 0.8, max: 1.4 },
  pitch: 1,
  volume: 1,
  /**
   * Auto-pick order, best first. "Natural" voices are neural but need internet; the rest are
   * offline Windows voices. The operator can override the pick in the F2 panel.
   */
  prefer: [
    /natural/i,
    /aria|jenny|sonia|libby|ryan/i,
    /google uk english female/i,
    /zira|hazel|susan/i,
  ],
  /** Safety net: if the engine never reports the end of speech, give up after this long. */
  maxMsPerChar: 120,
  graceMs: 4000,
} as const

/**
 * NOVA's live voice chat (Gemini Live: the visitor's speech goes in, NOVA's voice comes back over
 * one WebSocket; needs internet and GEMINI_API_KEY on the server). The MIC speech-to-text below
 * is the fallback when live voice is off or cannot start. Tune here only.
 */
export const LIVE = {
  /** Which Live endpoint to open. The one-time token from /api/live-token works with both. */
  apiVersion: 'v1beta',
  /** Fixed by the API: microphone audio in, NOVA's voice out (samples per second). */
  inRate: 16_000,
  outRate: 24_000,
  /** The microphone is sent in pieces of this length. */
  chunkMs: 100,
  /** Microphone audio kept while the connection opens, so the first words are not lost. */
  preRollS: 3,
  /** The mic is ignored while NOVA talks and this long after, so she does not hear herself. */
  echoTailMs: 250,
  /** A short wait before the first piece of a reply plays, so playback does not stutter. */
  cushionS: 0.08,
  /** A piece of microphone louder than this (RMS, 0..1) counts as someone speaking. */
  speechRms: 0.02,
  /** Close the session after this long with nobody speaking and NOVA quiet. */
  silenceCloseS: 15,
  /** Hard stop for one session, however busy. */
  maxSessionS: 180,
  /** Give up on fetching the one-time token after this long. */
  tokenTimeoutMs: 5000,
  /**
   * Give up if the session is not ready after this long, counted from the tap. It includes the
   * browser's first-time mic prompt (a person may take a while to answer) and a slow expo wifi.
   */
  connectTimeoutMs: 20_000,
} as const

/** NOVA's ears (fallback): tap-to-talk speech to text (ElevenLabs Scribe, needs internet). Tune here only. */
export const MIC = {
  model: 'scribe_v2_realtime',
  /** English only: NOVA's knowledge, answers and voice are English. */
  language: 'en',
  /** Seconds of silence that end the question and send it. Lower = snappier, but cuts off pauses. */
  silenceS: 1.2,
  /** Hard stop once audio is flowing: an open mic never lingers. Silence, a tap, closing the chat or leaving also stop it. */
  maxListenS: 12,
  /** Give up on fetching the one-time token after this long. */
  tokenTimeoutMs: 5000,
  /** Give up if the mic and the connection are not both ready after this long (slow or blocked network). */
  connectTimeoutMs: 10_000,
} as const

/** How NOVA says brand words and symbols. Add a line here when a word is read wrongly. */
export const SAY: readonly (readonly [RegExp, string])[] = [
  [/FocalID/gi, 'Focal I D'],
  [/\bHRM\b/g, 'H R M'],
  [/RepDesk/gi, 'Rep Desk'],
  [/NorthBeam/gi, 'North Beam'],
  [/\bPvt\b\.?/gi, 'Private'],
  [/\bLtd\b\.?/gi, 'Limited'],
]
