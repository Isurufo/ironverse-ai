import { create } from 'zustand'
import { PLAYER, ROUND_S } from '@/config/combat'

/** Low-frequency (≈10 Hz) projection of engine/game state for React HUD components. */
export interface HudState {
  score: number
  timeLeft: number
  phase: 'idle' | 'countdown' | 'playing' | 'results'
  combo: number
  multiplier: number
  shieldEnergy: number
  activePower: string
  charge: number
  hands: 0 | 1 | 2
  hint: string
  lastRank: number | null
  /** Round length of the run on screen, so the results show the matching leaderboard. */
  roundS: number
  player: number
  health: number
  /** Timestamp of the last hit on the player, drives the red flash. */
  hurtAt: number
}

export const useHud = create<HudState>(() => ({
  score: 0,
  timeLeft: 0,
  phase: 'idle',
  combo: 0,
  multiplier: 1,
  shieldEnergy: 1,
  activePower: '—',
  charge: 0,
  hands: 0,
  hint: '',
  lastRank: null,
  roundS: ROUND_S.default,
  player: 0,
  health: PLAYER.maxHealth,
  hurtAt: 0,
}))
