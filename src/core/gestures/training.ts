import type { GestureEvent, PowerSnapshot } from '@/types/gestures'

/** One step of the guided Free Play training. A step is done when its check passes, on a frame or on an event. */
export interface TrainingStep {
  title: string
  how: string
  frame?: (s: PowerSnapshot, hands: number) => boolean
  event?: GestureEvent['type']
}

export const TRAINING_STEPS: TrainingStep[] = [
  {
    title: 'RAISE YOUR HAND',
    how: 'Hold one hand up, palm facing the screen.',
    frame: (_, h) => h > 0,
  },
  {
    title: 'OPEN PALM',
    how: 'Spread your fingers wide. A target appears on your hand.',
    frame: (s) => s.poses.Left === 'OPEN_PALM' || s.poses.Right === 'OPEN_PALM',
  },
  {
    title: 'FIRE A REPULSOR',
    how: 'Make a fist to charge, then open your hand to fire.',
    event: 'repulsor-fire',
  },
  {
    title: 'ENERGY BALL',
    how: 'Use both hands: open palms facing each other, then hold still.',
    frame: (s) => s.energyBall.phase === 'ACTIVE',
  },
  { title: 'SHIELD', how: 'Cross your arms in front of you.', event: 'shield-on' },
  {
    title: 'SHOCKWAVE',
    how: 'Make two fists and hold for 2 seconds, then open both hands fast.',
    event: 'shockwave',
  },
]

/** Index of the step after `step` if this frame or event completes it, else `step`. Past the end = finished. */
export function advanceTraining(
  step: number,
  input: { snapshot: PowerSnapshot; hands: number } | { event: GestureEvent },
): number {
  const s = TRAINING_STEPS[step]
  if (!s) return step
  const done =
    'event' in input
      ? s.event === input.event.type
      : (s.frame?.(input.snapshot, input.hands) ?? false)
  return done ? step + 1 : step
}
