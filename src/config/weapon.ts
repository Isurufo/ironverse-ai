/** Weapon Lab parts. A weapon = one cell (rear) + one core (middle) + one barrel (front). */
export type CoreId = 'plasma' | 'ion' | 'fire'
export type BarrelId = 'beam' | 'scatter' | 'cannon'
export type CellId = 'compact' | 'dual' | 'reactor'

export const CORES: Record<
  CoreId,
  { name: string; blurb: string; color: number; damage: number; flightMult: number }
> = {
  plasma: { name: 'PLASMA', blurb: 'Balanced bolts', color: 0x38e8ff, damage: 1, flightMult: 1 },
  ion: { name: 'ION', blurb: 'Very fast bolts', color: 0x9db4ff, damage: 1, flightMult: 0.7 },
  fire: {
    name: 'FIRE',
    blurb: 'Double damage, slower',
    color: 0xff7a1a,
    damage: 2,
    flightMult: 1.15,
  },
}

/** radius: impact area in stage heights (default repulsor 0.035); flight: bolt travel time multiplier. */
export const BARRELS: Record<
  BarrelId,
  { name: string; blurb: string; shots: number; spread: number; radius: number; flight: number }
> = {
  beam: {
    name: 'BEAM',
    blurb: 'Precise and quick',
    shots: 1,
    spread: 0,
    radius: 0.03,
    flight: 0.8,
  },
  scatter: {
    name: 'SCATTER',
    blurb: 'Three bolts in a fan',
    shots: 3,
    spread: 0.07,
    radius: 0.04,
    flight: 1,
  },
  cannon: {
    name: 'CANNON',
    blurb: 'Big blast, slow',
    shots: 1,
    spread: 0,
    radius: 0.07,
    flight: 1.6,
  },
}

export const CELLS: Record<
  CellId,
  { name: string; blurb: string; extraShots: number; radiusMult: number; flightMult: number }
> = {
  compact: {
    name: 'COMPACT',
    blurb: 'Faster bolts',
    extraShots: 0,
    radiusMult: 1,
    flightMult: 0.85,
  },
  dual: { name: 'DUAL', blurb: 'One extra bolt', extraShots: 1, radiusMult: 1, flightMult: 1 },
  reactor: {
    name: 'REACTOR',
    blurb: 'Bigger blasts',
    extraShots: 0,
    radiusMult: 1.4,
    flightMult: 1.1,
  },
}

export const MAX_SHOTS = 4

export interface Build {
  core: CoreId
  barrel: BarrelId
  cell: CellId
}

/** What the repulsor does once a build is equipped. */
export interface Loadout {
  name: string
  color: number
  damage: number
  shots: number
  spread: number
  radius: number
  flightMult: number
}

const MK: Record<CellId, number> = { compact: 1, dual: 2, reactor: 3 }

export function deriveLoadout(b: Build): Loadout {
  const core = CORES[b.core]
  const barrel = BARRELS[b.barrel]
  const cell = CELLS[b.cell]
  return {
    name: `${core.name} ${barrel.name} MK-${MK[b.cell]}`,
    color: core.color,
    damage: core.damage,
    shots: Math.min(MAX_SHOTS, barrel.shots + cell.extraShots),
    spread: barrel.spread || (cell.extraShots ? 0.04 : 0),
    radius: barrel.radius * cell.radiusMult,
    flightMult: barrel.flight * core.flightMult * cell.flightMult,
  }
}
