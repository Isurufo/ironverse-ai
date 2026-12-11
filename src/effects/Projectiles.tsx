import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { audio } from '@/core/audio/audio'
import { displayToWorld } from '@/core/tracking/coords'
import { runtime } from '@/core/tracking/runtime'
import { fx, type ImpactKind } from '@/effects/fx'
import { createPlasmaOrb, createRingFx, type Orb, type RingFx } from '@/effects/orb'
import { useWeapon } from '@/stores/weapon'
import type { Point2 } from '@/types/gestures'

interface Slot {
  active: boolean
  kind: ImpactKind
  from: Point2
  to: Point2
  /** Homing: returns the locked target's current position, or null once it is gone. */
  follow: (() => Point2 | null) | null
  t0: number
  dur: number
  radius: number
  power: number
  impactAt: number
  orb: Orb
  ring: RingFx
  ringColorBall: boolean
  /** Trail/impact colour (0..1 rgb). */
  rgb: [number, number, number]
}

const DEFAULT_RGB: [number, number, number] = [0.4, 0.9, 1]
const toRgb = (c: number): [number, number, number] => [
  ((c >> 16) & 255) / 255,
  ((c >> 8) & 255) / 255,
  (c & 255) / 255,
]

const POOL = 12
const now = () => performance.now() / 1000

/**
 * Blasts fly from the palm to the aim point while shrinking, which sells "into the screen"
 * without real depth. On arrival they burst, flash a ring, shake and notify game listeners.
 */
export function Projectiles() {
  const slots = useMemo<Slot[]>(
    () =>
      Array.from({ length: POOL }, () => ({
        active: false,
        kind: 'repulsor',
        from: { x: 0, y: 0 },
        to: { x: 0, y: 0 },
        follow: null,
        t0: 0,
        dur: 0.4,
        radius: 0.05,
        power: 0,
        impactAt: -1,
        orb: createPlasmaOrb(),
        ring: createRingFx(),
        ringColorBall: false,
        rgb: DEFAULT_RGB,
      })),
    [],
  )

  useEffect(() => {
    const spawn = (
      kind: ImpactKind,
      from: Point2,
      to: Point2,
      radius: number,
      dur: number,
      power: number,
      tint: number | null = null,
      assisted = true,
      side?: 'Left' | 'Right',
    ) => {
      const s = slots.find((x) => !x.active && x.impactAt < 0) ?? slots[0]!
      const assist = assisted ? fx.aimAssist?.(to, side) : null
      s.orb.tint(tint)
      Object.assign(s, {
        active: true,
        kind,
        from,
        to: assist ? { x: assist.x, y: assist.y } : to,
        follow: assist?.follow ?? null,
        t0: now(),
        dur,
        radius,
        power,
        impactAt: -1,
        rgb: tint === null ? DEFAULT_RGB : toRgb(tint),
      })
    }
    const off = runtime.engine.bus.subscribe((e) => {
      if (e.type === 'repulsor-fire') {
        const size =
          (e.side === 'Left' ? runtime.frame.left : runtime.frame.right)?.handSize ?? 0.15
        const w = useWeapon.getState().active
        const n = w?.shots ?? 1
        const dur = (0.16 + (1 - e.charge) * 0.06) * (w?.flightMult ?? 1)
        // Fan the bolts sideways of the aim line; only the middle bolt homes onto a target.
        const dx = e.aim.x - e.origin.x
        const dy = e.aim.y - e.origin.y
        const len = Math.hypot(dx, dy) || 1
        const mid = Math.floor((n - 1) / 2)
        for (let i = 0; i < n; i++) {
          const off = (i - (n - 1) / 2) * (w?.spread ?? 0)
          spawn(
            'repulsor',
            e.origin,
            { x: e.aim.x - (dy / len) * off, y: e.aim.y + (dx / len) * off },
            size * (0.25 + e.charge * 0.25) * (w ? Math.sqrt(w.radius / 0.035) : 1),
            dur,
            e.charge,
            w?.color ?? null,
            i === mid,
            e.side,
          )
        }
        audio.blast(e.charge)
        fx.addShake(0.002 + e.charge * 0.004)
      } else if (e.type === 'ball-fire') {
        spawn('ball', e.origin, e.aim, 0.05 + e.size * 0.12, 0.4, 0.6 + e.size * 0.4)
        audio.ballFire()
        fx.addShake(0.006)
      } else if (e.type === 'shield-on') audio.shield(true)
      else if (e.type === 'shield-off') audio.shield(false)
    })
    return () => {
      off()
      slots.forEach((s) => {
        s.orb.dispose()
        s.ring.dispose()
      })
    }
  }, [slots])

  useFrame(() => {
    const t = now()
    const p = fx.particles
    for (const s of slots) {
      if (s.active) {
        if (s.follow) s.to = s.follow() ?? s.to // keep homing so moving targets are not missed
        const k = Math.min(1, (t - s.t0) / s.dur)
        const e = k * k * (3 - 2 * k) * 0.6 + k * 0.4
        const dx = s.from.x + (s.to.x - s.from.x) * e
        const dy = s.from.y + (s.to.y - s.from.y) * e
        const [wx, wy] = displayToWorld(dx, dy, runtime.aspect)
        const r = s.radius * (1 - 0.65 * k)
        s.orb.mesh.visible = true
        s.orb.set(wx, wy, r, 1.4, p?.now ?? 0)
        const ball = s.kind === 'ball'
        p?.spawn({
          x: wx,
          y: wy,
          vx: (Math.random() - 0.5) * 0.1,
          vy: (Math.random() - 0.5) * 0.1,
          life: 0.3,
          size: r * 0.6,
          r: ball ? 1 : s.rgb[0],
          g: ball ? 0.7 : s.rgb[1],
          b: ball ? 0.3 : s.rgb[2],
        })
        if (k >= 1) {
          s.active = false
          s.impactAt = t
          s.orb.mesh.visible = false
          s.ringColorBall = ball
          p?.burst(wx, wy, ball ? 90 : 50, ball ? 0.7 : 0.5, {
            life: 0.6,
            size: 0.012,
            r: ball ? 1 : (s.rgb[0] + 0.5) / 1.5,
            g: ball ? 0.7 : (s.rgb[1] + 0.95) / 1.95,
            b: ball ? 0.3 : (s.rgb[2] + 1) / 2,
          })
          fx.addShake(ball ? 0.01 : 0.003 + s.power * 0.004)
          audio.impact()
          fx.impact(s.to.x, s.to.y, s.kind, s.power)
          s.ring.set(wx, wy, ball ? 0.28 : 0.14, 0.001)
        }
      } else if (s.impactAt >= 0) {
        const k = (t - s.impactAt) / 0.45
        if (k >= 1) {
          s.impactAt = -1
          s.ring.set(0, 0, 0, 0)
        } else {
          s.ring.set(
            s.ring.mesh.position.x,
            s.ring.mesh.position.y,
            s.ringColorBall ? 0.28 : 0.14,
            k,
          )
        }
      }
    }
  })

  return (
    <>
      {slots.map((s, i) => (
        <group key={i}>
          <primitive object={s.orb.mesh} />
          <primitive object={s.ring.mesh} />
        </group>
      ))}
    </>
  )
}
