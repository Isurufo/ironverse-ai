import { setSimulation, sim } from '@/core/tracking/simulatedHands'
import { useApp } from '@/stores/app'

/** Shown when the webcam is unavailable: lets the operator carry on with mouse-driven simulated hands. */
export function NoCameraCard() {
  const setSimFallback = useApp((s) => s.setSimFallback)
  return (
    <div
      className="absolute left-[6vw] top-[20vh] z-40 w-[620px] max-w-[88vw] rounded-3xl border border-gold/45 bg-[linear-gradient(180deg,rgba(40,30,8,0.9),rgba(14,12,8,0.92))] p-10 shadow-[0_30px_80px_-30px_#000,0_0_80px_-34px_rgba(251,191,36,0.6)]"
      data-testid="no-camera-card"
    >
      <div className="flex items-center gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-2xl border border-gold/50 bg-gold/10 text-gold">
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 3l18 18" />
          </svg>
        </span>
        <div className="k text-[#fcd34d]">Camera not found</div>
      </div>
      <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight">
        VISION SYSTEM OFFLINE
      </h2>
      <p className="mt-4 text-xl leading-snug text-[#d9cfb8]">
        We keep retrying the webcam. Meanwhile you can try everything with <b>simulated hands</b>:
        move the mouse to move the hands and pick poses (open, fist, pinch, sideways) in the panel.
      </p>
      <button
        className="hud-btn primary mt-7 !border-gold !bg-[linear-gradient(180deg,#fde68a,#fbbf24)] !px-7 !shadow-[0_0_40px_-8px_rgba(251,191,36,0.7)]"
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
