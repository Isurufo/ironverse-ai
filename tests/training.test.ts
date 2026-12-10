import { describe, expect, it } from 'vitest'
import { advanceTraining, TRAINING_STEPS } from '@/core/gestures/training'
import { fist, open, Rig } from './helpers'

describe('guided training', () => {
  it('walks the first three steps with real gestures, in order', () => {
    const r = new Rig()
    let step = 0
    const feed = (hands: number) => {
      step = advanceTraining(step, { snapshot: r.engine.snapshot, hands })
      for (const event of r.events.splice(0)) step = advanceTraining(step, { event })
    }
    feed(0)
    expect(step).toBe(0) // no hand yet
    r.hold(null, open(0.6), 100)
    feed(1)
    expect(step).toBe(1) // hand raised
    r.hold(null, open(0.6), 400)
    feed(1)
    expect(step).toBe(2) // open palm
    r.hold(null, fist(0.6), 900)
    r.hold(null, open(0.6), 400)
    feed(1)
    expect(step).toBe(3) // repulsor fired
  })

  it('ignores events that belong to a later step, and stops at the end', () => {
    expect(
      advanceTraining(2, { event: { type: 'shockwave', origin: { x: 0, y: 0 }, time: 0 } }),
    ).toBe(2)
    const last = TRAINING_STEPS.length - 1
    expect(
      advanceTraining(last, { event: { type: 'shockwave', origin: { x: 0, y: 0 }, time: 0 } }),
    ).toBe(TRAINING_STEPS.length)
    expect(advanceTraining(TRAINING_STEPS.length, { event: { type: 'shield-on', time: 0 } })).toBe(
      TRAINING_STEPS.length,
    )
  })
})
