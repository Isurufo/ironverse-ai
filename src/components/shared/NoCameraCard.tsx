import { setSimulation, sim } from '@/core/tracking/simulatedHands'
import { useApp } from '@/stores/app'

/** Shown when the webcam is unavailable: lets the operator carry on with mouse-driven simulated hands. */
export function NoCameraCard() {
  const setSimFallback = useApp((s) => s.setSimFallback)
  return (
    <div
      className="absolute left-[6vw] top-[20vh] z-40 w-[620px] max-w-[88vw] rounded-2xl border border-gold/60 bg-[rgba(30,22,6,0.88)] p-10"
      data-testid="no-camera-card"
    >
      <div className="k !text-[#ffd27a]">Camera not found</div>
      <h2 className="mt-2.5 font-display text-3xl font-bold">VISION SYSTEM OFFLINE</h2>
      <p className="mt-4 text-xl leading-snug text-[#d9cfb8]">
        We keep retrying the webcam. Meanwhile you can try everything with <b>simulated hands</b>:
        move the mouse to move the hands and pick poses (open, fist, pinch, sideways) in the panel.
      </p>
      <button
        className="hud-btn primary mt-7 !px-7"
        data-testid="use-sim-hands"
        onClick={() => {
          sim.right = 'open'
          sim.followMouse = true
          setSimulation(true)
          setSimFallback(true)
        }}
      >
        USE SIMULATED HANDS
      </button>
    </div>
  )
}
