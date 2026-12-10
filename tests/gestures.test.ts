import { describe, expect, it } from 'vitest'
import { A, fist, open, Rig } from './helpers'

describe('repulsor lifecycle', () => {
  it('open palm → READY', () => {
    const r = new Rig()
    r.hold(null, open(0.6), 400)
    expect(r.engine.snapshot.repulsor.Right.phase).toBe('READY')
    expect(r.engine.snapshot.poses.Right).toBe('OPEN_PALM')
  })

  it('open → fist → open fires exactly once, with charge, then cools down', () => {
    const r = new Rig()
    r.hold(null, open(0.6), 400)
    r.hold(null, fist(0.6), 900)
    expect(r.engine.snapshot.repulsor.Right.phase).toBe('CHARGING')
    expect(r.engine.snapshot.repulsor.Right.charge).toBeGreaterThan(0.4)
    r.hold(null, open(0.6), 400)
    expect(r.count('repulsor-fire')).toBe(1)
    const fire = r.events.find((e) => e.type === 'repulsor-fire')!
    expect(fire).toMatchObject({ side: 'Right' })
    r.hold(null, open(0.6), 1500)
    expect(r.count('repulsor-fire')).toBe(1)
    expect(r.engine.snapshot.repulsor.Right.phase).toBe('READY')
  })

  it('a fist without a preceding open palm does nothing', () => {
    const r = new Rig()
    r.hold(null, fist(0.6), 1000)
    expect(r.engine.snapshot.repulsor.Right.phase).toBe('IDLE')
    r.hold(null, open(0.6), 400)
    expect(r.count('repulsor-fire')).toBe(0)
  })

  it('a flicker-short fist does not fire', () => {
    const r = new Rig()
    r.hold(null, open(0.6), 400)
    r.hold(null, fist(0.6), 120)
    r.hold(null, open(0.6), 400)
    expect(r.count('repulsor-fire')).toBe(0)
  })

  it('a fist right after the palm opens is not armed: no charge, no shot', () => {
    const r = new Rig()
    r.hold(null, open(0.6), 100)
    r.hold(null, fist(0.6), 150)
    expect(r.engine.snapshot.repulsor.Right.phase).not.toBe('CHARGING')
    r.hold(null, open(0.6), 400)
    expect(r.count('repulsor-fire')).toBe(0)
  })

  it('losing tracking while charging cancels without firing', () => {
    const r = new Rig()
    r.hold(null, open(0.6), 400)
    r.hold(null, fist(0.6), 700)
    r.hold(null, null, 600)
    expect(r.count('repulsor-fire')).toBe(0)
    expect(r.count('power-cancelled')).toBe(1)
    expect(r.engine.snapshot.repulsor.Right.phase).toBe('IDLE')
    r.hold(null, open(0.6), 600)
    expect(r.count('repulsor-fire')).toBe(0)
  })

  it('left and right repulsors are independent', () => {
    const r = new Rig()
    r.hold(open(0.3), open(0.7), 400)
    r.hold(fist(0.3), open(0.7), 800)
    expect(r.engine.snapshot.repulsor.Left.phase).toBe('CHARGING')
    expect(r.engine.snapshot.repulsor.Right.phase).toBe('READY')
  })

  it('pose does not flicker when extension hovers near the threshold', () => {
    const r = new Rig()
    r.hold(null, open(0.6), 400)
    // Alternate a barely-bent and straight index finger for 3 seconds.
    for (let i = 0; i < 90; i++)
      r.step(null, { at: { x: 0.6, y: 0.5 }, curl: [0, i % 2 ? 0.35 : 0.2, 0, 0, 0] })
    expect(r.count('pose-end')).toBe(0)
  })

  it('aim lands on the palm when facing the camera', () => {
    const r = new Rig()
    r.hold(null, open(0.6), 600)
    const aim = r.engine.snapshot.repulsor.Right.aim
    expect(aim.x).toBeCloseTo(0.6, 1)
    expect(aim.y).toBeCloseTo(0.5, 1)
  })
})

