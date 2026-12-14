// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { ROUND_S, roundSeconds } from '@/config/combat'
import { CombatGame } from '@/modes/combat/game'
import { Session } from '@/modes/combat/session'
import { boardFor, useLeaderboard, withEntry, type Entry } from '@/stores/leaderboard'
import { useSettings } from '@/stores/settings'

const DAY = '2026-12-14'
const entry = (player: number, score: number, durationS: number, day = DAY): Entry => ({
  player,
  score,
  durationS,
  day,
})
const input = { aspect: 16 / 9, shield: { active: false, x: 0.5, y: 0.5, radius: 0.3 } }

describe('round length setting', () => {
  it('only allowed lengths pass; anything else is the default', () => {
    for (const c of ROUND_S.choices) expect(roundSeconds(c)).toBe(c)
    for (const bad of [50, 0, -30, '60', null, undefined, NaN]) {
      expect(roundSeconds(bad)).toBe(ROUND_S.default)
    }
  })

  it('a stored bad value is repaired when settings load', () => {
    const merge = useSettings.persist.getOptions().merge!
    expect(merge({ roundS: 90 }, useSettings.getState()).roundS).toBe(90)
    expect(merge({ roundS: 12345 }, useSettings.getState()).roundS).toBe(ROUND_S.default)
    expect(merge({}, useSettings.getState()).roundS).toBe(ROUND_S.default)
  })
})

describe('a run uses the length it was started with', () => {
  it('the playing phase lasts that long, and the next run goes back to the default', () => {
    const s = new Session()
    s.start(30)
    s.tick(3) // countdown ends
    expect(s.phase).toBe('playing')
    expect(s.remaining).toBe(30)
    s.tick(30)
    expect(s.phase).toBe('results')
    s.start()
    s.tick(3)
    expect(s.remaining).toBe(ROUND_S.default)
  })

  it('difficulty ramps over the chosen length (before enemies start shooting)', () => {
    const g = new CombatGame(() => 0.5)
    g.session.start(30)
    g.update(3.01, input) // countdown ends; the round clock starts
    for (let i = 0; i < 3; i++) g.update(1, input)
    expect(g.difficulty).toBeCloseTo(6.01 / 30, 2) // a 45 s round would give 0.13
  })
})

describe('leaderboard per round length', () => {
  it('each length has its own board, best first', () => {
    const list = [entry(1, 100, 30), entry(2, 500, 45), entry(3, 300, 30), entry(4, 200, 45)]
    expect(boardFor(list, 30, DAY).map((e) => e.player)).toEqual([3, 1])
    expect(boardFor(list, 45, DAY).map((e) => e.player)).toEqual([2, 4])
    expect(boardFor(list, 60, DAY)).toEqual([])
  })

  it('the rank counts only runs of the same length', () => {
    let list: Entry[] = [entry(1, 500, 45), entry(2, 300, 45)]
    const added = withEntry(list, { player: 3, score: 50, durationS: 30 }, DAY)
    expect(added.rank).toBe(1) // first on the 30 s board, though 3rd by raw score
    list = added.entries
    expect(withEntry(list, { player: 4, score: 400, durationS: 45 }, DAY).rank).toBe(2)
  })

  it('older days are dropped, other lengths from today stay', () => {
    const list = [entry(1, 900, 45, '2026-12-13'), entry(2, 100, 60)]
    const next = withEntry(list, { player: 3, score: 10, durationS: 30 }, DAY).entries
    expect(next.map((e) => e.player).sort()).toEqual([2, 3])
  })

  it('each length keeps its own best 50', () => {
    let list: Entry[] = [entry(999, 1, 45)]
    for (let i = 0; i < 55; i++) {
      list = withEntry(list, { player: i, score: i * 10, durationS: 30 }, DAY).entries
    }
    expect(boardFor(list, 30, DAY)).toHaveLength(50)
    expect(boardFor(list, 30, DAY)[0]?.score).toBe(540)
    expect(boardFor(list, 45, DAY)).toHaveLength(1)
  })

  it('entries saved before round lengths existed count as the default length', () => {
    const migrate = useLeaderboard.persist.getOptions().migrate!
    const old = { entries: [{ player: 1, score: 10, day: DAY }] }
    expect(migrate(old, 0)).toEqual({ entries: [entry(1, 10, ROUND_S.default)] })
  })
})
