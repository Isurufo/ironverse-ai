import { describe, expect, it } from 'vitest'
import { coverRect, displayToWorld, worldToDisplay } from '@/core/tracking/coords'
import {
  angleAt,
  fingerExtensions,
  handSize,
  palmOrientation,
  pinchDistance,
} from '@/core/tracking/geometry'
import { makeSyntheticHand } from '@/core/tracking/synthetic'

const A = 16 / 9

describe('geometry', () => {
  it('angleAt is aspect-corrected', () => {
    // Equal on-screen-pixel legs of a right angle must be 90° only after aspect correction.
    expect(
      angleAt({ x: 0.1, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0.1 * A, z: 0 }, A),
    ).toBeCloseTo(90, 3)
  })

  it('hand size follows requested size', () => {
    expect(handSize(makeSyntheticHand({ size: 0.2 }), A)).toBeCloseTo(0.2, 2)
  })

  it('open hand → all fingers extended', () => {
    const ext = fingerExtensions(makeSyntheticHand(), A)
    ext.forEach((e) => expect(e).toBeGreaterThan(0.85))
  })

  it('fist → all four fingers curled', () => {
    const ext = fingerExtensions(makeSyntheticHand({ curl: 1 }), A)
    ext.slice(1).forEach((e) => expect(e).toBeLessThan(0.15))
    expect(ext[0]).toBeLessThan(0.5)
  })

  it('single finger curl affects only that finger', () => {
    const ext = fingerExtensions(makeSyntheticHand({ curl: [0, 1, 0, 0, 0] }), A)
    expect(ext[1]).toBeLessThan(0.15)
    expect(ext[2]).toBeGreaterThan(0.85)
  })

  it('palm facing camera is positive for both hands, negative for back of hand', () => {
    for (const side of ['Left', 'Right'] as const) {
      const front = palmOrientation(makeSyntheticHand({ side }), side, A).facing
      const back = palmOrientation(makeSyntheticHand({ side, yaw: 180 }), side, A).facing
      const sideways = palmOrientation(makeSyntheticHand({ side, yaw: 90 }), side, A).facing
      expect(front).toBeGreaterThan(0.9)
      expect(back).toBeLessThan(-0.9)
      expect(Math.abs(sideways)).toBeLessThan(0.15)
    }
  })

  it('pinch distance shrinks when thumb meets index', () => {
    const open = pinchDistance(makeSyntheticHand(), A)
    const pinched = pinchDistance(makeSyntheticHand({ pinch: 1 }), A)
    expect(open).toBeGreaterThan(0.8)
    expect(pinched).toBeLessThan(0.1)
  })

  it('finger extension is independent of hand size and roll', () => {
    const small = fingerExtensions(makeSyntheticHand({ size: 0.08, roll: 40 }), A)
    small.forEach((e) => expect(e).toBeGreaterThan(0.85))
  })
})

describe('coords', () => {
  it('display ↔ world round trip, center is origin', () => {
    expect(displayToWorld(0.5, 0.5, A)).toEqual([0, 0])
    const [wx, wy] = displayToWorld(0.8, 0.2, A)
    const [nx, ny] = worldToDisplay(wx, wy, A)
    expect(nx).toBeCloseTo(0.8)
    expect(ny).toBeCloseTo(0.2)
  })

  it('coverRect fills viewport and keeps aspect', () => {
    const r = coverRect(1000, 1000, A)
    expect(r.width / r.height).toBeCloseTo(A)
    expect(r.height).toBeCloseTo(1000)
    expect(r.left).toBeLessThan(0)
    const exact = coverRect(1920, 1080, A)
    expect(exact).toMatchObject({ width: 1920, height: 1080, left: 0, top: 0 })
  })
})
