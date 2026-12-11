import { useEffect, useRef, useState } from 'react'
import { ArLayer } from '@/components/camera/ArLayer'
import { LandmarkOverlay } from '@/components/camera/LandmarkOverlay'
import { Stage } from '@/components/camera/Stage'
import { CameraPip, COMBAT_BACKGROUND, VisorFrame } from '@/components/hud/CombatFrame'
import { CombatHud, FreePlayHud } from '@/components/hud/Hud'
import { Nova } from '@/components/assistant/Nova'
import { Attract } from '@/components/menus/Attract'
import { AiLab } from '@/components/menus/AiLab'
import { ProductsScreen } from '@/components/products/ProductsScreen'
import { GestureCursor } from '@/components/menus/GestureCursor'
import { SuitUp } from '@/components/menus/SuitUp'
import { MainMenu } from '@/components/menus/MainMenu'
import { SettingsScreen } from '@/components/menus/SettingsScreen'
import { DebugPanel } from '@/components/shared/DebugPanel'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'
import { emergencyReset, OperatorPanel } from '@/components/shared/OperatorPanel'
import { audio } from '@/core/audio/audio'
import { startAttract, stopAttract } from '@/core/tracking/attractScript'
import { HandTracker } from '@/core/tracking/handTracker'
import { runtime } from '@/core/tracking/runtime'
import { useCamera, type CameraStatus } from '@/hooks/useCamera'
import { useHudSync } from '@/hooks/useHudSync'
import { NoCameraCard } from '@/components/shared/NoCameraCard'
import { WeaponHologram } from '@/powers/weapon/WeaponHologram'
import { HologramScene } from '@/powers/hologram/HologramScene'
import { CombatScene } from '@/modes/combat/CombatScene'
import { combatGame } from '@/modes/combat/combatGame'
import { useApp } from '@/stores/app'
import { useAssistant } from '@/stores/assistant'
import { useHud } from '@/stores/hud'
import { useSettings } from '@/stores/settings'
import { useWeapon } from '@/stores/weapon'

const SHOW_DEBUG = import.meta.env.DEV || new URLSearchParams(location.search).has('debug')
const KIOSK = new URLSearchParams(location.search).has('kiosk')
/** Seconds without hands before: attract (on menu), return to menu (in modes). */
const ATTRACT_AFTER_S = 30
const FREE_PLAY_IDLE_S = 20
const COMBAT_IDLE_S = 12
/** Adults read: allow a long pause before returning to the menu. */
const PRODUCTS_IDLE_S = 120
/** Staff tune settings mostly with the mouse, no hands in view: allow a long pause. */
const SETTINGS_IDLE_S = 300

const CAMERA_MESSAGES: Partial<Record<CameraStatus, string>> = {
  denied:
    'CAMERA PERMISSION BLOCKED: allow camera access in the browser address bar, then wait: we retry automatically.',
  'not-found': 'NO CAMERA FOUND: plug in the webcam. Reconnecting automatically.',
  'in-use': 'CAMERA BUSY: close other apps using the webcam. Retrying automatically.',
  lost: 'CAMERA DISCONNECTED: reconnect the cable. Recovering automatically.',
  error: 'CAMERA ERROR: retrying automatically.',
}

