import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { ROUND_S } from '@/config/combat'

export interface Entry {
  /** Anonymous player number: no names, no personal data. */
  player: number
  score: number
  day: string
  /** Round length in seconds. Scores only compare within one length, so each length has its own board. */
  durationS: number
}

const dayKey = (d = new Date()) => d.toLocaleDateString('en-CA') // YYYY-MM-DD in local time
const KEEP_PER_BOARD = 50

/** Today's entries for one round length, best first. */
export const boardFor = (entries: readonly Entry[], durationS: number, day = dayKey()): Entry[] =>
  entries
    .filter((e) => e.day === day && e.durationS === durationS)
    .sort((a, b) => b.score - a.score)

/**
 * Adds a finished run. Older days are dropped (the board is *daily*); other round lengths today are
 * kept as they are, and each length keeps its own best `KEEP_PER_BOARD`. `rank` is within the new
 * entry's own length.
 */
export function withEntry(
  entries: readonly Entry[],
  entry: Omit<Entry, 'day'>,
  day = dayKey(),
): { entries: Entry[]; rank: number } {
  const today = entries.filter((e) => e.day === day)
  const board = boardFor([...today, { ...entry, day }], entry.durationS, day).slice(
    0,
    KEEP_PER_BOARD,
  )
  const others = today.filter((e) => e.durationS !== entry.durationS)
  return {
    entries: [...others, ...board],
    rank: board.findIndex((e) => e.player === entry.player && e.score === entry.score) + 1,
  }
}

interface LeaderboardStore {
  entries: Entry[]
  add: (player: number, score: number, durationS: number) => { rank: number }
  reset: () => void
}

export const useLeaderboard = create<LeaderboardStore>()(
  persist(
    (set, get) => ({
      entries: [],
      add: (player, score, durationS) => {
        const next = withEntry(get().entries, { player, score, durationS })
        set({ entries: next.entries })
        return { rank: next.rank }
      },
      reset: () => set({ entries: [] }),
    }),
    {
      name: 'ironverse.leaderboard',
      version: 1,
      partialize: (s) => ({ entries: s.entries }), // only the entries are saved, not the functions
      // Version 0 had no round length: every run was the default length.
      migrate: (saved) => {
        const old = saved as { entries?: Array<Omit<Entry, 'durationS'> & { durationS?: number }> }
        return {
          entries: (old.entries ?? []).map((e) => ({
            ...e,
            durationS: e.durationS ?? ROUND_S.default,
          })),
        }
      },
    },
  ),
)
