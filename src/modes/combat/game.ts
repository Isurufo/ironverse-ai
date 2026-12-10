import { ENEMY_FIRE, PLAYER } from '@/config/combat'
import { circleHit, distAspect, ringSwept } from './collision'
import { Scoring } from './scoring'
import { Session } from './session'
import type { GameEvents, Hazard, Target, TargetKind } from './types'

const TARGETS: Record<TargetKind, { radius: number; hp: number; points: number; speed: number }> = {
  drone: { radius: 0.055, hp: 1, points: 100, speed: 0.22 },
  holo: { radius: 0.04, hp: 1, points: 200, speed: 0.36 },
  heavy: { radius: 0.095, hp: 2, points: 350, speed: 0.12 },
}

const PRACTICE_DIFFICULTY = 0.2

/** Difficulty 0..1 across the run: more targets, faster, more hazards. */
export const difficulty = (elapsed: number, total: number) =>
  Math.min(1, Math.max(0, elapsed / total))

export interface GameInput {
  aspect: number
  shield: { active: boolean; x: number; y: number; radius: number }
}

/**
 * Combat Challenge rules. Pure logic with an injected RNG and no rendering: the renderer and
 * HUD only read `targets`, `hazards`, `scoring` and `session`.
 */
export class CombatGame {
  readonly session = new Session()
  readonly scoring = new Scoring()
  targets: Target[] = []
  hazards: Hazard[] = []
  events: GameEvents = {}
  /** Energy lost to hazards that landed (cosmetic HUD meter, refills slowly). */
  hits = 0
  health: number = PLAYER.maxHealth
  /** Free Play dummies: endless, gentle, no enemy fire, the clock never runs out. */
  practice = false
  private nextId = 1
  private spawnTimer = 0
  private elapsed = 0

  constructor(
    private readonly rng: () => number = Math.random,
    private readonly playS = 45,
  ) {
    this.session.onPhase = (p) => {
      if (p === 'playing') this.beginRound()
      this.events.onPhase?.(p)
    }
  }

  private beginRound(): void {
    this.targets = []
    this.hazards = []
    this.scoring.reset()
    this.hits = 0
    this.health = PLAYER.maxHealth
    this.elapsed = 0
    this.spawnTimer = 0.2
  }

  reset(): void {
    this.practice = false
    this.session.abort()
    this.targets = []
    this.hazards = []
    this.scoring.reset()
  }

  get difficulty(): number {
    if (this.practice) return PRACTICE_DIFFICULTY
    return difficulty(this.elapsed, this.playS)
  }

  update(dt: number, input: GameInput): void {
    this.session.tick(dt)
    if (this.session.phase !== 'playing') return
    if (this.practice) this.session.remaining = this.playS
    this.elapsed += dt
    this.scoring.tick(dt)
    const d = this.difficulty

    this.spawnTimer -= dt
    const maxTargets = 3 + Math.round(d * 4)
    if (this.spawnTimer <= 0 && this.targets.length < maxTargets) {
      this.spawnTarget(d)
      this.spawnTimer = 1.1 - d * 0.6
    }
    if (!this.practice && this.elapsed >= ENEMY_FIRE.startS) {
      for (const t of [...this.targets]) this.tickFire(t, dt)
    }

    for (const t of this.targets) this.moveTarget(t, dt, input.aspect)
    for (const t of this.targets) t.hitAge += dt
    this.updateHazards(dt, input)
  }

  /** A projectile landed at (x,y). `kind` decides area. */
  handleImpact(
    x: number,
    y: number,
    kind: 'repulsor' | 'ball' | 'shockwave',
    power: number,
    aspect: number,
    shot?: { damage: number; radius: number },
  ): void {
    if (this.session.phase !== 'playing' || kind === 'shockwave') return
    const radius = kind === 'ball' ? 0.13 + power * 0.08 : (shot?.radius ?? 0.035)
    const damage = kind === 'ball' ? 2 : (shot?.damage ?? 1)
    let any = false
    for (const t of [...this.targets]) {
      if (circleHit(x, y, radius, t.x, t.y, t.radius, aspect)) {
        any = true
        this.damage(t, damage)
        if (kind === 'repulsor') break // single shot: one target only (nearest-first would need sort; first overlap is fine at this scale)
      }
    }
    for (const h of [...this.hazards]) {
      if (circleHit(x, y, radius, h.x, h.y, h.radius, aspect)) {
        any = true
        this.hazards = this.hazards.filter((o) => o !== h)
        this.scoring.award(50)
        this.events.onHazardDestroyed?.(h)
      }
    }
    if (!any) {
      this.scoring.breakCombo()
      this.events.onMiss?.()
    }
  }

  /** Shockwave front moved from r0 to r1 this frame: damage everything it crossed. */
  handleShockwave(ox: number, oy: number, r0: number, r1: number, aspect: number): void {
    if (this.session.phase !== 'playing') return
    for (const t of [...this.targets]) {
      if (ringSwept(ox, oy, r0, r1, t.x, t.y, t.radius, aspect)) this.damage(t, 2)
    }
    for (const h of [...this.hazards]) {
      if (ringSwept(ox, oy, r0, r1, h.x, h.y, h.radius, aspect)) {
        this.hazards = this.hazards.filter((o) => o !== h)
        this.scoring.award(50)
        this.events.onHazardDestroyed?.(h)
      }
    }
  }

