import { useEffect, useRef } from 'react'
import { useSettings } from '@/stores/settings'

const ART = `${import.meta.env.BASE_URL}art/`
export const COMBAT_BACKGROUND = `${ART}city.jpg`

/** Helmet visor border drawn over the whole viewport. Purely decorative: never takes pointer input. */
export function VisorFrame() {
  return (
    <img
      src={`${ART}frame.webp`}
      alt=""
      draggable={false}
      className="pointer-events-none absolute inset-0 z-20 h-full w-full select-none object-fill"
    />
  )
}

/** Small mirrored camera picture, so players still see themselves while the background replaces the feed. */
export function CameraPip({ source }: { source: HTMLVideoElement | null }) {
  const ref = useRef<HTMLVideoElement>(null)
  const cameraMirrored = useSettings((s) => s.cameraMirrored) // same rule as Stage
  useEffect(() => {
    const el = ref.current
    if (!el || !source?.srcObject) return
    el.srcObject = source.srcObject
    void el.play().catch(() => undefined)
  }, [source])
  if (!source) return null
  return (
    <video
      ref={ref}
      muted
      playsInline
      className="absolute bottom-[16%] left-[7%] z-10 h-[16%] w-[14%] rounded border border-arc/60 object-cover opacity-80"
      style={{ transform: cameraMirrored ? 'none' : 'scaleX(-1)' }}
    />
  )
}
