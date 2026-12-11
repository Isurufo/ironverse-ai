import { afterEach, describe, expect, it } from 'vitest'
import { HandProcessor } from '@/core/tracking/handProcessor'
import { handsFromState, sim } from '@/core/tracking/simulatedHands'
import { makeSyntheticHand, toRawHand } from '@/core/tracking/synthetic'
import { useSettings } from '@/stores/settings'

const A = 16 / 9
const raw = (side: 'Left' | 'Right', x: number, extra = {}) =>
  toRawHand(makeSyntheticHand({ side, at: { x, y: 0.5 }, ...extra }), side)

describe('HandProcessor', () => {
  it("assigns the player's real side despite MediaPipe's mirrored labels", () => {
    const p = new HandProcessor()
    const f = p.process([raw('Right', 0.7)], 0, A)
    expect(f.right).not.toBeNull()
    expect(f.left).toBeNull()
    expect(f.right!.palmCenter.x).toBeCloseTo(0.7, 2)
  })

  it('tracks both hands and reports palm distance', () => {
    const f = new HandProcessor().process([raw('Left', 0.3), raw('Right', 0.7)], 0, A)
    expect(f.left && f.right).toBeTruthy()
    expect(f.handsDistance).toBeCloseTo(0.4 * A, 2)
  })

  it('falls back to screen position when the detector labels both hands the same', () => {
    const a = raw('Right', 0.3)
    const b = raw('Right', 0.7)
    const f = new HandProcessor().process([a, b], 0, A)
    expect(f.left!.palmCenter.x).toBeCloseTo(0.3, 2)
    expect(f.right!.palmCenter.x).toBeCloseTo(0.7, 2)
  })

  it('bridges short dropouts, then drops the hand after the grace period', () => {
    const p = new HandProcessor()
    p.process([raw('Right', 0.5)], 0, A)
    expect(p.process([], 100, A).right).not.toBeNull()
    expect(p.process([], 400, A).right).toBeNull()
  })

  it('ignores low-confidence detections', () => {
    const low = { ...raw('Right', 0.5), score: 0.2 }
    expect(new HandProcessor().process([low], 0, A).right).toBeNull()
  })

  it('smooths jitter on a still hand', () => {
    const p = new HandProcessor()
    let last = 0
    for (let i = 0; i < 60; i++) {
      const jitter = (i % 2 ? 1 : -1) * 0.01
      last = p.process([raw('Right', 0.5 + jitter)], i * 33, A).right!.palmCenter.x
    }
    expect(Math.abs(last - 0.5)).toBeLessThan(0.005)
  })

  it('velocity is frame-rate independent (same speed at 30 and 60 fps)', () => {
    const run = (dtMs: number) => {
      const p = new HandProcessor()
      let v = 0
      for (let t = 0; t <= 1000; t += dtMs)
        v = p.process([raw('Right', 0.2 + 0.0004 * t)], t, A).right!.velocity.x
      return v
    }
    expect(run(33)).toBeCloseTo(run(16), 1)
    expect(run(33)).toBeGreaterThan(0.3)
  })

  it('resets trackedSince after a real loss', () => {
    const p = new HandProcessor()
    p.process([raw('Right', 0.5)], 0, A)
    p.process([], 1000, A)
    expect(p.process([raw('Right', 0.5)], 1100, A).right!.trackedSince).toBe(1100)
  })
})

describe('camera that already mirrors its picture (some laptops)', () => {
  const rawM = (side: 'Left' | 'Right', x: number) =>
    toRawHand(makeSyntheticHand({ side, at: { x, y: 0.5 } }), side, 0.95, true)
  afterEach(() => useSettings.setState({ cameraMirrored: false }))

  it("keeps the player's real side and screen position", () => {
    const f = new HandProcessor().process([rawM('Right', 0.7), rawM('Left', 0.3)], 0, A, true)
    expect(f.right!.palmCenter.x).toBeCloseTo(0.7, 2)
    expect(f.left!.palmCenter.x).toBeCloseTo(0.3, 2)
  })

  it('without the setting, the same camera gives swapped, reversed hands (the bug being fixed)', () => {
    const f = new HandProcessor().process([rawM('Right', 0.7)], 0, A, false)
    expect(f.right).toBeNull()
    expect(f.left!.palmCenter.x).toBeCloseTo(0.3, 2)
  })

  it('falls back to screen position when the detector labels both hands the same', () => {
    const f = new HandProcessor().process([rawM('Right', 0.3), rawM('Right', 0.7)], 0, A, true)
    expect(f.left!.palmCenter.x).toBeCloseTo(0.3, 2)
    expect(f.right!.palmCenter.x).toBeCloseTo(0.7, 2)
  })

  it('simulated hands (debug panel, attract screen) land on the right side for either setting', () => {
    for (const mirrored of [false, true]) {
      useSettings.setState({ cameraMirrored: mirrored })
      const hands = handsFromState({ ...sim, left: 'off', right: 'open', x: 0.7, separation: 0 }, A)
      const f = new HandProcessor().process(hands, 0, A, mirrored)
      expect(f.left).toBeNull()
      expect(f.right!.palmCenter.x).toBeCloseTo(0.7, 2)
    }
  })
})

describe('spectator filtering', () => {
  it('ignores tiny far-away hands but keeps the near player', () => {
    const near = raw('Right', 0.6, { size: 0.18 })
    const far = raw('Left', 0.2, { size: 0.03 })
    const f = new HandProcessor().process([near, far], 0, A)
    expect(f.right).not.toBeNull()
    expect(f.left).toBeNull()
  })
})
