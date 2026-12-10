import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { audio } from '@/core/audio/audio'
import { displayToWorld } from '@/core/tracking/coords'
import { runtime } from '@/core/tracking/runtime'
import { fx } from '@/effects/fx'
import { createRingFx } from '@/effects/orb'

const DURATION = 0.9
const MAX_RADIUS = 1.3

/** Expanding shockwave ring + radial particle burst + controlled screen shake. */
export function Shockwave() {
  const ring = useMemo(() => createRingFx(0x8ff0ff), [])
  const inner = useMemo(() => createRingFx(0xffd27a), [])
  const st = useMemo(() => ({ active: false, t0: 0, x: 0, y: 0, ox: 0.5, oy: 0.5, r: 0 }), [])

  useEffect(() => {
    const off = runtime.engine.bus.subscribe((e) => {
      if (e.type !== 'shockwave') return
      st.active = true
      st.r = 0
      st.t0 = performance.now() / 1000
      st.ox = e.origin.x
      st.oy = e.origin.y
      const [wx, wy] = displayToWorld(e.origin.x, e.origin.y, runtime.aspect)
      st.x = wx
      st.y = wy
      fx.addShake(0.02)
      audio.shockwave()
      fx.particles?.burst(wx, wy, 260, 1.2, { life: 0.9, size: 0.014, r: 0.6, g: 0.95, b: 1 })
      fx.impact(e.origin.x, e.origin.y, 'shockwave', 1)
    })
    return () => {
      off()
      ring.dispose()
      inner.dispose()
    }
  }, [ring, inner, st])

  useFrame(() => {
    if (!st.active) return
    const k = (performance.now() / 1000 - st.t0) / DURATION
    if (k >= 1) {
      st.active = false
      ring.set(0, 0, 0, 0)
      inner.set(0, 0, 0, 0)
      return
    }
    const eased = 1 - Math.pow(1 - k, 3)
    const radius = MAX_RADIUS * eased + 0.05
    for (const l of fx.shockwaveListeners) l(st.ox, st.oy, st.r, radius)
    st.r = radius
    ring.set(st.x, st.y, radius, k)
    inner.set(st.x, st.y, MAX_RADIUS * 0.7 * eased + 0.03, Math.min(1, k * 1.3))
  })

  return (
    <>
      <primitive object={ring.mesh} />
      <primitive object={inner.mesh} />
    </>
  )
}
