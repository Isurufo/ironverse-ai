import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { PLAYER } from '@/config/combat'
import { GESTURE_CONFIG } from '@/config/gestures'
import { AIM_RETICLE_SIZE, HEAVY_THRUST, SHIELD_RADIUS } from '@/config/visuals'
import { audio } from '@/core/audio/audio'
import { displayToWorld } from '@/core/tracking/coords'
import { runtime } from '@/core/tracking/runtime'
import { fx } from '@/effects/fx'
import { createPlasmaOrb, createRingFx, createRings, type Orb, type RingFx } from '@/effects/orb'
import { createThruster, type Thruster } from '@/effects/thruster'
import { createSprite, type Sprite } from '@/effects/sprite'
import { useApp } from '@/stores/app'
import { useHud } from '@/stores/hud'
import { useLeaderboard } from '@/stores/leaderboard'
import { useSettings } from '@/stores/settings'
import { useWeapon } from '@/stores/weapon'
import { combatGame as game } from './combatGame'
import type { Target, TargetKind } from './types'

const SLOTS = 12
/** Target the player is aiming at: closest to the aim point, with big targets easier to pick. */
function nearestTarget(p: { x: number; y: number }, aspect: number): Target | null {
  let best: Target | null = null
  let bestD = Infinity
  for (const t of game.targets) {
    const d = Math.hypot((t.x - p.x) * aspect, t.y - p.y) - t.radius
    if (d < AIM_ASSIST && d < bestD) {
      bestD = d
      best = t
    }
  }
  return best
}

/** Enemy art per kind. Holo reuses the drone art (smaller, with its cyan rings). */
const ART: Record<TargetKind, string> = {
  drone: 'drone.webp',
  holo: 'drone.webp',
  heavy: 'heavy.webp',
}
/** Art is drawn larger than the hit circle so the whole silhouette reads. */
const ART_SCALE: Record<TargetKind, number> = { drone: 3.4, holo: 3.4, heavy: 3.3 }

/** Aim assist: a shot aimed within this distance (stage heights) of a target snaps onto it. */
const AIM_ASSIST = 0.24
const LOCK_MS = GESTURE_CONFIG.aiming.lockMs
const BLAST_SECONDS = 0.6
const BLAST_RGB: Record<TargetKind, [number, number, number]> = {
  drone: [1, 0.6, 0.2],
  holo: [0.3, 0.85, 1],
  heavy: [1, 0.3, 0.2],
}

interface Blast {
  t0: number
  x: number
  y: number
  r: number
  orb: Orb
  ring: RingFx
}

interface Visual {
  sprite: Sprite
  /** Foot jets, shown for heavy robots only. */
  thrust: [Thruster, Thruster]
  rings: ReturnType<typeof createRings>
  kind: TargetKind | null
}

