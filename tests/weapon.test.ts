import { describe, expect, it } from 'vitest'
import { deriveLoadout, MAX_SHOTS } from '@/config/weapon'
import { CombatGame } from '@/modes/combat/game'
import { useWeapon } from '@/stores/weapon'

describe('weapon loadouts', () => {
  it('combines core, barrel and cell into repulsor stats', () => {
    const w = deriveLoadout({ core: 'fire', barrel: 'cannon', cell: 'reactor' })
    expect(w.name).toBe('FIRE CANNON MK-3')
    expect(w.damage).toBe(2)
    expect(w.shots).toBe(1)
    expect(w.radius).toBeCloseTo(0.07 * 1.4)
    expect(w.flightMult).toBeCloseTo(1.6 * 1.15 * 1.1)
  })

  it('scatter + dual fires the most bolts but never above the cap', () => {
    const w = deriveLoadout({ core: 'plasma', barrel: 'scatter', cell: 'dual' })
    expect(w.shots).toBe(4)
    expect(w.shots).toBeLessThanOrEqual(MAX_SHOTS)
    expect(w.spread).toBeGreaterThan(0)
  })

  it('a dual cell on a single-bolt barrel still fans its two bolts', () => {
    expect(deriveLoadout({ core: 'ion', barrel: 'beam', cell: 'dual' }).spread).toBeGreaterThan(0)
  })

  it('store: equip applies the build; reset returns to the standard repulsor', () => {
    const s = useWeapon.getState()
    s.setPart('core', 'ion')
    s.equip()
    expect(useWeapon.getState().active?.name).toBe('ION BEAM MK-1')
    useWeapon.getState().reset()
    expect(useWeapon.getState().active).toBeNull()
  })
})

describe('weapon damage in combat', () => {
  const A = 16 / 9
  const heavy = (g: CombatGame) => {
    g.targets = [
      {
        id: 1,
        kind: 'heavy',
        x: 0.5,
        y: 0.5,
        radius: 0.09,
        hp: 2,
        maxHp: 2,
        points: 350,
        baseX: 0.5,
        baseY: 0.5,
        phase: 0,
        speed: 0,
        pattern: 'drift',
        dir: 1,
        hitAge: 10,
        fireIn: Infinity,
      },
    ]
  }
  const start = () => {
    const g = new CombatGame(() => 0.5)
    g.session.start()
    g.update(3.01, { aspect: A, shield: { active: false, x: 0, y: 0, radius: 0.3 } })
    return g
  }

  it('standard shot needs two hits for a heavy; a fire shot (damage 2) needs one', () => {
    const g = start()
    heavy(g)
    g.handleImpact(0.5, 0.5, 'repulsor', 1, A)
    expect(g.targets).toHaveLength(1)
    heavy(g)
    g.handleImpact(0.5, 0.5, 'repulsor', 1, A, { damage: 2, radius: 0.035 })
    expect(g.targets).toHaveLength(0)
  })

  it('a bigger blast radius hits a target the standard shot would miss', () => {
    const g = start()
    heavy(g)
    g.handleImpact(0.5, 0.5 + 0.14, 'repulsor', 1, A)
    expect(g.targets[0]!.hp).toBe(2)
    g.handleImpact(0.5, 0.5 + 0.14, 'repulsor', 1, A, { damage: 1, radius: 0.07 })
    expect(g.targets[0]!.hp).toBe(1)
  })
})
