import { useEffect, useState, type ReactNode } from 'react'
import { GESTURE_CONFIG } from '@/config/gestures'
import { VOICE } from '@/config/voice'
import { useVoice, voice } from '@/core/assistant/voice'
import { GestureEngine } from '@/core/gestures/gestureEngine'
import { runtime } from '@/core/tracking/runtime'
import { GREETING } from '@/stores/assistant'
import { useSettings, type Quality } from '@/stores/settings'

/** Rebuild the gesture engine with new sensitivity but keep the event bus so subscribers survive. */
export function applySensitivity(value: number): void {
  const old = runtime.engine
  runtime.setEngine(new GestureEngine(GESTURE_CONFIG, value, old.bus))
}

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="srow">
    <span className="text-lg text-white/85">{label}</span>
    {children}
  </label>
)

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section>
    <div className="k mb-2 text-arc">{title}</div>
    {children}
  </section>
)

/** The three groups. The Settings page shows one per tab; the F2 panel shows all. */
export type SettingsTab = 'camera' | 'sound' | 'display'
export const SETTINGS_TABS: Array<{ id: SettingsTab; label: string; hint: string }> = [
  { id: 'camera', label: 'Camera and hands', hint: 'Camera, mirror, sensitivity' },
  { id: 'sound', label: 'Sound and NOVA', hint: 'Volume, mic, voice' },
  { id: 'display', label: 'Display', hint: 'Graphics, screen shake' },
]

const Toggle = ({
  checked,
  onChange,
  testId,
}: {
  checked: boolean
  onChange: (on: boolean) => void
  testId?: string
}) => (
  <input
    type="checkbox"
    className="sw"
    data-testid={testId}
    checked={checked}
    onChange={(e) => onChange(e.target.checked)}
  />
)

const SELECT = 'h-11 max-w-56 rounded-xl border border-white/15 bg-void px-3 text-base'
const RANGE = 'w-44 accent-arc'

/**
 * Every setting a person may change, grouped. One list for the Settings page and the F2 operator
 * panel, so the two can never drift apart. The caller picks the layout through `className`, and
 * `only` limits it to one group (the Settings page tabs).
 */
export function SettingsControls({ className, only }: { className?: string; only?: SettingsTab }) {
  const show = (t: SettingsTab) => !only || only === t
  const s = useSettings()
  const voices = useVoice((v) => v.voices)
  const [cams, setCams] = useState<MediaDeviceInfo[]>([])

  useEffect(() => {
    navigator.mediaDevices
      ?.enumerateDevices()
      .then((d) => setCams(d.filter((x) => x.kind === 'videoinput')))
      .catch(() => setCams([]))
  }, [])

  return (
    <div className={className}>
      {show('camera') && (
        <Group title="Camera and hands">
          <Row label="CAMERA">
            <select
              className={SELECT}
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
          <Row label="CAMERA ALREADY MIRRORED">
            <Toggle
              testId="camera-mirrored-toggle"
              checked={s.cameraMirrored}
              onChange={(cameraMirrored) => {
                s.set({ cameraMirrored })
                // Old smoothing and gesture state were built with the other flip: start clean.
                runtime.processor.reset()
                runtime.engine.reset(performance.now())
              }}
            />
          </Row>
          <div className="pb-2 pt-1 text-sm text-label">
            Tick this if your right hand shows on the left of the screen, or Left and Right feel
            swapped.
          </div>
          <Row label={`GESTURE SENSITIVITY ${s.gestureSensitivity.toFixed(1)}`}>
            <input
              type="range"
              className={RANGE}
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
          <Row label="SHOW HAND SKELETON">
            <Toggle
              checked={s.showLandmarks}
              onChange={(showLandmarks) => s.set({ showLandmarks })}
            />
          </Row>
        </Group>
      )}

      {show('sound') && (
        <Group title="Sound and NOVA">
          <Row label={`VOLUME ${Math.round(s.volume * 100)}%`}>
            <input
              type="range"
              className={RANGE}
              min={0}
              max={1}
              step={0.05}
              value={s.volume}
              onChange={(e) => s.set({ volume: +e.target.value })}
            />
          </Row>
          <Row label="NOVA MIC (VISITORS TALK)">
            <Toggle testId="mic-toggle" checked={s.micOn} onChange={(micOn) => s.set({ micOn })} />
          </Row>
          <Row label="NOVA VOICE">
            <Toggle
              testId="voice-toggle"
              checked={s.voiceOn}
              onChange={(voiceOn) => s.set({ voiceOn })}
            />
          </Row>
          {s.voiceOn && (
            <>
              <Row label="VOICE">
                {voices.length === 0 ? (
                  <span className="text-base text-label">no English voice installed</span>
                ) : (
                  <span className="flex items-center gap-2">
                    <select
                      className={SELECT}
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
                      className="k h-11 rounded-xl border border-arc/50 bg-arc/10 px-4 text-[#a5f3fc] hover:bg-arc/25"
                      onClick={() => voice.speak(GREETING)}
                    >
                      TEST
                    </button>
                  </span>
                )}
              </Row>
              <Row label={`VOICE SPEED ${s.voiceRate.toFixed(2)}x`}>
                <input
                  type="range"
                  className={RANGE}
                  min={VOICE.rate.min}
                  max={VOICE.rate.max}
                  step={0.05}
                  value={s.voiceRate}
                  onChange={(e) => s.set({ voiceRate: +e.target.value })}
                />
              </Row>
              <Row label="VOICE ONLY (HIDE TEXT)">
                <Toggle
                  testId="voice-only-toggle"
                  checked={s.voiceOnly}
                  onChange={(voiceOnly) => s.set({ voiceOnly })}
                />
              </Row>
            </>
          )}
        </Group>
      )}

      {show('display') && (
        <Group title="Display">
          <Row label="GRAPHICS">
            <select
              className={SELECT}
              value={s.quality}
              onChange={(e) => s.set({ quality: e.target.value as Quality })}
            >
              <option value="low">LOW</option>
              <option value="medium">MEDIUM</option>
              <option value="high">HIGH</option>
            </select>
          </Row>
          <Row label="SCREEN SHAKE">
            <Toggle checked={s.screenShake} onChange={(screenShake) => s.set({ screenShake })} />
          </Row>
        </Group>
      )}
    </div>
  )
}
