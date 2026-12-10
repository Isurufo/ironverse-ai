import { useEffect, useState } from 'react'
import { GESTURE_CONFIG } from '@/config/gestures'
import { GestureEngine } from '@/core/gestures/gestureEngine'
import { VOICE } from '@/config/voice'
import { useVoice, voice } from '@/core/assistant/voice'
import { runtime } from '@/core/tracking/runtime'
import { useApp } from '@/stores/app'
import { GREETING } from '@/stores/assistant'
import { useLeaderboard } from '@/stores/leaderboard'
import { useSettings, type Quality } from '@/stores/settings'

/** Rebuild the gesture engine with new sensitivity but keep the event bus so subscribers survive. */
export function applySensitivity(value: number): void {
  const old = runtime.engine
  runtime.setEngine(new GestureEngine(GESTURE_CONFIG, value, old.bus))
}

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="flex min-h-12 items-center justify-between gap-4 border-b border-[rgba(143,179,196,0.14)]">
    <span className="text-lg text-white/85">{label}</span>
    {children}
  </label>
)

/** F2 toggles. Everything an exhibition operator may need, no developer knowledge required. */
export function OperatorPanel() {
  const s = useSettings()
  const setMode = useApp((a) => a.setMode)
  const close = useApp((a) => a.setOperatorOpen)
  const resetBoard = useLeaderboard((l) => l.reset)
  const voices = useVoice((v) => v.voices)
  const [cams, setCams] = useState<MediaDeviceInfo[]>([])
  const [confirm, setConfirm] = useState(false)

  useEffect(() => {
    navigator.mediaDevices
      ?.enumerateDevices()
      .then((d) => setCams(d.filter((x) => x.kind === 'videoinput')))
      .catch(() => setCams([]))
  }, [])

  return (
    <div
      className="absolute inset-y-0 right-0 z-50 flex w-[min(34rem,100vw)] flex-col overflow-y-auto border-l border-arc/30 bg-[#07111b] p-7"
      data-testid="operator-panel"
    >
      <div className="mb-4 flex items-center justify-between">
        <div>
          <div className="k">F2 · staff only</div>
          <div className="font-display text-xl font-bold tracking-tight">Operator panel</div>
        </div>
        <button
          className="k h-12 rounded-lg border border-line px-4 !text-[#e6f6fb]"
          onClick={() => close(false)}
        >
          CLOSE
        </button>
      </div>
      <Row label="CAMERA">
        <select
          className="h-10 max-w-48 rounded-lg border border-line bg-muted text-base"
          value={s.cameraDeviceId ?? ''}
          onChange={(e) => s.set({ cameraDeviceId: e.target.value || null })}
        >
          <option value="">Default</option>
          {cams.map((c) => (
            <option key={c.deviceId} value={c.deviceId}>
              {c.label || c.deviceId.slice(0, 8)}
            </option>
          ))}
        </select>
      </Row>
      <Row label={`GESTURE SENSITIVITY ${s.gestureSensitivity.toFixed(1)}`}>
        <input
          type="range"
          min={0.5}
          max={1.6}
          step={0.1}
          value={s.gestureSensitivity}
          onChange={(e) => {
            s.set({ gestureSensitivity: +e.target.value })
            applySensitivity(+e.target.value)
          }}
        />
      </Row>
      <Row label="GRAPHICS">
        <select
          className="h-10 rounded-lg border border-line bg-muted text-base"
          value={s.quality}
          onChange={(e) => s.set({ quality: e.target.value as Quality })}
        >
          <option value="low">LOW</option>
          <option value="medium">MEDIUM</option>
          <option value="high">HIGH</option>
        </select>
      </Row>
      <Row label={`VOLUME ${Math.round(s.volume * 100)}%`}>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={s.volume}
          onChange={(e) => s.set({ volume: +e.target.value })}
        />
      </Row>
      <Row label="NOVA VOICE">
        <input
          type="checkbox"
          data-testid="voice-toggle"
          checked={s.voiceOn}
          onChange={(e) => s.set({ voiceOn: e.target.checked })}
        />
      </Row>
      {s.voiceOn && (
        <Row label="VOICE">
          {voices.length === 0 ? (
            <span className="text-base text-label">no English voice installed</span>
          ) : (
            <span className="flex items-center gap-2">
              <select
                className="h-10 max-w-48 rounded-lg border border-line bg-muted text-base"
                value={s.voiceName ?? ''}
                onChange={(e) => s.set({ voiceName: e.target.value || null })}
              >
                <option value="">Auto (best English)</option>
                {voices.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="k h-10 rounded-lg border border-line px-3 !text-[#e6f6fb] hover:bg-arc/20"
                onClick={() => voice.speak(GREETING)}
              >
                TEST
              </button>
            </span>
          )}
        </Row>
      )}
      {s.voiceOn && (
        <>
          <Row label={`VOICE SPEED ${s.voiceRate.toFixed(2)}x`}>
            <input
              type="range"
              min={VOICE.rate.min}
              max={VOICE.rate.max}
              step={0.05}
              value={s.voiceRate}
              onChange={(e) => s.set({ voiceRate: +e.target.value })}
            />
          </Row>
          <Row label="VOICE ONLY (HIDE TEXT)">
            <input
              type="checkbox"
              data-testid="voice-only-toggle"
              checked={s.voiceOnly}
              onChange={(e) => s.set({ voiceOnly: e.target.checked })}
            />
          </Row>
        </>
      )}
      <Row label="SCREEN SHAKE">
        <input
          type="checkbox"
          checked={s.screenShake}
          onChange={(e) => s.set({ screenShake: e.target.checked })}
        />
      </Row>
      <Row label="SHOW HAND SKELETON">
        <input
          type="checkbox"
          checked={s.showLandmarks}
          onChange={(e) => s.set({ showLandmarks: e.target.checked })}
        />
      </Row>
      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <button
          className="k rounded-lg border border-line px-4 py-4 !text-[#e6f6fb] hover:bg-arc/20"
          onClick={() => void document.documentElement.requestFullscreen?.()}
        >
          FULLSCREEN
        </button>
        <button
          className="k rounded-lg border border-line px-4 py-4 !text-[#e6f6fb] hover:bg-arc/20"
          onClick={() => emergencyReset()}
        >
          RESET SESSION
        </button>
        <button
          className={`k border px-4 py-4 !text-[#ffb0b0] ${confirm ? 'border-ember bg-ember/30' : 'border-[#ff6b6b] bg-[rgba(255,90,90,0.14)] hover:bg-ember/20'}`}
          onClick={() => (confirm ? (resetBoard(), setConfirm(false)) : setConfirm(true))}
        >
          {confirm ? 'Confirm: erase leaderboard' : 'Reset leaderboard'}
        </button>
        <button
          className="k rounded-lg border border-line px-4 py-4 !text-[#e6f6fb] hover:bg-arc/20"
          onClick={() => {
            setMode('lab')
            close(false)
          }}
        >
          AI LAB
        </button>
      </div>
      <p className="k mt-auto pt-6 !text-[0.7rem] leading-relaxed">
        Emergency reset: Ctrl+Alt+R. Keys 1/2/3 pick a mode on the menu, Esc returns to menu. Camera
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
