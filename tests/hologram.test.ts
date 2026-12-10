import { describe, expect, it } from 'vitest'
import { HologramField, type HoloHand } from '@/powers/hologram/hologramField'

const A = 16 / 9
const hand = (x: number, y: number, pinching = true, roll = 0): HoloHand => ({
  pinching,
  point: { x, y },
  roll,
})
const none = { Left: null, Right: null }
const cube = (f: HologramField) => f.objects[0]!

describe('hologram field', () => {
  it('pinching on an object grabs and moves it; the grab offset does not make it jump', () => {
    const f = new HologramField()
    const o = cube(f)
    f.update({ Left: null, Right: hand(o.x + 0.02, o.y) }, false, 0, A)
    expect(o.x).toBeCloseTo(0.25, 3)
    f.update({ Left: null, Right: hand(0.6, 0.6) }, false, 50, A)
    expect(o.x).toBeCloseTo(0.58, 3)
    expect(o.y).toBeCloseTo(0.6, 3)
  })

  it('pinching on empty space grabs nothing', () => {
    const f = new HologramField()
    f.update({ Left: null, Right: hand(0.5, 0.9) }, false, 0, A)
    f.update({ Left: null, Right: hand(0.2, 0.2) }, false, 50, A)
    expect(f.objects.map((o) => o.x)).toEqual([0.25, 0.5, 0.75])
  })

  it('must start the pinch on the object (sliding a held pinch over one does not grab)', () => {
    const f = new HologramField()
    f.update({ Left: null, Right: hand(0.1, 0.9) }, false, 0, A)
    f.update({ Left: null, Right: hand(0.25, 0.35) }, false, 50, A)
    expect(cube(f).x).toBe(0.25)
    expect(f.holders(cube(f))).toEqual([])
  })

  it('twisting the hand rotates the object', () => {
    const f = new HologramField()
    f.update({ Left: null, Right: hand(0.25, 0.35, true, 0) }, false, 0, A)
    f.update({ Left: null, Right: hand(0.25, 0.35, true, 0.5) }, false, 50, A)
    expect(cube(f).rot).toBeCloseTo(0.5, 3)
  })

  it('releases after the grace period, tolerating a one-frame pinch flicker', () => {
    const f = new HologramField()
    const o = cube(f)
    f.update({ Left: null, Right: hand(o.x, o.y) }, false, 0, A)
    f.update({ Left: null, Right: hand(0.4, 0.4, false) }, false, 50, A) // flicker
    f.update({ Left: null, Right: hand(0.45, 0.45) }, false, 100, A)
    expect(o.x).toBeCloseTo(0.45, 3)
    f.update({ Left: null, Right: hand(0.7, 0.7, false) }, false, 200, A)
    f.update({ Left: null, Right: hand(0.9, 0.9, false) }, false, 400, A)
    f.update({ Left: null, Right: hand(0.1, 0.1, false) }, false, 450, A)
    expect(o.x).toBeCloseTo(0.45, 3)
  })

  it('losing tracking or a higher-priority power drops the object immediately', () => {
    const f = new HologramField()
    const o = cube(f)
    f.update({ Left: null, Right: hand(o.x, o.y) }, false, 0, A)
    f.update(none, false, 30, A)
    expect(f.holders(o)).toEqual([])
    f.update({ Left: null, Right: hand(o.x, o.y) }, false, 60, A)
    f.update({ Left: null, Right: hand(0.5, 0.5) }, false, 90, A)
    f.update({ Left: null, Right: hand(0.9, 0.9) }, true, 120, A)
    expect(f.holders(o)).toEqual([])
  })

  it('two hands: spreading resizes, clamped; object centers between the hands', () => {
    const f = new HologramField()
    const o = cube(f)
    const gap = (g: number) => ({
      Left: hand(o.x - g / 2 / A, o.y),
      Right: hand(o.x + g / 2 / A, o.y),
    })
    f.update({ Left: gap(0.1).Left, Right: null }, false, 0, A)
    f.update(gap(0.1), false, 30, A)
    f.update(gap(0.1), false, 60, A)
    f.update(gap(0.2), false, 90, A)
    expect(o.scale).toBeCloseTo(2, 1)
    f.update(gap(0.9), false, 120, A)
    expect(o.scale).toBe(3)
    f.update(gap(0.01), false, 150, A)
    expect(o.scale).toBe(0.5)
    expect(o.x).toBeCloseTo(0.25, 2)
  })

  it('two hands: orbiting the hands rotates the object', () => {
    const f = new HologramField()
    const o = cube(f)
    const at = (ang: number) => ({
      Left: hand(o.x - (Math.cos(ang) * 0.1) / A, o.y - Math.sin(ang) * 0.1),
      Right: hand(o.x + (Math.cos(ang) * 0.1) / A, o.y + Math.sin(ang) * 0.1),
    })
    f.update({ Left: at(0).Left, Right: null }, false, 0, A)
    f.update(at(0), false, 30, A)
    f.update(at(0), false, 60, A)
    f.update(at(0.6), false, 90, A)
    expect(o.rot).toBeCloseTo(0.6, 2)
  })
})