  private damage(t: Target, amount: number): void {
    t.hp -= amount
    t.hitAge = 0
    if (t.hp > 0) {
      this.events.onTargetHit?.(t)
      return
    }
    this.targets = this.targets.filter((o) => o !== t)
    this.health = Math.min(PLAYER.maxHealth, this.health + PLAYER.regenOnKill)
    const gained = this.scoring.award(t.points)
    this.events.onTargetDestroyed?.(t, gained)
  }

  private spawnTarget(d: number): void {
    const r = this.rng()
    const kind: TargetKind = r < 0.15 + d * 0.15 ? 'heavy' : r < 0.5 ? 'holo' : 'drone'
    const c = TARGETS[kind]
    const pattern = (['sine', 'orbit', 'drift'] as const)[Math.floor(this.rng() * 3)]!
    const baseX = 0.2 + this.rng() * 0.6
    const baseY = 0.2 + this.rng() * 0.45
    this.targets.push({
      id: this.nextId++,
      kind,
      x: baseX,
      y: baseY,
      radius: c.radius,
      hp: c.hp,
      maxHp: c.hp,
      points: c.points,
      baseX,
      baseY,
      phase: this.rng() * Math.PI * 2,
      speed: c.speed * (1 + d * 0.9),
      pattern,
      dir: this.rng() < 0.5 ? 1 : -1,
      hitAge: 10,
      fireIn: this.fireDelay(kind),
    })
  }

  private moveTarget(t: Target, dt: number, aspect: number): void {
    t.phase += t.speed * dt * 2.2 * t.dir
    // Targets stay inside a safe margin so they are always reachable by hand.
    const ax = (0.18 / aspect) * 1.7
    if (t.pattern === 'sine') {
      t.x = t.baseX + Math.sin(t.phase) * ax * 1.4
      t.y = t.baseY + Math.sin(t.phase * 2) * 0.06
    } else if (t.pattern === 'orbit') {
      t.x = t.baseX + Math.cos(t.phase) * ax
      t.y = t.baseY + Math.sin(t.phase) * 0.12
    } else {
      t.baseX += (t.dir * t.speed * dt * 0.5) / aspect
      if (t.baseX < 0.12 || t.baseX > 0.88) t.dir = (t.dir * -1) as 1 | -1
      t.x = t.baseX
      t.y = t.baseY + Math.sin(t.phase) * 0.04
    }
    t.x = Math.min(0.92, Math.max(0.08, t.x))
    t.y = Math.min(0.85, Math.max(0.1, t.y))
  }

  /** Seconds until the next shot for this kind; holo targets never fire. */
  private fireDelay(kind: TargetKind): number {
    if (kind === 'holo') return Infinity
    const [lo, hi] = ENEMY_FIRE[kind].everyS
    return (lo + this.rng() * (hi - lo)) * (1 - this.difficulty * ENEMY_FIRE.fasterBy)
  }

  /** True while the enemy is about to fire: the renderer flashes it as a warning. */
  isWarning(t: Target): boolean {
    return this.elapsed >= ENEMY_FIRE.startS && t.fireIn < ENEMY_FIRE.warnS
  }

  private tickFire(t: Target, dt: number): void {
    t.fireIn -= dt
    if (t.fireIn > 0) return
    if (this.hazards.length >= ENEMY_FIRE.maxOrbs) {
      t.fireIn = 0.5 // retry shortly instead of stacking orbs
      return
    }
    const tx = 0.4 + this.rng() * 0.2
    const ty = 0.55 + this.rng() * 0.15
    const speed = ENEMY_FIRE.speed + this.difficulty * ENEMY_FIRE.speedGain
    const len = Math.hypot(tx - t.x, ty - t.y) || 1
    const h: Hazard = {
      id: this.nextId++,
      x: t.x,
      y: t.y,
      vx: ((tx - t.x) / len) * speed,
      vy: ((ty - t.y) / len) * speed,
      radius: 0.04,
      tx,
      ty,
      damage: ENEMY_FIRE[t.kind === 'heavy' ? 'heavy' : 'drone'].damage,
    }
    this.hazards.push(h)
    t.fireIn = this.fireDelay(t.kind)
    this.events.onEnemyFire?.(t, h)
  }

  private updateHazards(dt: number, input: GameInput): void {
    for (const h of [...this.hazards]) {
      h.x += h.vx * dt
      h.y += h.vy * dt
      const s = input.shield
      if (s.active && distAspect(h.x, h.y, s.x, s.y, input.aspect) <= s.radius + h.radius) {
        this.hazards = this.hazards.filter((o) => o !== h)
        this.scoring.award(75)
        this.events.onHazardBlocked?.(h)
        continue
      }
      if (distAspect(h.x, h.y, h.tx, h.ty, input.aspect) < 0.03) {
        this.hazards = this.hazards.filter((o) => o !== h)
        this.hits++
        this.health = Math.max(0, this.health - h.damage)
        this.scoring.breakCombo()
        this.events.onHazardLanded?.(h)
        if (this.health <= 0) {
          this.hazards = []
          this.session.finish()
          return
        }
      }
    }
  }
}
