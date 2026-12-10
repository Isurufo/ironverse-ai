import { useEffect, useState } from 'react'
import { runtime } from '@/core/tracking/runtime'
import { useWeapon } from '@/stores/weapon'
import { WeaponLab } from './WeaponLab'
import { useSwipeNav } from '@/hooks/useSwipeNav'
import { useApp } from '@/stores/app'
import type { HandFrame } from '@/types/tracking'

const FINGERS = ['THUMB', 'INDEX', 'MIDDLE', 'RING', 'PINKY']

function HandCard({ hand, pose, title }: { hand: HandFrame | null; pose: string; title: string }) {
  if (!hand) return <div className="panel k w-80 p-4">{title} · NO HAND</div>
  const facing = hand.palmFacing
  return (
    <div className="panel w-80 space-y-2 p-4 text-sm tracking-wider">
      <div className="k flex justify-between !text-arc">
        <span>{title} HAND</span>
        <span className="text-ink">{pose}</span>
      </div>
      <div className="font-mono text-xs leading-relaxed text-white/80">
        palm x {hand.palmCenter.x.toFixed(3)} · y {hand.palmCenter.y.toFixed(3)}
        <br />
        facing camera {facing.toFixed(2)} (
        {facing > 0.4 ? 'palm to camera' : facing < -0.4 ? 'back of hand' : 'sideways'})
        <br />
        confidence {(hand.confidence * 100).toFixed(0)}% · size {hand.handSize.toFixed(3)}
        <br />
        pinch {hand.pinchDistance.toFixed(2)} · speed{' '}
        {Math.hypot(hand.velocity.x, hand.velocity.y).toFixed(2)}/s
      </div>
      {FINGERS.map((f, i) => (
        <div key={f} className="flex items-center gap-2">
          <span className="w-16 text-[10px] text-white/60">{f}</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full bg-arc"
              style={{ width: `${hand.fingerExtension[i]! * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

/** AI Laboratory: live tracking numbers plus plain-language explanations for students. */
export function AiLab() {
  const setMode = useApp((s) => s.setMode)
  // No swipe-to-leave inside the Weapon Lab: moving the weapon must not throw the player out.
  useSwipeNav(() => {
    if (!useWeapon.getState().open) setMode('menu')
  })
  const [, tick] = useState(0)
  const [log, setLog] = useState<string[]>([])
  const [fps, setFps] = useState(0)
  const labOpen = useWeapon((s) => s.open)
  const setLabOpen = useWeapon((s) => s.setOpen)

  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 100)
    let frames = 0
    let t0 = performance.now()
    let raf = 0
    const loop = (now: number) => {
      frames++
      if (now - t0 >= 1000) {
        setFps(Math.round((frames * 1000) / (now - t0)))
        frames = 0
        t0 = now
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const off = runtime.engine.bus.subscribe((e) => {
      if (e.type === 'pose-start')
        setLog((l) =>
          [`${e.side.toUpperCase()} hand → ${e.pose.replace('_', ' ')}`, ...l].slice(0, 7),
        )
      else if (e.type === 'repulsor-fire')
        setLog((l) =>
          [
            `${e.side.toUpperCase()} repulsor FIRED (charge ${(e.charge * 100).toFixed(0)}%)`,
            ...l,
          ].slice(0, 7),
        )
      else if (e.type === 'shield-on') setLog((l) => ['SHIELD on', ...l].slice(0, 7))
      else if (e.type === 'shockwave') setLog((l) => ['SHOCKWAVE!', ...l].slice(0, 7))
    })
    return () => {
      clearInterval(id)
      cancelAnimationFrame(raf)
      off()
    }
  }, [])

  const f = runtime.frame
  const s = runtime.engine.snapshot
  const st = runtime.stats
  if (labOpen) return <WeaponLab onBack={() => setLabOpen(false)} />
  return (
    <div className="absolute inset-0 z-10 flex flex-col justify-between p-5" data-testid="ai-lab">
      <div className="flex items-start justify-between">
        <div className="space-y-3">
          <div>
            <div className="k !text-arc">AI laboratory</div>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight">
              See how the computer sees your hands
            </h1>
          </div>
          <HandCard hand={f.left} pose={s.poses.Left} title="LEFT" />
          <HandCard hand={f.right} pose={s.poses.Right} title="RIGHT" />
        </div>
        <div className="panel w-80 space-y-1 p-4 font-mono text-sm">
          <div className="k !text-arc">Performance</div>
          <div>render {fps} fps</div>
          <div>tracking {st.trackingFps.toFixed(0)} fps</div>
          <div>
            inference {st.inferenceMs.toFixed(1)} ms ({st.delegate})
          </div>
          <div>hands distance {f.handsDistance?.toFixed(2) ?? '—'}</div>
          <div className="k !text-arc pt-2">Gesture log</div>
          {log.map((l, i) => (
            <div key={i} style={{ opacity: 1 - i * 0.12 }}>
              {l}
            </div>
          ))}
          <button
            data-gesture-target
            data-testid="open-weapon-lab"
            className="hud-btn primary mt-3 w-full"
            onClick={() => setLabOpen(true)}
          >
            Weapon lab
          </button>
          <button
            data-gesture-target
            className="hud-btn mt-3 w-full"
            onClick={() => setMode('menu')}
          >
            Menu
          </button>
        </div>
      </div>
      <div className="panel mx-auto grid max-w-5xl grid-cols-3 gap-6 p-5 text-lg leading-snug text-ink/90">
        <p>
          <b className="text-arc">1 · The camera</b>
          <br />
          Your webcam takes about 30 pictures every second. To the computer a picture is just a grid
          of numbers.
        </p>
        <p>
          <b className="text-arc">2 · The AI finds dots</b>
          <br />A trained AI model looks at each picture and marks 21 dots on every hand: one for
          each finger joint and the wrist.
        </p>
        <p>
          <b className="text-arc">3 · We do the maths</b>
          <br />
          Bent finger = small angle between dots. Fist = all fingers bent. Open palm = all straight.
          Our code turns that into superpowers!
        </p>
      </div>
    </div>
  )
}
