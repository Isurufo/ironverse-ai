import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface Entry {
  /** Anonymous player number: no names, no personal data. */
  player: number
  score: number
  day: string
}

const dayKey = (d = new Date()) => d.toLocaleDateString('en-CA') // YYYY-MM-DD in local time
const KEEP_PER_DAY = 50

interface LeaderboardStore {
  entries: Entry[]
  add: (player: number, score: number) => { rank: number }
  today: () => Entry[]
  reset: () => void
}

export const useLeaderboard = create<LeaderboardStore>()(
  persist(
    (set, get) => ({
      entries: [],
      add: (player, score) => {
        const day = dayKey()
        const kept = get().entries.filter((e) => e.day === day)
        const next = [...kept, { player, score, day }]
          .sort((a, b) => b.score - a.score)
          .slice(0, KEEP_PER_DAY)
        set({ entries: next }) // older days are dropped here: the board is *daily*
        return { rank: next.findIndex((e) => e.player === player && e.score === score) + 1 }
      },
      today: () =>
        get()
          .entries.filter((e) => e.day === dayKey())
          .slice(0, 10),
      reset: () => set({ entries: [] }),
    }),
    { name: 'ironverse.leaderboard' },
  ),
)
