import { describe, expect, it } from 'vitest'
import { distAspect, ringSwept } from '@/modes/combat/collision'
import { CombatGame } from '@/modes/combat/game'
import { Scoring } from '@/modes/combat/scoring'
import { Session } from '@/modes/combat/session'
import type { Target } from '@/modes/combat/types'

const A = 16 / 9
const input = { aspect: A, shield: { active: false, x: 0.5, y: 0.5, radius: 0.3 } }
const seeded = () => {
  let s = 7
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32
}
const playing = () => {
  const g = new CombatGame(seeded())
  g.session.start()
  g.update(3.01, input)
  expect(g.session.phase).toBe('playing')
  return g
}
const target = (g: CombatGame, over: Partial<Target> = {}): Target => {
  const t: Target = {
    id: 999,
    kind: 'drone',
    x: 0.5,
    y: 0.5,
    radius: 0.05,
    hp: 1,
    maxHp: 1,
    points: 100,
    baseX: 0.5,
    baseY: 0.5,
    phase: 0,
    speed: 0,
    pattern: 'drift',
    dir: 1,
    hitAge: 10,
    fireIn: Infinity,
    ...over,
  }
  g.targets = [t]
  return t
}

describe('session lifecycle', () => {
  it('idle → countdown(3s) → playing(45s) → results(10s) → idle', () => {
    const s = new Session()
    const seen: string[] = []
    s.onPhase = (p) => seen.push(p)
    s.start()
    for (let i = 0; i < 3 + 45 + 10 + 2; i++) s.tick(1)
    expect(seen).toEqual(['countdown', 'playing', 'results', 'idle'])
  })

  it('abort returns to idle immediately', () => {
    const s = new Session()
    s.start()
    s.abort()
    expect(s.phase).toBe('idle')
  })
})

describe('scoring', () => {
  it('multiplier climbs every 3 hits and caps at 5×', () => {
    const sc = new Scoring()
    const gains = Array.from({ length: 15 }, () => sc.award(100))
    expect(gains.slice(0, 3)).toEqual([100, 100, 100])
    expect(gains[3]).toBe(200)
    expect(sc.multiplier).toBe(5)
    expect(sc.award(100)).toBe(500)
    expect(gains[2]).toBe(100)
  })
  it('combo breaks on demand and on timeout', () => {
    const sc = new Scoring()
    sc.award(100)
    sc.award(100)
    sc.breakCombo()
    expect(sc.multiplier).toBe(1)
    sc.award(100)
    sc.tick(3.5)
    expect(sc.combo).toBe(0)
  })
})

describe('collision', () => {
  it('uses aspect-corrected distance', () => {
    expect(distAspect(0, 0, 0.1, 0, A)).toBeCloseTo(0.1 * A)
  })
  it('a fast wave cannot skip a small target between frames', () => {
    expect(ringSwept(0.5, 0.5, 0.1, 0.6, 0.5 + 0.3 / A, 0.5, 0.01, A)).toBe(true)
    expect(ringSwept(0.5, 0.5, 0.1, 0.2, 0.5 + 0.3 / A, 0.5, 0.01, A)).toBe(false)
  })
})

