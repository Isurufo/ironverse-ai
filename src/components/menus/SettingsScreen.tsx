import { useState } from 'react'
import {
  SETTINGS_TABS,
  SettingsControls,
  type SettingsTab,
} from '@/components/shared/SettingsControls'
import { audio } from '@/core/audio/audio'
import { useApp } from '@/stores/app'

/** One mini screen: a hand tag on the left or right of the frame. */
const Example = ({ ok, label, side }: { ok: boolean; label: string; side: 'left' | 'right' }) => (
  <div>
    <div
      className={`flex h-24 items-center rounded-xl border-2 px-3 ${side === 'right' ? 'justify-end' : 'justify-start'} ${ok ? 'border-status/60 bg-status/10' : 'border-ember/60 bg-ember/10'}`}
    >
      <span className="grid h-10 w-10 place-items-center rounded-full border border-arc bg-arc/20 font-mono text-base font-bold text-arc">
        R
      </span>
    </div>
    <div className={`k mt-2 text-center ${ok ? 'text-status' : 'text-ember'}`}>{label}</div>
  </div>
)

/** Shown next to the camera settings: how to tell whether Left and Right are swapped. */
function MirrorCheck() {
  return (
    <aside className="panel flex flex-col gap-4 p-6" data-testid="mirror-check">
      <div className="k text-arc">Mirror check</div>
      <p className="text-lg leading-snug text-white/85">
        Raise your <b>right</b> hand. Its tag should sit on the <b>right</b> side of the screen,
        like a mirror.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Example ok label="Correct" side="right" />
        <Example ok={false} label="Reversed" side="left" />
      </div>
      <p className="rounded-xl border border-gold/45 bg-gold/10 p-3 text-base leading-snug text-[#fde68a]">
        Reversed? Switch on <b>Camera already mirrored</b>.
      </p>
    </aside>
  )
}

/** The Settings page: opened from the menu button or key 5, Esc or Back returns to the menu. */
export function SettingsScreen() {
  const setMode = useApp((s) => s.setMode)
  const [tab, setTab] = useState<SettingsTab>('camera')
  return (
    <div
      className="menu-bg absolute inset-0 z-20 flex flex-col gap-6 overflow-y-auto px-[4vw] pb-[4vh] pt-14"
      data-testid="settings-screen"
    >
      <header className="flex items-start justify-between gap-6">
        <div>
          <div className="k text-arc">Setup</div>
          <h1 className="mt-2 text-[clamp(2rem,3.2vw,3rem)] font-extrabold tracking-tight">
            Settings
          </h1>
          <p className="mt-2 text-xl text-label">
            Changes are saved automatically on this computer.
          </p>
        </div>
        <button
          data-gesture-target
          data-testid="settings-back"
          className="hud-btn primary !min-h-14 shrink-0 !px-6"
          onClick={() => {
            audio.select()
            setMode('menu')
          }}
        >
          Back to menu
        </button>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[16rem_minmax(0,1fr)_22rem]">
        <nav role="tablist" aria-label="Settings sections" className="flex gap-3 lg:flex-col">
          {SETTINGS_TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              data-gesture-target
              data-testid={`settings-tab-${t.id}`}
              className="hud-btn !min-h-20 flex-1 !flex-col !items-start !justify-center !gap-0 lg:flex-none"
              onClick={() => {
                audio.select()
                setTab(t.id)
              }}
            >
              {t.label}
              <small>{t.hint}</small>
            </button>
          ))}
        </nav>
        <SettingsControls only={tab} className="panel p-6" />
        {tab === 'camera' && <MirrorCheck />}
      </div>

      <div>
        <button
          data-gesture-target
          className="hud-btn !min-h-14 !px-6"
          onClick={() => void document.documentElement.requestFullscreen?.()}
        >
          Full screen
        </button>
      </div>
    </div>
  )
}
