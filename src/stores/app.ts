import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ProductId } from '@/config/products'

export type Mode = 'menu' | 'free' | 'combat' | 'lab' | 'products' | 'settings'

interface AppStore {
  mode: Mode
  operatorOpen: boolean
  attract: boolean
  /** Suit-up intro is playing for a newly arrived visitor. */
  suitUp: boolean
  /** Operator chose simulated hands because there is no usable camera. */
  simFallback: boolean
  /** Anonymous running player number for the leaderboard. Persisted. */
  playerCounter: number
  /** Product the Products screen should open next (set by NOVA's "Show me"). */
  productFocus: ProductId | null
  setMode: (m: Mode) => void
  setOperatorOpen: (o: boolean) => void
  setAttract: (a: boolean) => void
  setSuitUp: (s: boolean) => void
  setSimFallback: (s: boolean) => void
  nextPlayer: () => number
  showProduct: (id: ProductId | null) => void
}

export const useApp = create<AppStore>()(
  persist(
    (set, get) => ({
      mode: 'menu',
      operatorOpen: false,
      attract: false,
      suitUp: false,
      simFallback: false,
      playerCounter: 0,
      productFocus: null,
      setMode: (mode) => set({ mode }),
      showProduct: (productFocus) =>
        set(productFocus ? { productFocus, mode: 'products' } : { productFocus }),
      setOperatorOpen: (operatorOpen) => set({ operatorOpen }),
      setAttract: (attract) => set({ attract }),
      setSuitUp: (suitUp) => set({ suitUp }),
      setSimFallback: (simFallback) => set({ simFallback }),
      nextPlayer: () => {
        const n = get().playerCounter + 1
        set({ playerCounter: n })
        return n
      },
    }),
    { name: 'ironverse.app', partialize: (s) => ({ playerCounter: s.playerCounter }) },
  ),
)
