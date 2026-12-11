import type { RawHand } from '@/types/tracking'
import { runtime } from './runtime'
import { makeSyntheticHand, toRawHand, type SyntheticHandOptions } from './synthetic'

export type SimPose = 'off' | 'open' | 'fist' | 'sideways' | 'pinch'

export interface SimState {
  left: SimPose
  right: SimPose
  /** Center between the hands, display space. */
  x: number
  y: number
  /** Distance between palm centers in stage heights. */
  separation: number
  crossed: boolean
  followMouse: boolean
}

export const sim: SimState = {
  left: 'off',
  right: 'off',
  x: 0.5,
  y: 0.55,
  separation: 0.55,
  crossed: false,
  followMouse: true,
}

const POSES: Record<Exclude<SimPose, 'off'>, Partial<SyntheticHandOptions>> = {
  open: {},
  fist: { curl: 1 },
  sideways: { yaw: 90 },
  pinch: { pinch: 1 },
}

export function handsFromState(s: SimState, aspect: number): RawHand[] {
  const half = s.separation / aspect / 2
  const lx = s.crossed ? s.x + half : s.x - half
  const rx = s.crossed ? s.x - half : s.x + half
  const out: RawHand[] = []
  for (const [side, pose, x] of [
    ['Left', s.left, lx],
    ['Right', s.right, rx],
  ] as const) {
    if (pose === 'off') continue
    const opts: SyntheticHandOptions = {
      side,
      at: { x, y: s.y },
      aspect,
      size: 0.17,
      ...POSES[pose],
    }
    // Sideways palms must face each other: left palm faces right, right palm faces left.
    if (pose === 'sideways' && side === 'Left') opts.yaw = -90
    // Fake the detector of whichever camera is configured, so simulated hands land on the right side.
    out.push(toRawHand(makeSyntheticHand(opts), side, undefined, runtime.cameraMirrored))
  }
  return out
}

export function setSimulation(on: boolean): void {
  runtime.simulator = on ? () => handsFromState(sim, runtime.aspect) : null
  runtime.stats.delegate = on ? 'SIM' : '—'
  if (on) runtime.start()
}

export const isSimulating = () => runtime.simulator !== null
