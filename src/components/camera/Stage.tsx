import { useEffect, useLayoutEffect, useState, type ReactNode, type RefCallback } from 'react'
import { coverRect } from '@/core/tracking/coords'
import { useSettings } from '@/stores/settings'

interface Props {
  videoRef: RefCallback<HTMLVideoElement>
  aspect: number
  /** Static image drawn instead of the camera feed (video keeps running for tracking). */
  background?: string
  /** Layers drawn above the mirrored video. They share the stage's exact pixel box. */
  children?: ReactNode
}

/**
 * The AR stage: a box with the camera's aspect ratio that *covers* the viewport. Video, the 3D
 * canvas and the landmark overlay all live inside it, so normalized hand coordinates line up
 * with every layer with no per-layer math. Overflow is cropped by the viewport.
 */
export function Stage({ videoRef, aspect, background, children }: Props) {
  const [view, setView] = useState({ w: window.innerWidth, h: window.innerHeight })
  useLayoutEffect(() => {
    const on = () => setView({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  useEffect(() => {
    const prevent = (e: Event) => e.preventDefault()
    window.addEventListener('contextmenu', prevent)
    return () => window.removeEventListener('contextmenu', prevent)
  }, [])

  // The stage always shows a mirror view: flip the picture unless the camera already did.
  const cameraMirrored = useSettings((s) => s.cameraMirrored)
  const r = coverRect(view.w, view.h, aspect)
  return (
    <div
      className="absolute"
      style={{ width: r.width, height: r.height, left: r.left, top: r.top }}
    >
      <video
        ref={videoRef}
        className="absolute inset-0 h-full w-full"
        style={{
          transform: cameraMirrored ? 'none' : 'scaleX(-1)',
          objectFit: 'fill',
          opacity: background ? 0 : 1,
        }}
        playsInline
        muted
      />
      {background && (
        <img
          src={background}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          draggable={false}
        />
      )}
      {children}
    </div>
  )
}
