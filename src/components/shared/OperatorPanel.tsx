import { useState } from 'react'
import { SettingsControls } from '@/components/shared/SettingsControls'
import { runtime } from '@/core/tracking/runtime'
import { useApp } from '@/stores/app'
import { useLeaderboard } from '@/stores/leaderboard'

/** F2 toggles. Same settings as the Settings page, plus the staff-only actions. */
export function OperatorPanel() {
  const setMode = useApp((a) => a.setMode)
  const close = useApp((a) => a.setOperatorOpen)
  const resetBoard = useLeaderboard((l) => l.reset)
  const [confirm, setConfirm] = useState(false)

  return (
    <div
      className="absolute inset-y-0 right-0 z-50 flex w-[min(34rem,100vw)] flex-col border-l border-glass-edge bg-[linear-gradient(180deg,rgba(12,18,25,0.97),rgba(7,11,15,0.98))] p-7 shadow-[-30px_0_80px_-30px_#000]"
      data-testid="operator-panel"
    >
      <div className="mb-4 flex items-center justify-between">
        <div>
          <div className="k text-arc">F2 · staff only</div>
          <div className="font-display text-2xl font-extrabold tracking-tight">Operator panel</div>
        </div>
        <button
          className="k h-12 rounded-xl border border-white/15 bg-white/5 px-4 text-[#e4e4e7] hover:border-arc"
          onClick={() => close(false)}
        >
          CLOSE
        </button>
      </div>
      {/* Settings scroll; the staff buttons below stay in reach. */}
      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        <SettingsControls className="flex flex-col gap-4" />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-4">
        <button
          className="k rounded-xl border border-white/20 bg-white/5 px-4 py-4 text-[#e4e4e7] hover:border-arc"
          onClick={() => void document.documentElement.requestFullscreen?.()}
        >
          FULLSCREEN
        </button>
        <button
          className="k rounded-xl border border-white/20 bg-white/5 px-4 py-4 text-[#e4e4e7] hover:border-arc"
          onClick={() => emergencyReset()}
        >
          RESET SESSION
        </button>
        <button
          className={`k rounded-xl border px-4 py-4 text-[#fecaca] ${confirm ? 'border-ember bg-ember/30' : 'border-[#f87171]/60 bg-[#f87171]/12 hover:bg-ember/20'}`}
          onClick={() => (confirm ? (resetBoard(), setConfirm(false)) : setConfirm(true))}
        >
          {confirm ? 'Confirm: erase leaderboard' : 'Reset leaderboard'}
        </button>
        <button
          className="k rounded-xl border border-white/20 bg-white/5 px-4 py-4 text-[#e4e4e7] hover:border-arc"
          onClick={() => {
            setMode('lab')
            close(false)
          }}
        >
          AI LAB
        </button>
      </div>
      <p className="k pt-4 text-[0.7rem] leading-relaxed">
        Emergency reset: Ctrl+Alt+R. Keys 1-5 pick a screen on the menu, Esc returns to menu. Camera
        frames are processed in memory only and are never stored or uploaded.
      </p>
    </div>
  )
}

/** Clears every transient piece of state and returns to the menu. Safe to call at any time. */
export function emergencyReset(): void {
  runtime.engine.reset(performance.now())
  runtime.processor.reset()
  useApp.getState().setMode('menu')
  useApp.getState().setOperatorOpen(false)
}
