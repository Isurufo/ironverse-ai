import type { ReactNode } from 'react'
import { NovaOrb } from '@/components/assistant/Nova'
import { audio } from '@/core/audio/audio'
import { useApp, type Mode } from '@/stores/app'
import { useAssistant } from '@/stores/assistant'
import { useHud } from '@/stores/hud'
import type { CameraStatus } from '@/hooks/useCamera'

const Svg = ({ children }: { children: ReactNode }) => (
  <svg
    width="28"
    height="28"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    aria-hidden="true"
  >
    {children}
  </svg>
)

const ITEMS: Array<{ mode: Exclude<Mode, 'menu'>; label: string; sub: string; icon: ReactNode }> = [
  {
    mode: 'free',
    label: 'Free play',
    sub: 'Practise every power',
    icon: (
      <Svg>
        <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
        <circle cx="12" cy="12" r="4" />
      </Svg>
    ),
  },
  {
    mode: 'combat',
    label: 'Combat challenge',
    sub: '45 seconds · destroy the drones',
    icon: (
      <Svg>
        <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />
        <path d="m9 12 2 2 4-4" />
      </Svg>
    ),
  },
  {
    mode: 'lab',
    label: 'AI laboratory',
    sub: 'See how the computer sees you',
    icon: (
      <Svg>
        <path d="M9 3v6L4 19a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2L15 9V3M8 3h8" />
      </Svg>
    ),
  },
  {
    mode: 'products',
    label: 'FocalID products',
    sub: 'AXIS HRM · Plonio · RepDesk · NorthBeam',
    icon: (
      <Svg>
        <rect x="3" y="4" width="18" height="14" />
        <path d="M8 21h8M12 18v3" />
      </Svg>
    ),
  },
]

const dot = (on: boolean) => (
  <span className={`h-2 w-2 rounded-full ${on ? 'bg-status' : 'border-2 border-gold'}`} />
)

export function MainMenu({ camera, model }: { camera: CameraStatus; model: string }) {
  const setMode = useApp((s) => s.setMode)
  const hands = useHud((s) => s.hands)
  return (
    <div className="menu-bg absolute inset-0 z-20" data-testid="main-menu">
      <header className="absolute inset-x-[4vw] top-[4vh] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-muted text-arc">
            <svg
              width="22"
              height="22"
              viewBox="0 0 34 34"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M17 2 31 10v14L17 32 3 24V10z" />
              <circle cx="17" cy="17" r="5" />
            </svg>
          </span>
          <div className="text-xl font-extrabold tracking-tight">
            IRONVERSE<span className="text-arc"> AI</span>
          </div>
        </div>
        <div className="flex gap-2.5">
          <span className="chip">
            {dot(camera === 'ready')}Camera {camera}
          </span>
          <span className="chip">
            {dot(model === 'ready')}AI {model}
          </span>
          <span className="chip">
            <span className="h-2 w-2 rounded-full bg-arc" />
            {hands} {hands === 1 ? 'hand' : 'hands'}
          </span>
        </div>
      </header>

      <div className="absolute left-[4vw] top-[14vh]">
        <div className="k text-arc">Select mission</div>
        <h1 className="mt-2 text-[clamp(2rem,3.2vw,3rem)] font-extrabold tracking-tight">
          Choose your mission
        </h1>
        <p className="mt-2 text-xl text-label">
          {hands === 0
            ? 'Raise your hand, then point and hold for 1.2 s or pinch to choose.'
            : 'Point and hold for 1.2 s, or pinch, to choose.'}
        </p>
      </div>

      <nav className="absolute left-[4vw] top-[33vh] grid w-[60vw] max-w-[880px] grid-cols-2 gap-5">
        {ITEMS.map((it) => (
          <button
            key={it.mode}
            data-gesture-target
            data-testid={`menu-${it.mode}`}
            className="hud-btn !min-h-32 !items-start !py-6"
            onClick={() => {
              audio.select()
              setMode(it.mode)
            }}
          >
            <span className="ic">{it.icon}</span>
            <span className="text-xl">
              {it.label}
              <small>{it.sub}</small>
            </span>
          </button>
        ))}
      </nav>

      <aside className="panel absolute right-[4vw] top-[27vh] flex w-[26vw] max-w-[400px] flex-col items-center gap-5 p-7">
        <NovaOrb size={180} />
        <div className="text-center">
          <div className="text-xl font-bold">NOVA</div>
          <p className="mt-1.5 text-lg leading-snug text-label">
            Hi, I am NOVA, the FocalID assistant. Ask me about our products.
          </p>
        </div>
        <button
          data-gesture-target
          data-testid="nova-orb"
          className="hud-btn primary !min-h-14 w-full justify-center"
          onClick={() => useAssistant.getState().setOpen(true)}
        >
          Ask NOVA
        </button>
      </aside>

      <footer className="k absolute inset-x-[4vw] bottom-[4vh] flex justify-between">
        <span>FocalID Technologies · focalid.tech</span>
        <span>Keys 1·2·3·4 · F2 operator · offline</span>
      </footer>
    </div>
  )
}