/** Watches hand presence and drives attract mode + automatic session reset. */
function useAutoReset() {
  const mode = useApp((s) => s.mode)
  const attract = useApp((s) => s.attract)
  const setMode = useApp((s) => s.setMode)
  const setAttract = useApp((s) => s.setAttract)
  // A new visitor is expected after boot, the attract demo or an idle reset; their first real hand plays the suit-up.
  const awaitVisitor = useRef(true)

  useEffect(() => {
    let lastSeen = performance.now()
    const arrive = () => {
      awaitVisitor.current = false
      if (useApp.getState().mode === 'menu') useApp.getState().setSuitUp(true)
    }
    const id = setInterval(() => {
      const f = runtime.frame
      if (!runtime.attract && (f.left || f.right)) {
        lastSeen = performance.now()
        if (awaitVisitor.current && !runtime.simulator) arrive()
      }
      const idle = (performance.now() - lastSeen) / 1000
      const sim = runtime.simulator !== null
      const chatting = useAssistant.getState().open // NOVA has its own 60 s idle close
      if (mode === 'menu' && !attract && !sim && !chatting && idle > ATTRACT_AFTER_S) {
        startAttract()
        awaitVisitor.current = true
        runtime.onRealHand = () => {
          setAttract(false)
          runtime.engine.reset(performance.now())
          arrive()
        }
        setAttract(true)
        useWeapon.getState().reset() // next visitor starts with the standard repulsor
      } else if (
        (mode === 'free' && idle > FREE_PLAY_IDLE_S) ||
        (mode === 'combat' && idle > COMBAT_IDLE_S) ||
        (mode === 'products' && idle > PRODUCTS_IDLE_S) ||
        (mode === 'settings' && idle > SETTINGS_IDLE_S)
      ) {
        awaitVisitor.current = true // the player walked away: the next hand is a new visitor
        setMode('menu')
      }
    }, 500)
    return () => clearInterval(id)
  }, [mode, attract, setMode, setAttract])

  // Leaving the menu always ends the demo.
  useEffect(() => {
    if (mode !== 'menu' && attract) {
      stopAttract()
      setAttract(false)
    }
  }, [mode, attract, setAttract])
}

function useHotkeys() {
  const setMode = useApp((s) => s.setMode)
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const { mode, operatorOpen, setOperatorOpen } = useApp.getState()
      if (e.key === 'F2') return setOperatorOpen(!operatorOpen)
      if (e.ctrlKey && e.altKey && e.key.toLowerCase() === 'r') return emergencyReset()
      if (e.key === 'Escape') return setMode('menu')
      const t = e.target as HTMLInputElement | null
      if (t?.tagName === 'INPUT' && t.type === 'text') return // typing to NOVA
      if (mode === 'menu') {
        if (e.key === '1') setMode('free')
        else if (e.key === '2') setMode('combat')
        else if (e.key === '3') setMode('lab')
        else if (e.key === '4') setMode('products')
        else if (e.key === '5') setMode('settings')
      }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [setMode])
}

if (SHOW_DEBUG)
  (window as unknown as Record<string, unknown>).__ironverse = {
    runtime,
    game: combatGame,
    app: useApp,
  }

/** If the browser cannot create a WebGL context it is almost always a GPU hiccup in the browser, not the app. */
const GPU_HINT =
  'Close other tabs and windows. If it keeps failing, restart the browser and check that hardware acceleration is on (browser settings, System).'
const GPU_RETRY_MS = 4000

