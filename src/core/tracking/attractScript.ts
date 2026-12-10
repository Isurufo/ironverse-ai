import { handsFromState, type SimState } from './simulatedHands'
import { runtime } from './runtime'

const CYCLE_S = 14

/** Scripted demo hands for the idle screen: repulsor charge + blast, then an energy ball. */
export function startAttract(): void {
  const t0 = performance.now()
  const s: SimState = {
    left: 'off',
    right: 'off',
    x: 0.5,
    y: 0.55,
    separation: 0.5,
    crossed: false,
    followMouse: false,
  }
  runtime.attract = () => {
    const t = ((performance.now() - t0) / 1000) % CYCLE_S
    s.left = 'off'
    s.right = 'off'
    s.x = 0.5
    if (t < 6) {
      s.x = 0.66
      s.right = t < 2 ? 'open' : t < 4 ? 'fist' : t < 5 ? 'open' : 'off'
      s.separation = 0
    } else if (t < 12) {
      s.left = s.right = t < 11 ? 'sideways' : 'fist'
      s.separation = t < 7 ? 0.8 : 0.8 - Math.min(1, (t - 7) / 3) * 0.5
    }
    return handsFromState(s, runtime.aspect)
  }
}

export function stopAttract(): void {
  runtime.attract = null
}
