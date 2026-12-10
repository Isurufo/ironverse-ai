import { HOLOGRAM_CONFIG as C } from '@/config/gestures'
import { distAspect } from '@/modes/combat/collision'
import type { HandSide } from '@/types/tracking'

export type HoloKind = 'cube' | 'ico' | 'octa'

export interface Holo {
  id: number
  kind: HoloKind
  /** Display space (0..1). */
  x: number
  y: number
  scale: number
  /** Screen-plane rotation, radians. */
  rot: number
  /** Grab radius at scale 1 (default: config baseRadius). Long objects, like the weapon, need more. */
  radius?: number
}

/** What the field needs from a hand each frame; null = hand not tracked. */
export interface HoloHand {
  pinching: boolean
  /** Midpoint between thumb and index tips, display space. */
  point: { x: number; y: number }
  /** Hand roll in the screen plane (wrist → middle knuckle), radians. */
  roll: number
}

const SIDES: HandSide[] = ['Left', 'Right']
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

interface Base {
  offX: number
  offY: number
  roll0: number
  rot0: number
  dist0: number
  ang0: number
  scale0: number
  /** How many hands were driving the object when this baseline was taken. */
  n: number
}

/**
 * Pinch-to-manipulate holograms. One pinching hand moves and twists an object; a second hand
 * pinching the same object switches to two-hand mode: spread/close = resize, turning the
 * hands around each other = rotate. Pure logic: no rendering, no engine coupling.
 */
export class HologramField {
  objects: Holo[] = [
    { id: 1, kind: 'cube', x: 0.25, y: 0.35, scale: 1, rot: 0 },
    { id: 2, kind: 'ico', x: 0.5, y: 0.3, scale: 1, rot: 0 },
    { id: 3, kind: 'octa', x: 0.75, y: 0.35, scale: 1, rot: 0 },
  ]
  private held: Record<HandSide, Holo | null> = { Left: null, Right: null }
  private wasPinching: Record<HandSide, boolean> = { Left: false, Right: false }
  private lostAt: Record<HandSide, number | null> = { Left: null, Right: null }
  private base = new Map<number, Base>()

  /** Which side(s) currently hold this object (for highlighting). */
  holders(o: Holo): HandSide[] {
    return SIDES.filter((s) => this.held[s] === o)
  }

  release(): void {
    this.held = { Left: null, Right: null }
    this.wasPinching = { Left: false, Right: false }
    this.lostAt = { Left: null, Right: null }
  }

  update(
    hands: Record<HandSide, HoloHand | null>,
    blocked: boolean,
    now: number,
    aspect: number,
  ): void {
    for (const s of SIDES) {
      const h = hands[s]
      if (!h || blocked) {
        this.dropHand(s)
        continue
      }
      if (h.pinching) {
        this.lostAt[s] = null
        if (!this.wasPinching[s] && !this.held[s]) this.tryGrab(s, h, hands, aspect)
        this.wasPinching[s] = true
      } else {
        this.wasPinching[s] = false
        if (this.held[s]) {
          this.lostAt[s] ??= now
          if (now - this.lostAt[s]! > C.releaseGraceMs) this.dropHand(s)
        }
      }
    }
    for (const o of new Set(SIDES.map((s) => this.held[s]).filter((o): o is Holo => !!o))) {
      this.drive(o, hands, aspect)
    }
  }

  private dropHand(s: HandSide): void {
    const o = this.held[s]
    this.held[s] = null
    this.wasPinching[s] = false
    this.lostAt[s] = null
    // The remaining hand (if any) keeps the object: re-capture its baselines so nothing jumps.
    if (o) this.base.delete(o.id)
  }

  private tryGrab(
    s: HandSide,
    h: HoloHand,
    hands: Record<HandSide, HoloHand | null>,
    aspect: number,
  ): void {
    let best: Holo | null = null
    let bestD = Infinity
    for (const o of this.objects) {
      const d = distAspect(h.point.x, h.point.y, o.x, o.y, aspect)
      if (d <= (o.radius ?? C.baseRadius) * o.scale + C.grabMargin && d < bestD) {
        best = o
        bestD = d
      }
    }
    if (!best) return
    this.held[s] = best
    this.base.delete(best.id) // force baseline capture for the new holder count
    void hands
  }

  private drive(o: Holo, hands: Record<HandSide, HoloHand | null>, aspect: number): void {
    const holders = this.holders(o)
    // Only hands that are actually pinching drive the object; during a flicker it just freezes.
    const pts = holders.map((s) => hands[s]!).filter((h) => h.pinching)
    if (pts.length === 0) return
    if (this.base.get(o.id)?.n !== pts.length) this.captureBase(o, pts, aspect)
    const b = this.base.get(o.id)!

    if (pts.length === 1) {
      const h = pts[0]!
      o.x = h.point.x - b.offX
      o.y = h.point.y - b.offY
      o.rot = b.rot0 + wrap(h.roll - b.roll0)
    } else {
      const [p, q] = pts as [HoloHand, HoloHand]
      o.x = (p.point.x + q.point.x) / 2
      o.y = (p.point.y + q.point.y) / 2
      const d = distAspect(p.point.x, p.point.y, q.point.x, q.point.y, aspect)
      o.scale = Math.min(C.maxScale, Math.max(C.minScale, b.scale0 * (d / Math.max(b.dist0, 1e-3))))
      o.rot = b.rot0 + wrap(this.angle(p, q, aspect) - b.ang0)
    }
  }

  private captureBase(o: Holo, pts: HoloHand[], aspect: number): void {
    const p = pts[0]!
    const q = pts[1]
    this.base.set(o.id, {
      offX: p.point.x - o.x,
      offY: p.point.y - o.y,
      roll0: p.roll,
      rot0: o.rot,
      dist0: q ? distAspect(p.point.x, p.point.y, q.point.x, q.point.y, aspect) : 1,
      ang0: q ? this.angle(p, q, aspect) : 0,
      scale0: o.scale,
      n: pts.length,
    })
  }

  private angle(p: HoloHand, q: HoloHand, aspect: number): number {
    return Math.atan2(q.point.y - p.point.y, (q.point.x - p.point.x) * aspect)
  }
}