export default function App() {
  const [video, setVideo] = useState<HTMLVideoElement | null>(null)
  const { status } = useCamera(video)
  const [aspect, setAspect] = useState(16 / 9)
  const [model, setModel] = useState<'loading' | 'ready' | 'error'>('loading')
  const mode = useApp((s) => s.mode)
  const operatorOpen = useApp((s) => s.operatorOpen)
  const attract = useApp((s) => s.attract)
  const suitUp = useApp((s) => s.suitUp)
  const labOpen = useWeapon((s) => s.open)
  const simFallback = useApp((s) => s.simFallback)
  const showLandmarks = useSettings((s) => s.showLandmarks)
  const phase = useHud((s) => s.phase)

  useHudSync()
  useAutoReset()
  useHotkeys()

  // Game powers only exist where they are used: Free Play, Combat and the AI Lab gesture log.
  // Menu, Weapon Lab and the products section keep pointing, pinching and swiping only.
  useEffect(() => {
    runtime.engine.powersEnabled =
      mode === 'free' || mode === 'combat' || (mode === 'lab' && !labOpen)
  }, [mode, labOpen])

  useEffect(() => {
    audio.setMusic(mode === 'combat' ? 'combat' : mode === 'products' ? 'products' : 'menu')
  }, [mode])

  useEffect(() => {
    const unlock = () => audio.unlock()
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])

  useEffect(() => {
    if (!video || status !== 'ready') return
    let tracker: HandTracker | null = null
    let cancelled = false
    HandTracker.create()
      .then((t) => {
        if (cancelled) return t.close()
        tracker = t
        setAspect(video.videoWidth / video.videoHeight || 16 / 9)
        runtime.attach(video, t)
        setModel('ready')
      })
      .catch((e) => {
        console.error(e)
        setModel('error')
      })
    return () => {
      cancelled = true
      runtime.attach(null, null)
      tracker?.close()
    }
  }, [video, status])

  const camMsg = CAMERA_MESSAGES[status]
  const cursorOn =
    !attract &&
    (mode === 'menu' ||
      mode === 'lab' ||
      mode === 'products' ||
      mode === 'settings' ||
      (mode === 'combat' && phase === 'results'))

  return (
    <div className={`relative h-full w-full ${KIOSK ? 'cursor-none' : ''}`}>
      <Stage
        videoRef={setVideo}
        aspect={aspect}
        background={mode === 'combat' || mode === 'free' ? COMBAT_BACKGROUND : undefined}
      >
        <ErrorBoundary
          label="GRAPHICS UNAVAILABLE (WEBGL)"
          hint={GPU_HINT}
          autoRetryMs={GPU_RETRY_MS}
        >
          <ArLayer paused={mode === 'products'}>
            {mode === 'combat' && <CombatScene />}
            {mode === 'lab' && labOpen && <WeaponHologram />}
            {mode === 'free' && (
              <>
                <CombatScene practice />
                <HologramScene />
              </>
            )}
          </ArLayer>
        </ErrorBoundary>
        {(showLandmarks || mode === 'lab' || mode === 'combat' || mode === 'free') && (
          <LandmarkOverlay reactor={mode === 'combat' || mode === 'free'} />
        )}
      </Stage>

      {mode === 'menu' && <MainMenu camera={status} model={model} />}
      {mode === 'free' && (
        <>
          <CameraPip source={video} />
          <VisorFrame />
          <FreePlayHud />
        </>
      )}
      {mode === 'combat' && (
        <>
          <CameraPip source={video} />
          <VisorFrame />
          <CombatHud />
        </>
      )}
      {mode === 'lab' && <AiLab />}
      {mode === 'settings' && <SettingsScreen />}
      {mode === 'products' && (
        <ErrorBoundary
          label="PRODUCT SCREEN: GRAPHICS UNAVAILABLE"
          hint={GPU_HINT}
          autoRetryMs={GPU_RETRY_MS}
        >
          <ProductsScreen />
        </ErrorBoundary>
      )}

      {attract && mode === 'menu' && <Attract />}
      {suitUp && mode === 'menu' && <SuitUp camera={status} model={model} />}
      {camMsg && !runtime.simulator && (
        <div
          className="absolute inset-x-0 top-0 z-40 bg-ember/90 p-3 text-center font-mono text-sm font-bold tracking-[0.12em] text-void shadow-[0_8px_30px_-10px_rgba(251,146,60,0.8)]"
          data-testid="camera-error"
        >
          {camMsg}
        </div>
      )}
      {model === 'error' && !runtime.simulator && (
        <div className="absolute inset-x-0 top-10 z-40 border-t border-void/25 bg-ember/80 p-3 text-center font-mono text-xs font-bold tracking-[0.08em] text-void">
          HAND-TRACKING MODEL FAILED TO LOAD: run `npm install` to prepare offline assets, then
          reload. Keyboard/mouse still work.
        </div>
      )}

      <Nova />
      <GestureCursor enabled={cursorOn} />
      {operatorOpen && <OperatorPanel />}
      {/* Not over Settings: the camera chooser lives there and the card would cover it. */}
      {camMsg && !simFallback && !runtime.simulator && mode !== 'settings' && <NoCameraCard />}
      {(SHOW_DEBUG || simFallback) && <DebugPanel />}
    </div>
  )
}