/** Renders targets and hazards, drives game.update from the render loop, wires game ↔ effects. */
export function CombatScene({ practice = false }: { practice?: boolean }) {
  const targetVis = useMemo<Visual[]>(
    () =>
      Array.from({ length: SLOTS }, () => ({
        sprite: createSprite('drone.webp'),
        thrust: [createThruster(), createThruster()] as [Thruster, Thruster],
        rings: createRings(0x3ad7ff),
        kind: null,
      })),
    [],
  )
  const hazardVis = useMemo(
    () => Array.from({ length: 6 }, () => createPlasmaOrb(0xffd9e6, 0xff2a6a, 0xff4d88)),
    [],
  )
  const blasts = useMemo<Blast[]>(
    () =>
      Array.from({ length: 6 }, () => ({
        t0: -1,
        x: 0,
        y: 0,
        r: 0,
        orb: createPlasmaOrb(0xffffff, 0xffa030, 0xffd080),
        ring: createRingFx(0xffc247),
      })),
    [],
  )
  const reticles = useMemo(() => {
    const sprites = [createSprite('aim-reticle.png'), createSprite('aim-reticle.png')]
    sprites.forEach((sprite) => (sprite.mesh.renderOrder = 7))
    return sprites
  }, [])
  const candidates = useMemo(() => [createRingFx(0xffc247), createRingFx(0xffc247)], [])
  const locks = useMemo(() => [createRingFx(0xff4d4d), createRingFx(0xff4d4d)], [])
  const aimState = useMemo(
    () =>
      [0, 1].map(() => ({
        candidate: null as Target | null,
        since: 0,
        locked: null as Target | null,
      })),
    [],
  )
  const clock = useMemo(() => ({ hudAcc: 0, results: false, lastWave: -1 }), [])

  useEffect(() => {
    const aspect = () => runtime.aspect
    fx.aimAssist = (p, side) => {
      if (side) {
        const target = aimState[side === 'Left' ? 0 : 1]!.locked
        return target && game.targets.includes(target)
          ? {
              x: target.x,
              y: target.y,
              follow: () => (game.targets.includes(target) ? { x: target.x, y: target.y } : null),
            }
          : p
      }
      const t = nearestTarget(p, aspect())
      return t
        ? { x: t.x, y: t.y, follow: () => (game.targets.includes(t) ? { x: t.x, y: t.y } : null) }
        : p
    }
    game.events = {
      onPhase: (p) => {
        if (p === 'results') {
          const { player } = useHud.getState()
          const { rank } = useLeaderboard
            .getState()
            .add(player, game.scoring.score, game.session.playS)
          useHud.setState({ lastRank: rank })
        } else if (p === 'idle') {
          useApp.getState().setMode('menu')
        }
      },
      onTargetDestroyed: (t) => {
        const [x, y] = displayToWorld(t.x, t.y, aspect())
        const [r, g, b] = BLAST_RGB[t.kind]
        // Bright core flash + expanding ring + two layers of debris, then a kick on the screen.
        const slot = blasts.find((o) => o.t0 < 0) ?? blasts[0]!
        Object.assign(slot, { t0: performance.now() / 1000, x, y, r: t.radius })
        fx.particles?.burst(x, y, 90, 0.7, { life: 0.9, size: 0.014, r, g, b })
        fx.particles?.burst(x, y, 40, 0.25, { life: 1.1, size: 0.02, r: 1, g: 0.95, b: 0.8 })
        fx.addShake(t.kind === 'heavy' ? 0.014 : 0.008)
        audio.impact()
      },
      onTargetHit: (t) => {
        const [x, y] = displayToWorld(t.x, t.y, aspect())
        fx.particles?.burst(x, y, 16, 0.3, { life: 0.4, size: 0.009 })
      },
      onHazardDestroyed: (h) => {
        const [x, y] = displayToWorld(h.x, h.y, aspect())
        fx.particles?.burst(x, y, 30, 0.4, { life: 0.5, r: 1, g: 0.4, b: 0.6 })
      },
      onHazardBlocked: (h) => {
        const s = runtime.engine.snapshot.shield
        const a = aspect()
        fx.shieldHits.push({
          x: ((h.x - s.center.x) * a) / SHIELD_RADIUS,
          y: -(h.y - s.center.y) / SHIELD_RADIUS,
          t: 0,
        })
        runtime.engine.absorbWithShield(0.12)
        audio.impact()
      },
      onEnemyFire: () => audio.enemyFire(),
      onHazardLanded: (h) => {
        useHud.setState({ hurtAt: performance.now() })
        audio.playerHit()
        const [x, y] = displayToWorld(h.x, h.y, aspect())
        fx.particles?.burst(x, y, 40, 0.5, { life: 0.5, r: 1, g: 0.3, b: 0.3 })
        fx.addShake(0.006)
      },
    }
    const onImpact = (
      x: number,
      y: number,
      kind: 'repulsor' | 'ball' | 'shockwave',
      power: number,
    ) => {
      const w = useWeapon.getState().active
      game.handleImpact(
        x,
        y,
        kind,
        power,
        aspect(),
        w ? { damage: w.damage, radius: w.radius } : undefined,
      )
    }
    const onWave = (ox: number, oy: number, r0: number, r1: number) =>
      game.handleShockwave(ox, oy, r0, r1, aspect())
    fx.impactListeners.add(onImpact)
    fx.shockwaveListeners.add(onWave)

    // Fresh run every time the scene mounts. Practice (Free Play) skips countdown, HUD and leaderboard.
    if (practice) {
      game.practice = true
      game.session.startPlaying()
    } else {
      const roundS = useSettings.getState().roundS // read once: it is fixed for this run
      useHud.setState({
        player: useApp.getState().nextPlayer(),
        lastRank: null,
        roundS,
        score: 0,
        combo: 0,
        multiplier: 1,
        health: PLAYER.maxHealth,
        hurtAt: 0,
        phase: 'countdown',
        timeLeft: 3,
      })
      game.session.start(roundS)
    }
    return () => {
      fx.aimAssist = null
      fx.impactListeners.delete(onImpact)
      fx.shockwaveListeners.delete(onWave)
      game.events = {}
      game.reset()
      targetVis.forEach(
        (v) => (v.sprite.dispose(), v.rings.dispose(), v.thrust.forEach((j) => j.dispose())),
      )
      hazardVis.forEach((o) => o.dispose())
      blasts.forEach((b) => (b.orb.dispose(), b.ring.dispose()))
      reticles.forEach((l) => l.dispose())
      candidates.forEach((l) => l.dispose())
      locks.forEach((l) => l.dispose())
    }
  }, [targetVis, hazardVis, blasts, reticles, candidates, locks, aimState, practice])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1) // a stalled tab must not teleport targets
    const a = runtime.aspect
    const snap = runtime.engine.snapshot
    const sh = snap.shield
    game.update(dt, {
      aspect: a,
      shield: {
        active: sh.phase === 'ACTIVE',
        x: sh.center.x,
        y: sh.center.y,
        radius: SHIELD_RADIUS,
      },
    })

    const t = fx.particles?.now ?? 0
    targetVis.forEach((v, i) => {
      const tg = game.targets[i]
      if (!tg) {
        v.sprite.mesh.visible = false
        v.rings.group.visible = false
        v.thrust.forEach((j) => j.hide())
        v.kind = null
        return
      }
      const [x, y] = displayToWorld(tg.x, tg.y, a)
      const warn = game.isWarning(tg) ? 0.4 + 0.4 * Math.sin(t * 24) : 0
      const flash = Math.max(0, 1 - tg.hitAge * 4, warn)
      if (v.kind !== tg.kind) {
        v.kind = tg.kind
        v.sprite.setImage(ART[tg.kind])
      }
      // Gentle bob and sway keep static art feeling alive; flash brightens it when hit.
      const sway = Math.sin(t * 2 + i) * (tg.kind === 'heavy' ? 0.03 : 0.12)
      const size = tg.radius * ART_SCALE[tg.kind] * (1 + flash * 0.12)
      const bob = Math.sin(t * 3 + i) * (tg.kind === 'heavy' ? 0.012 : 0.006)
      v.sprite.set(x, y + bob, size, sway, flash)
      if (tg.kind === 'heavy') {
        const fy = y + bob + HEAVY_THRUST.footDy * size
        const len = size * HEAVY_THRUST.length * (0.85 + 0.15 * Math.sin(t * 37 + i * 2))
        v.thrust.forEach((j, k) => {
          const fx0 = x + (k === 0 ? -1 : 1) * HEAVY_THRUST.footDx * size
          j.set(fx0, fy, len, size * HEAVY_THRUST.width, t)
          const sparks = fx.particles
          if (sparks && Math.random() < 0.7 * sparks.emission) {
            sparks.spawn({
              x: fx0,
              y: fy - len * 0.2,
              vx: (Math.random() - 0.5) * 0.18,
              vy: -(0.45 + Math.random() * 0.4),
              life: 0.45,
              size: 0.007 + Math.random() * 0.004,
              r: 1,
              g: 0.55 + Math.random() * 0.3,
              b: 0.2,
            })
          }
        })
      } else v.thrust.forEach((j) => j.hide())
      v.rings.group.visible = tg.kind === 'holo'
      if (tg.kind === 'holo') {
        v.rings.group.position.set(x, y, 0)
        v.rings.group.scale.setScalar(tg.radius * 1.5)
        v.rings.update(t, 0.5 + (tg.hp / tg.maxHp) * 0.5)
      }
    })
    hazardVis.forEach((o, i) => {
      const h = game.hazards[i]
      if (!h) {
        o.mesh.visible = false
        return
      }
      const [x, y] = displayToWorld(h.x, h.y, a)
      o.set(x, y, h.radius, 0.9, t + i * 3)
    })

    // The reticle shows palm aim; amber marks a candidate and red confirms a timed lock.
    ;(['Left', 'Right'] as const).forEach((side, i) => {
      const rep = snap.repulsor[side]
      const active = rep.phase === 'READY' || rep.phase === 'CHARGING'
      const state = aimState[i]!
      const [rx, ry] = displayToWorld(rep.aim.x, rep.aim.y, a)
      if (active) reticles[i]!.set(rx, ry, AIM_RETICLE_SIZE, 0, 0)
      else reticles[i]!.mesh.visible = false
      if (!active) {
        state.candidate = null
        state.locked = null
        state.since = 0
      } else if (!state.locked || !game.targets.includes(state.locked)) {
        state.locked = null
        const target = nearestTarget(rep.aim, a)
        if (target !== state.candidate) {
          state.candidate = target
          state.since = performance.now()
        } else if (target && performance.now() - state.since >= LOCK_MS) {
          state.locked = target
          state.candidate = null
          audio.select()
        }
      }
      const candidate = state.candidate
      if (candidate && !state.locked) {
        const [cx, cy] = displayToWorld(candidate.x, candidate.y, a)
        candidates[i]!.set(cx, cy, candidate.radius * 2.4, 0.42 + Math.sin(t * 10) * 0.06)
      } else candidates[i]!.set(0, 0, 0, 0)
      const locked = state.locked
      if (locked) {
        const [lx, ly] = displayToWorld(locked.x, locked.y, a)
        locks[i]!.set(lx, ly, locked.radius * 2.4, 0.55 + Math.sin(t * 8) * 0.05)
      } else locks[i]!.set(0, 0, 0, 0)
    })

    const nowS = performance.now() / 1000
    for (const b of blasts) {
      const k = b.t0 < 0 ? 1 : (nowS - b.t0) / BLAST_SECONDS
      if (k >= 1) {
        if (b.t0 >= 0) {
          b.t0 = -1
          b.orb.mesh.visible = false
          b.ring.set(0, 0, 0, 0)
        }
        continue
      }
      b.orb.set(b.x, b.y, b.r * (0.8 + k * 1.8), 2.5 * (1 - k), t)
      b.ring.set(b.x, b.y, b.r * 3.5, k)
    }

    clock.hudAcc += dt
    if (!practice && clock.hudAcc >= 0.1) {
      clock.hudAcc = 0
      useHud.setState({
        score: game.scoring.score,
        timeLeft: game.session.remaining,
        phase: game.session.phase,
        combo: game.scoring.combo,
        multiplier: game.scoring.multiplier,
        health: game.health,
      })
    }
  })

  return (
    <>
      {targetVis.map((v, i) => (
        <group key={i}>
          <primitive object={v.sprite.mesh} />
          <primitive object={v.rings.group} />
          <primitive object={v.thrust[0].mesh} />
          <primitive object={v.thrust[1].mesh} />
        </group>
      ))}
      {locks.map((l, i) => (
        <primitive key={`l${i}`} object={l.mesh} />
      ))}
      {candidates.map((l, i) => (
        <primitive key={`c${i}`} object={l.mesh} />
      ))}
      {reticles.map((l, i) => (
        <primitive key={`r${i}`} object={l.mesh} />
      ))}
      {blasts.map((b, i) => (
        <group key={`b${i}`}>
          <primitive object={b.orb.mesh} />
          <primitive object={b.ring.mesh} />
        </group>
      ))}
      {hazardVis.map((o, i) => (
        <primitive key={i} object={o.mesh} />
      ))}
    </>
  )
}
