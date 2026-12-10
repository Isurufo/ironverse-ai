import { useEffect, useRef } from 'react'
import { runtime } from '@/core/tracking/runtime'

/**
 * Palm swipe → browser-style navigation: swipe right = back, swipe left = forward.
 * Only for browsing screens; games use hand motion for aiming, so they never mount this.
 * The engine already filters swipes (open palm, fast, mostly straight) and applies a cooldown.
 */
export function useSwipeNav(onBack: () => void, onForward?: () => void): void {
  // Latest callbacks without re-subscribing on every render.
  const cb = useRef({ onBack, onForward })
  cb.current = { onBack, onForward }
  useEffect(
    () =>
      runtime.engine.bus.subscribe((e) => {
        if (e.type !== 'swipe') return
        if (e.direction === 'right') cb.current.onBack()
        else if (e.direction === 'left') cb.current.onForward?.()
      }),
    [],
  )
}