describe('two-hand powers', () => {
  const facing = { yaw: 90 }

  it('palms facing each other → energy ball that shrinks with separation', () => {
    const r = new Rig()
    r.hold(open(0.35, facing), open(0.65, facing), 600)
    expect(r.engine.snapshot.energyBall.phase).toBe('ACTIVE')
    const wide = r.engine.snapshot.energyBall.compression
    r.hold(open(0.45, facing), open(0.55, facing), 500)
    expect(r.engine.snapshot.energyBall.compression).toBeGreaterThan(wide)
    expect(r.engine.snapshot.energyBall.center.x).toBeCloseTo(0.5, 1)
  })

  it('ball blocks repulsors, clenching both fists throws it', () => {
    const r = new Rig()
    r.hold(open(0.35, facing), open(0.65, facing), 600)
    expect(r.engine.snapshot.repulsor.Left.phase).toBe('IDLE')
    r.hold(fist(0.4, facing), fist(0.6, facing), 400)
    expect(r.count('ball-fire')).toBe(1)
    expect(r.count('repulsor-fire')).toBe(0)
  })

  it('palms squarely to the camera make repulsors, not a ball', () => {
    const r = new Rig()
    r.hold(open(0.35), open(0.65), 800)
    expect(r.engine.snapshot.energyBall.phase).toBe('IDLE')
    expect(r.engine.snapshot.repulsor.Left.phase).toBe('READY')
  })

  it('crossed hands → shield on, uncrossing → shield off', () => {
    const r = new Rig()
    r.hold(open(0.55), open(0.45), 700)
    expect(r.engine.snapshot.shield.phase).toBe('ACTIVE')
    expect(r.count('shield-on')).toBe(1)
    r.hold(open(0.3), open(0.7), 600)
    expect(r.count('shield-off')).toBe(1)
    expect(r.engine.snapshot.shield.phase).not.toBe('ACTIVE')
  })

  it('shield drains while held', () => {
    const r = new Rig()
    r.hold(open(0.55), open(0.45), 700)
    const e0 = r.engine.snapshot.shield.energy
    r.hold(open(0.55), open(0.45), 2000)
    expect(r.engine.snapshot.shield.energy).toBeLessThan(e0)
  })

  it('overcharged fists released together → one shockwave, no repulsor blasts', () => {
    const r = new Rig()
    r.hold(open(0.3), open(0.7), 400)
    r.hold(fist(0.3), fist(0.7), 2200)
    r.hold(open(0.3), open(0.7), 400)
    expect(r.count('shockwave')).toBe(1)
    expect(r.count('repulsor-fire')).toBe(0)
  })

  it('normally charged fists released together → two blasts, no shockwave', () => {
    const r = new Rig()
    r.hold(open(0.3), open(0.7), 400)
    r.hold(fist(0.3), fist(0.7), 900)
    r.hold(open(0.3), open(0.7), 400)
    expect(r.count('shockwave')).toBe(0)
    expect(r.count('repulsor-fire')).toBe(2)
  })

  it('shockwave respects its cooldown', () => {
    const r = new Rig()
    for (let i = 0; i < 2; i++) {
      r.hold(open(0.3), open(0.7), 400)
      r.hold(fist(0.3), fist(0.7), 2200)
      r.hold(open(0.3), open(0.7), 400)
    }
    expect(r.count('shockwave')).toBe(1)
  })
})

describe('swipe', () => {
  it('fast horizontal open-palm motion → one right swipe', () => {
    const r = new Rig()
    r.hold(null, open(0.3), 400)
    for (let i = 0; i < 8; i++) r.step(null, open(0.3 + i * 0.05))
    r.hold(null, open(0.7), 400)
    const swipes = r.events.filter((e) => e.type === 'swipe')
    expect(swipes).toHaveLength(1)
    expect(swipes[0]).toMatchObject({ direction: 'right' })
  })

  it('slow drift is not a swipe', () => {
    const r = new Rig()
    for (let i = 0; i < 90; i++) r.step(null, open(0.3 + i * 0.004))
    expect(r.count('swipe')).toBe(0)
  })
})

describe('conflict invariants (fuzz)', () => {
  it('exclusive powers are never active together, whatever the hands do', () => {
    let seed = 42
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
    const r = new Rig()
    const pick = (x: number) => {
      const k = rnd()
      if (k < 0.1) return null
      if (k < 0.45) return open(x, rnd() < 0.5 ? { yaw: 90 } : {})
      if (k < 0.8) return fist(x)
      return open(x, { curl: [0, 1, 0, 0, 0] })
    }
    let [lx, rx] = [0.3, 0.7]
    for (let i = 0; i < 4000; i++) {
      if (i % 12 === 0) [lx, rx] = rnd() < 0.3 ? [0.6, 0.4] : [0.3, 0.7]
      r.step(pick(lx), pick(rx))
      const s = r.engine.snapshot
      const twoHand = [
        s.shield.phase === 'ACTIVE',
        s.energyBall.phase === 'ACTIVE',
        s.shockwave.phase === 'CHARGING' || s.shockwave.phase === 'RELEASE',
      ]
      expect(twoHand.filter(Boolean).length).toBeLessThanOrEqual(1)
      if (twoHand[0] || twoHand[1]) {
        expect(s.repulsor.Left.phase).not.toBe('CHARGING')
        expect(s.repulsor.Right.phase).not.toBe('CHARGING')
      }
    }
    void A
  })
})

describe('powers switched off (menu, Weapon Lab)', () => {
  it('no repulsor, shield or ball can start, but poses and swipes still report', () => {
    const r = new Rig()
    r.engine.powersEnabled = false
    r.hold(open(0.5), null, 500)
    r.hold(fist(0.5), null, 700)
    r.hold(open(0.5), null, 300)
    expect(r.count('repulsor-fire')).toBe(0)
    expect(r.engine.snapshot.repulsor.Left.phase).toBe('IDLE')
    expect(r.count('pose-start')).toBeGreaterThan(0)
  })

  it('switching off mid-charge cancels the power and nothing fires on release', () => {
    const r = new Rig()
    r.hold(open(0.5), null, 500)
    r.hold(fist(0.5), null, 400)
    expect(r.engine.snapshot.repulsor.Left.phase).toBe('CHARGING')
    r.engine.powersEnabled = false
    r.hold(fist(0.5), null, 100)
    expect(r.engine.snapshot.repulsor.Left.phase).toBe('IDLE')
    r.hold(open(0.5), null, 300)
    expect(r.count('repulsor-fire')).toBe(0)
  })
})
