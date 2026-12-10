import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { audio } from '@/core/audio/audio'
import { displayToWorld } from '@/core/tracking/coords'
import { runtime } from '@/core/tracking/runtime'
import { ArcBundle } from '@/effects/Arcs'
import { fx } from '@/effects/fx'
import { createPlasmaOrb, createRings } from '@/effects/orb'
import { QUALITY } from '@/config/quality'
import { useSettings } from '@/stores/settings'
import type { HandSide } from '@/types/tracking'

const damp = (cur: number, target: number, rate: number, dt: number) =>
  cur + (target - cur) * (1 - Math.exp(-rate * dt))

/** Glowing repulsor core pinned to one palm: plasma orb, spinning rings, arcs, charge particles. */
export function Repulsor({ side }: { side: HandSide }) {
  const quality = useSettings((s) => s.quality)
  const preset = QUALITY[quality]
  const orb = useMemo(() => createPlasmaOrb(), [])
  const rings = useMemo(() => createRings(), [])
  const arcs = useMemo(
    () => new ArcBundle(preset.arcCount, preset.arcSegments),
    [preset.arcCount, preset.arcSegments],
  )
  const state = useMemo(() => ({ level: 0, flash: 0, lastPhase: 'IDLE' as string }), [])

  useEffect(
    () => () => {
      orb.dispose()
      rings.dispose()
      arcs.dispose()
      audio.setHum(side, 0)
    },
    [orb, rings, arcs, side],
  )

  useFrame((_, dt) => {
    const snap = runtime.engine.snapshot.repulsor[side]
    const hand = side === 'Left' ? runtime.frame.left : runtime.frame.right
    const t = fx.particles?.now ?? 0

    let target = 0
    if (hand) {
      if (snap.phase === 'READY') target = 0.4
      else if (snap.phase === 'CHARGING') target = 0.6 + snap.charge * 0.9
      else if (snap.phase === 'RELEASE') target = 0
    }
    if (snap.phase === 'RELEASE' && state.lastPhase !== 'RELEASE') state.flash = 1
    state.lastPhase = snap.phase
    state.flash = damp(state.flash, 0, 7, dt)
    state.level = damp(state.level, target, target > state.level ? 14 : 9, dt)
    const lvl = state.level + state.flash

    audio.setHum(side, snap.phase === 'CHARGING' ? snap.charge : 0)

    if (!hand || lvl < 0.02) {
      orb.mesh.visible = rings.group.visible = false
      arcs.object.visible = false
      return
    }
    orb.mesh.visible = true
    // Lead the palm slightly by its velocity to hide ~1 frame of pipeline latency.
    const lead = 0.025
    const [wx, wy] = displayToWorld(
      hand.palmCenter.x + (hand.velocity.x * lead) / runtime.aspect,
      hand.palmCenter.y + hand.velocity.y * lead,
      runtime.aspect,
    )
    const radius = hand.handSize * (0.28 + 0.2 * Math.min(lvl, 1.6))
    orb.set(wx, wy, radius, Math.min(lvl, 1.6), t)
    rings.group.position.set(wx, wy, 0)
    rings.group.scale.setScalar(radius * 1.9)
    rings.update(t, lvl)
    arcs.object.position.set(wx, wy, 0)
    arcs.update(
      dt,
      radius * 0.7,
      radius * (1.8 + lvl),
      snap.phase === 'CHARGING' ? 0.4 + snap.charge : lvl * 0.25,
    )

    const p = fx.particles
    if (p && snap.phase === 'CHARGING' && Math.random() < 0.9 * preset.emission) {
      // Motes spiral inward: spawned on a ring, drift toward the core.
      const a = Math.random() * Math.PI * 2
      const r = radius * (2.6 + Math.random())
      p.spawn({
        x: wx + Math.cos(a) * r,
        y: wy + Math.sin(a) * r,
        vx: -Math.cos(a) * r * 2.2,
        vy: -Math.sin(a) * r * 2.2,
        life: 0.45,
        size: 0.008 + snap.charge * 0.006,
        r: 0.5,
        g: 0.95,
        b: 1,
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
