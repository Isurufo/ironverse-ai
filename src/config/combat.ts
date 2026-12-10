/** Player health and enemy fire for Combat. Tune difficulty here only. */
export const PLAYER = { maxHealth: 100, regenOnKill: 3 } as const

/** HUD warnings: armour at or below this % turns ember and pulses; time at or below this many seconds turns gold. */
export const HUD_WARN = { armourPct: 30, timeS: 10 } as const

export const ENEMY_FIRE = {
  /** Seconds into the round before enemies start shooting. */
  startS: 8,
  /** Orb flight speed in display units/s; rises with difficulty. */
  speed: 0.22,
  speedGain: 0.15,
  /** Orbs on screen at once. */
  maxOrbs: 5,
  /** Seconds the enemy flashes before it fires. */
  warnS: 0.6,
  /** Fire interval range (s) per kind; shrinks by up to `fasterBy` at full difficulty. Holo targets never fire. */
  fasterBy: 0.4,
  drone: { damage: 8, everyS: [4.5, 7] },
  heavy: { damage: 15, everyS: [6, 9] },
} as const
