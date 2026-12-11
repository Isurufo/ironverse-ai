import { useEffect, useState } from 'react'
import { audio } from '@/core/audio/audio'
import { advanceTraining, TRAINING_STEPS } from '@/core/gestures/training'
import { runtime } from '@/core/tracking/runtime'
import { useApp } from '@/stores/app'
import { useHud } from '@/stores/hud'

/** How long the ✓ stays on a finished step before the next one appears. */
const DONE_PAUSE_MS = 900

/** Guided training at the start of Free Play: one power at a time, ticked off when the player does it. */
export function Training({ onFinish }: { onFinish: () => void }) {
  const setMode = useApp((s) => s.setMode)
  const [step, setStep] = useState(0)
  const [ticked, setTicked] = useState(false)

  useEffect(() => {
    let current = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const check = (next: number) => {
      if (timer || next === current) return
      setTicked(true)
      audio.select()
      timer = setTimeout(() => {
        current = next
        timer = undefined
        setStep(next)
        setTicked(false)
      }, DONE_PAUSE_MS)
    }
    const id = setInterval(() => {
      const hands = useHud.getState().hands
      check(advanceTraining(current, { snapshot: runtime.engine.snapshot, hands }))
    }, 100)
    const off = runtime.engine.bus.subscribe((event) => check(advanceTraining(current, { event })))
    return () => {
      clearInterval(id)
      clearTimeout(timer)
      off()
    }
  }, [])

  const total = TRAINING_STEPS.length
  const s = TRAINING_STEPS[step]

  return (
    <div
      className="panel absolute left-[9%] top-[24%] z-10 w-[26%] min-w-[300px] p-5"
      data-testid="training"
    >
      {s ? (
        <>
          <div className="k !text-arc">
            Training · step {step + 1} of {total}
          </div>
          <div
            className={`mt-2 font-display text-2xl font-bold tracking-tight ${ticked ? 'text-status' : 'text-white'}`}
          >
            {ticked ? `✓ ${s.title}` : s.title}
          </div>
          <p className="mt-2 text-xl leading-snug text-ink/90">{s.how}</p>
          <div className="mt-4 flex gap-1.5" aria-hidden="true">
            {TRAINING_STEPS.map((t, i) => (
              <span
                key={t.title}
                className={`h-1.5 flex-1 rounded-full ${i < step || (i === step && ticked) ? 'bg-status shadow-[0_0_8px_rgba(74,222,128,0.55)]' : i === step ? 'bg-arc shadow-[0_0_8px_rgba(34,211,238,0.55)]' : 'bg-white/15'}`}
              />
            ))}
          </div>
          <button
            data-gesture-target
            className="hud-btn mt-5 !min-h-12 !px-4 !text-sm"
            onClick={onFinish}
          >
            Skip training
          </button>
        </>
      ) : (
        <>
          <div className="k !text-status">Training complete</div>
          <div className="mt-2 font-display text-2xl font-bold tracking-tight text-white">
            You are ready
          </div>
          <p className="mt-2 text-xl leading-snug text-ink/90">
            You know every power. Keep playing, or test yourself in Combat.
          </p>
          <div className="mt-5 flex gap-3">
            <button
              data-gesture-target
              className="hud-btn !min-h-12 !px-4 !text-sm"
              onClick={onFinish}
            >
              Keep playing
            </button>
            <button
              data-gesture-target
              className="hud-btn primary !min-h-12 !px-4 !text-sm"
              onClick={() => setMode('combat')}
            >
              Combat
            </button>
          </div>
        </>
      )}
    </div>
  )
}
