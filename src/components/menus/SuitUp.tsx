import { useEffect, useState } from 'react'
import { LandmarkOverlay } from '@/components/camera/LandmarkOverlay'
import { NovaOrb } from '@/components/assistant/Nova'
import { novaStatus } from '@/core/assistant/client'
import { audio } from '@/core/audio/audio'
import { useApp } from '@/stores/app'
import type { CameraStatus } from '@/hooks/useCamera'

/** Full sequence length; must match the last keyframe in .suitup (index.css). */
const SUIT_UP_MS = 3000
const REDUCED_MS = 1000
const FRAME = { backgroundImage: `url(${import.meta.env.BASE_URL}art/frame.webp)` }

/** Suit-up intro for a new visitor: hand scan, helmet locks, HUD boots, reactor ignites, then the menu shows through. */
export function SuitUp({ camera, model }: { camera: CameraStatus; model: string }) {
  const setSuitUp = useApp((s) => s.setSuitUp)
  const [nova, setNova] = useState<boolean | null>(null)

  useEffect(() => {
    audio.suitUp()
    let live = true
    void novaStatus().then(({ online }) => live && setNova(online))
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const t = setTimeout(() => setSuitUp(false), reduced ? REDUCED_MS : SUIT_UP_MS)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [setSuitUp])

  // Honest checklist: each line shows the real state, not a fake tick.
  const checks: [string, boolean | null][] = [
    ['VISION SYSTEM', camera === 'ready'],
    ['HAND TRACKING', model === 'ready'],
    ['NOVA LINK', nova],
  ]

  return (
    <div className="suitup" data-testid="suit-up" aria-hidden="true">
      <div className="su-shake">
        <div className="su-dim" />
        <div className="su-hand">
          <LandmarkOverlay />
        </div>
        <div className="su-scan" />
        <div className="su-tag">HAND SIGNATURE DETECTED</div>
        <svg className="su-hud" viewBox="0 0 1600 900" preserveAspectRatio="none">
          <path
            pathLength="1"
            d="M180 150 H120 V230 M1420 150 H1480 V230 M180 750 H120 V670 M1420 750 H1480 V670"
          />
          <path pathLength="1" d="M560 130 A420 420 0 0 1 1040 130" />
          <path pathLength="1" d="M800 108 V140" />
          <circle pathLength="1" cx="800" cy="400" r="150" />
          <path
            pathLength="1"
            d="M240 330 v240 M1360 330 v240 M232 360 h16 M232 420 h16 M232 480 h16 M232 540 h16 M1352 360 h16 M1352 420 h16 M1352 480 h16 M1352 540 h16"
          />
        </svg>
        <div className="su-half l" style={FRAME} />
        <div className="su-half r" style={FRAME} />
        <div className="su-checks">
          {checks.map(([label, ok]) => (
            <div key={label}>
              {label}
              {ok === true && <b className="ok">✓</b>}
              {ok === false && <b className="warn">OFFLINE MODE</b>}
              {ok === null && <b className="wait">…</b>}
            </div>
          ))}
        </div>
        <div className="su-flash" />
        <div className="su-core">
          <NovaOrb size={Math.round(window.innerWidth * 0.15)} />
        </div>
        <div className="su-welcome">
          <b>SUIT ONLINE</b>
          <span>WELCOME, HERO</span>
        </div>
      </div>
    </div>
  )
}
