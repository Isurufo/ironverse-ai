import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { SHIELD_RADIUS } from '@/config/visuals'
import { displayToWorld } from '@/core/tracking/coords'
import { runtime } from '@/core/tracking/runtime'
import { fx } from '@/effects/fx'
import { createShieldFx } from '@/effects/orb'

const damp = (cur: number, target: number, rate: number, dt: number) =>
  cur + (target - cur) * (1 - Math.exp(-rate * dt))

/** Hex-lattice energy shield centered between the crossed hands. */
export function Shield() {
  const shield = useMemo(() => createShieldFx(), [])
  const st = useMemo(() => ({ activate: 0, seen: 0 }), [])
  useEffect(() => () => shield.dispose(), [shield])

  useFrame((_, dt) => {
    const s = runtime.engine.snapshot.shield
    st.activate = damp(st.activate, s.phase === 'ACTIVE' ? 1 : 0, s.phase === 'ACTIVE' ? 7 : 12, dt)
    // Consume ripple requests queued by the game layer.
    const t = fx.particles?.now ?? 0
    while (st.seen < fx.shieldHits.length) {
      const h = fx.shieldHits[st.seen++]!
      shield.hit(h.x, h.y, t)
    }
    if (fx.shieldHits.length > 64) {
      fx.shieldHits.length = 0
      st.seen = 0
    }
    const [wx, wy] = displayToWorld(s.center.x, s.center.y, runtime.aspect)
    shield.set(wx, wy, SHIELD_RADIUS, st.activate, s.energy, t)
  })

  return <primitive object={shield.mesh} />
}
