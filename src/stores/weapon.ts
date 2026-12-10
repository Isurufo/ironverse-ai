import { create } from 'zustand'
import { deriveLoadout, type Build, type Loadout } from '@/config/weapon'

interface WeaponState {
  /** Parts currently shown in the Weapon Lab. */
  build: Build
  /** Weapon Lab screen open (the hologram only renders then). */
  open: boolean
  setOpen: (open: boolean) => void
  /** Bumped by RESET VIEW; the hologram re-centres when it changes. */
  viewResets: number
  resetView: () => void
  /** Equipped weapon; null = the standard repulsor. */
  active: Loadout | null
  setPart: <K extends keyof Build>(slot: K, id: Build[K]) => void
  equip: () => void
  reset: () => void
}

const DEFAULT_BUILD: Build = { core: 'plasma', barrel: 'beam', cell: 'compact' }

export const useWeapon = create<WeaponState>((set, get) => ({
  build: DEFAULT_BUILD,
  active: null,
  open: false,
  viewResets: 0,
  resetView: () => set((s) => ({ viewResets: s.viewResets + 1 })),
  setOpen: (open) => set({ open }),
  setPart: (slot, id) => set((s) => ({ build: { ...s.build, [slot]: id } })),
  equip: () => set({ active: deriveLoadout(get().build) }),
  reset: () => set({ build: DEFAULT_BUILD, active: null, open: false }),
}))
