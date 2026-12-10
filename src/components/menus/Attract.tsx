/** Standby screen shown when nobody is in front of the camera; real hands end it (see App.useAutoReset). */
export function Attract() {
  return (
    <div
      className="menu-bg menu-bg--solid pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center text-center"
      data-testid="attract"
    >
      <header className="absolute inset-x-[4vw] top-[5vh] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-muted text-arc">
            <svg
              width="24"
              height="24"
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
          <div className="text-left">
            <div className="text-xl font-extrabold tracking-tight">
              IRONVERSE<span className="text-arc"> AI</span>
            </div>
            <div className="text-sm text-label">Unlock your superpowers</div>
          </div>
        </div>
        <span className="chip">
          <span className="h-2 w-2 rounded-full bg-status" />
          Offline mode
        </span>
      </header>

      {/* Arc ring behind the headline: the AI identity mark. */}
      <div className="pulse absolute left-1/2 top-1/2 h-[46vh] w-[46vh] -translate-x-1/2 -translate-y-[58%] rounded-full border-2 border-arc/60 shadow-[0_0_60px_rgba(34,211,238,0.35),inset_0_0_60px_rgba(34,211,238,0.2)]" />

      <span className="chip relative !text-arc">System standby · hand tracking active</span>
      <h1 className="relative mt-5 text-[clamp(2.75rem,5vw,4.5rem)] font-extrabold tracking-tight">
        Raise your hand
      </h1>
      <div className="relative mt-1 text-[clamp(1.3rem,2vw,1.9rem)] font-semibold text-arc">
        to begin
      </div>
      <p className="relative mt-5 max-w-[40rem] text-[clamp(1.1rem,1.5vw,1.4rem)] leading-snug text-label">
        Stand on the marker, about two metres from the screen, and show an open palm to the camera.
      </p>

      <div className="panel absolute bottom-[5vh] left-[4vw] w-80 p-5 text-left">
        <div className="k text-arc">How it works</div>
        <div className="mt-2 text-lg leading-snug">
          Point with your index finger. Hold still for 1.2 s, or pinch, to select.
        </div>
      </div>
      <div className="absolute bottom-[5vh] right-[4vw] text-right">
        <div className="k">Presented by</div>
        <div className="mt-1 text-2xl font-bold">
          FocalID <span className="font-medium text-label">Technologies</span>
        </div>
        <div className="mt-1 text-sm text-label">Agentic AI · Colombo · focalid.tech</div>
      </div>
      <div className="k absolute inset-x-0 bottom-[6vh]">No images are recorded or stored</div>
    </div>
  )
}
