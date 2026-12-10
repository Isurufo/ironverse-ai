import { GestureEngine } from '@/core/gestures/gestureEngine'
import { HandProcessor } from '@/core/tracking/handProcessor'
import { makeSyntheticHand, toRawHand, type SyntheticHandOptions } from '@/core/tracking/synthetic'
import type { GestureEvent } from '@/types/gestures'
import type { HandSide } from '@/types/tracking'

export const A = 16 / 9
export type HandSpec = (Omit<SyntheticHandOptions, 'side'> & { side?: HandSide }) | null

/** Feeds synthetic hands through the real HandProcessor → GestureEngine at 30 fps. */
export class Rig {
  readonly processor = new HandProcessor()
  readonly engine = new GestureEngine()
  readonly events: GestureEvent[] = []
  t = 0

  constructor() {
    this.engine.bus.subscribe((e) => this.events.push(e))
  }

  step(left: HandSpec, right: HandSpec, ms = 33) {
    const raw = []
    if (left) raw.push(toRawHand(makeSyntheticHand({ ...left, side: 'Left', aspect: A }), 'Left'))
    if (right)
      raw.push(toRawHand(makeSyntheticHand({ ...right, side: 'Right', aspect: A }), 'Right'))
    this.t += ms
    this.engine.update(this.processor.process(raw, this.t, A))
  }

  hold(left: HandSpec, right: HandSpec, ms: number) {
    for (let e = 0; e < ms; e += 33) this.step(left, right)
  }

  count(type: GestureEvent['type']) {
    return this.events.filter((e) => e.type === type).length
  }
}

export const open = (x: number, extra: Partial<SyntheticHandOptions> = {}): HandSpec => ({
  at: { x, y: 0.5 },
  ...extra,
})
export const fist = (x: number, extra: Partial<SyntheticHandOptions> = {}): HandSpec => ({
  at: { x, y: 0.5 },
  curl: 1,
  ...extra,
})
