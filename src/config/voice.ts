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
  prefer: [/natural/i, /aria|jenny|sonia|libby|ryan/i, /google uk english female/i, /zira|hazel|susan/i],
  /** Safety net: if the engine never reports the end of speech, give up after this long. */
  maxMsPerChar: 120,
  graceMs: 4000,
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
