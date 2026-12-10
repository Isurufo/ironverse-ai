import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { QUALITY } from '@/config/quality'
import { audio } from '@/core/audio/audio'
import { displayToWorld } from '@/core/tracking/coords'
import { runtime } from '@/core/tracking/runtime'
import { ArcBundle } from '@/effects/Arcs'
import { fx } from '@/effects/fx'
import { createPlasmaOrb, createRings } from '@/effects/orb'
import { useSettings } from '@/stores/settings'

const damp = (cur: number, target: number, rate: number, dt: number) =>
  cur + (target - cur) * (1 - Math.exp(-rate * dt))

/** Plasma sphere held between both palms. Size follows hand separation; squeezing raises energy. */
export function EnergyBall() {
  const preset = QUALITY[useSettings((s) => s.quality)]
  const orb = useMemo(() => createPlasmaOrb(0xfff3d6, 0xff7a1a, 0xffa733), [])
  const rings = useMemo(() => createRings(0xffc247), [])
  const arcs = useMemo(
    () => new ArcBundle(preset.arcCount + 2, preset.arcSegments, 0xffe3a8),
    [preset.arcCount, preset.arcSegments],
  )
  const st = useMemo(() => ({ appear: 0, radius: 0.05 }), [])

  useEffect(
    () => () => {
      orb.dispose()
      rings.dispose()
      arcs.dispose()
      audio.setHum('ball', 0)
    },
    [orb, rings, arcs],
  )

  useFrame((_, dt) => {
    const ball = runtime.engine.snapshot.energyBall
    const active = ball.phase === 'ACTIVE' || ball.phase === 'READY'
    st.appear = damp(
      st.appear,
      ball.phase === 'ACTIVE' ? 1 : ball.phase === 'READY' ? 0.35 : 0,
      10,
      dt,
    )
    audio.setHum('ball', ball.phase === 'ACTIVE' ? 0.3 + ball.compression * 0.7 : 0)
    if (st.appear < 0.02 || !active) {
      orb.mesh.visible = rings.group.visible = arcs.object.visible = false
      return
    }
    orb.mesh.visible = true
    const t = fx.particles?.now ?? 0
    const [wx, wy] = displayToWorld(ball.center.x, ball.center.y, runtime.aspect)
    // Separation (stage heights) → radius; clamp so it never swallows the hands.
    const target = Math.min(0.32, Math.max(0.035, ball.separation * 0.34))
    st.radius = damp(st.radius, target, 16, dt)
    const radius = st.radius * st.appear
    const intensity = (0.5 + ball.compression * 1.1) * st.appear
    orb.set(wx, wy, radius, intensity, t)
    rings.group.position.set(wx, wy, 0)
    rings.group.scale.setScalar(radius * 1.7)
    rings.update(t, intensity)
    arcs.object.position.set(wx, wy, 0)
    arcs.update(dt, radius * 0.8, radius * 1.9, intensity * 0.8)

    const p = fx.particles
    if (p && Math.random() < 1.1 * preset.emission) {
      // Orbiting sparks: tangential velocity around the sphere.
      const a = t * 3 + Math.random() * Math.PI * 2
      const r = radius * 1.5
      p.spawn({
        x: wx + Math.cos(a) * r,
        y: wy + Math.sin(a) * r,
        vx: -Math.sin(a) * radius * 4,
        vy: Math.cos(a) * radius * 4,
        life: 0.35,
        size: 0.009,
        r: 1,
        g: 0.75,
        b: 0.35,
      })
    }
  })

  return (
    <>
      <primitive object={orb.mesh} />
      <primitive object={rings.group} />
      <primitive object={arcs.object} />
    </>
  )
}
