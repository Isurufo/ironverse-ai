import { useEffect, useRef } from 'react'
import { audio } from '@/core/audio/audio'
import { coverRect } from '@/core/tracking/coords'
import { runtime } from '@/core/tracking/runtime'

const DWELL_S = 1.2
const COOLDOWN_MS = 900
const INDEX_TIP = 8

function selectTarget(target: HTMLElement, x: number): void {
  if (target instanceof HTMLInputElement && target.type === 'range') {
    const rect = target.getBoundingClientRect()
    const min = Number(target.min || 0)
    const max = Number(target.max || 100)
    const raw = min + Math.max(0, Math.min(1, (x - rect.left) / rect.width)) * (max - min)
    const step = target.step === 'any' ? 0 : Number(target.step || 1)
    const value = step > 0 ? min + Math.round((raw - min) / step) * step : raw
    const decimals = step > 0 ? (step.toString().split('.')[1]?.length ?? 0) : 3
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(target, String(Number(value.toFixed(Math.min(decimals, 8)))))
    target.dispatchEvent(new Event('input', { bubbles: true }))
    target.dispatchEvent(new Event('change', { bubbles: true }))
    return
  }
  target.click()
}

/**
 * Touchless pointer. Index fingertip moves the cursor; hovering a `[data-gesture-target]`
 * fills a progress ring (dwell), and a pinch selects immediately. Real DOM buttons underneath,
 * so mouse and keyboard keep working for operators.
 */
export function GestureCursor({ enabled }: { enabled: boolean }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current!
    if (!enabled) {
      el.style.opacity = '0'
      return
    }
    let id = 0
    let hover: HTMLElement | null = null
    let dwell = 0
    let last = performance.now()
    let cooldownUntil = 0
    let pinchWas = false

    const setHover = (next: HTMLElement | null) => {
      if (next === hover) return
      hover?.removeAttribute('data-hover')
      hover?.style.removeProperty('--dwell')
      hover = next
      hover?.setAttribute('data-hover', '')
      dwell = 0
    }

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now
      const f = runtime.frame
      const hand = f.right ?? f.left
      if (!hand) {
        el.style.opacity = '0'
        setHover(null)
        pinchWas = false
      } else {
        const r = coverRect(window.innerWidth, window.innerHeight, runtime.aspect)
        const tip = hand.landmarks[INDEX_TIP]!
        const x = r.left + tip.x * r.width
        const y = r.top + tip.y * r.height
        el.style.opacity = '1'
        el.style.transform = `translate(${x - 28}px, ${y - 28}px)`
        const target =
          document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-gesture-target]') ?? null
        setHover(target)
        const pinching = runtime.engine.snapshot.poses[hand.side] === 'PINCH'
        let progress = 0
        if (hover && now > cooldownUntil) {
          dwell += dt
          progress = Math.min(1, dwell / DWELL_S)
          hover.style.setProperty('--dwell', String(progress))
          if (progress >= 1 || (pinching && !pinchWas)) {
            audio.select()
            selectTarget(hover, x)
            cooldownUntil = now + COOLDOWN_MS
            dwell = 0
          }
        }
        pinchWas = pinching
        el.style.setProperty('--p', String(progress * 360) + 'deg')
        el.dataset.pinch = pinching ? '1' : '0'
      }
      id = requestAnimationFrame(loop)
    }
    id = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(id)
      setHover(null)
    }
  }, [enabled])

  return (
    <div
      ref={ref}
      className="pointer-events-none fixed left-0 top-0 z-40 h-14 w-14 rounded-full opacity-0"
      style={{
        background: 'conic-gradient(#ffc247 var(--p, 0deg), rgba(56,232,255,0.25) 0)',
        WebkitMask:
          'radial-gradient(circle, transparent 20px, #000 21px, #000 26px, transparent 27px)',
        mask: 'radial-gradient(circle, transparent 20px, #000 21px, #000 26px, transparent 27px)',
        filter: 'drop-shadow(0 0 8px #38e8ff)',
      }}
    />
  )
}