describe('combat rules', () => {
  it('a repulsor hit destroys a target, scores it and raises combo', () => {
    const g = playing()
    target(g)
    g.handleImpact(0.5, 0.5, 'repulsor', 1, A)
    expect(g.targets).toHaveLength(0)
    expect(g.scoring.score).toBe(100)
    expect(g.scoring.combo).toBe(1)
  })

  it('a miss breaks the combo', () => {
    const g = playing()
    target(g)
    g.scoring.award(100)
    g.handleImpact(0.05, 0.9, 'repulsor', 1, A)
    expect(g.scoring.combo).toBe(0)
    expect(g.targets).toHaveLength(1)
  })

  it('heavy targets take several hits', () => {
    const g = playing()
    target(g, { kind: 'heavy', hp: 3, maxHp: 3, radius: 0.09 })
    g.handleImpact(0.5, 0.5, 'repulsor', 1, A)
    g.handleImpact(0.5, 0.5, 'repulsor', 1, A)
    expect(g.targets).toHaveLength(1)
    g.handleImpact(0.5, 0.5, 'repulsor', 1, A)
    expect(g.targets).toHaveLength(0)
  })

  it('energy ball clears several targets in its radius', () => {
    const g = playing()
    g.targets = [
      { ...target(g), id: 1, x: 0.5, y: 0.5 },
      { ...target(g), id: 2, x: 0.54, y: 0.52 },
    ]
    g.handleImpact(0.52, 0.51, 'ball', 1, A)
    expect(g.targets).toHaveLength(0)
  })

  it('shockwave sweeps all targets it crosses', () => {
    const g = playing()
    g.targets = [
      { ...target(g), id: 1, x: 0.3, y: 0.5, hp: 2 },
      { ...target(g), id: 2, x: 0.8, y: 0.3, hp: 2 },
    ]
    g.handleShockwave(0.5, 0.5, 0, 1.5, A)
    expect(g.targets).toHaveLength(0)
  })

  it('shield blocks a hazard; unshielded hazard lands and breaks the combo', () => {
    const g = playing()
    g.scoring.award(100)
    g.hazards = [{ id: 1, x: 0.5, y: 0.5, vx: 0, vy: 0, radius: 0.04, tx: 0.9, ty: 0.9, damage: 8 }]
    g.update(0.016, { aspect: A, shield: { active: true, x: 0.5, y: 0.5, radius: 0.3 } })
    expect(g.hazards).toHaveLength(0)
    expect(g.scoring.combo).toBe(2) // blocked = scored

    g.hazards = [{ id: 2, x: 0.5, y: 0.5, vx: 0, vy: 0, radius: 0.04, tx: 0.5, ty: 0.5, damage: 8 }]
    g.update(0.016, input)
    expect(g.hits).toBe(1)
    expect(g.health).toBe(92)
    expect(g.scoring.combo).toBe(0)
  })

  it('enemies fire only after the grace period, and holo targets never fire', () => {
    const g = playing()
    target(g, { kind: 'drone', fireIn: 0 })
    g.update(0.1, input)
    expect(g.hazards).toHaveLength(0)
    g.update(8, input)
    expect(g.hazards.length).toBeGreaterThan(0)
    expect(g.hazards[0]!.damage).toBe(8)

    const h = playing()
    target(h, { kind: 'holo', fireIn: Infinity })
    for (let i = 0; i < 20 * 60; i++) h.update(1 / 60, input)
    expect(h.hazards).toHaveLength(0)
  })

  it('killing an enemy restores a little health, capped at max', () => {
    const g = playing()
    g.health = 50
    target(g)
    g.handleImpact(0.5, 0.5, 'repulsor', 1, A)
    expect(g.health).toBe(53)
    g.health = 100
    target(g)
    g.handleImpact(0.5, 0.5, 'repulsor', 1, A)
    expect(g.health).toBe(100)
  })

  it('health reaching 0 ends the run at results', () => {
    const g = playing()
    g.health = 5
    g.hazards = [
      { id: 3, x: 0.5, y: 0.5, vx: 0, vy: 0, radius: 0.04, tx: 0.5, ty: 0.5, damage: 15 },
    ]
    g.update(0.016, input)
    expect(g.health).toBe(0)
    expect(g.session.phase).toBe('results')
  })

  it('practice mode never ends, never fires, and keeps spawning', () => {
    const g = new CombatGame(seeded())
    g.practice = true
    g.session.startPlaying()
    expect(g.session.phase).toBe('playing')
    let max = 0
    for (let i = 0; i < 120 * 60; i++) {
      g.update(1 / 60, input)
      max = Math.max(max, g.targets.length)
    }
    expect(g.session.phase).toBe('playing')
    expect(g.hazards).toHaveLength(0)
    expect(g.health).toBe(100)
    expect(max).toBeGreaterThan(0)
    g.reset()
    expect(g.practice).toBe(false)
  })

  it('ignores impacts outside the playing phase', () => {
    const g = new CombatGame(seeded())
    target(g)
    g.handleImpact(0.5, 0.5, 'repulsor', 1, A)
    expect(g.scoring.score).toBe(0)
  })

  it('difficulty ramps spawn caps over the run and stays reachable', () => {
    const g = playing()
    let max = 0
    for (let i = 0; i < 46 * 60; i++) {
      g.update(1 / 60, input)
      max = Math.max(max, g.targets.length)
      for (const t of g.targets) {
        expect(t.x).toBeGreaterThanOrEqual(0.08)
        expect(t.x).toBeLessThanOrEqual(0.92)
      }
    }
    expect(max).toBeGreaterThan(3)
    expect(g.session.phase).toBe('results')
  })
})
