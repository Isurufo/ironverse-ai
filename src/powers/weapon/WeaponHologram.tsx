import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { displayToWorld } from '@/core/tracking/coords'
import { runtime } from '@/core/tracking/runtime'
import { fx } from '@/effects/fx'
import { HologramField, type HoloHand } from '@/powers/hologram/hologramField'
import { toHoloHand } from '@/powers/hologram/HologramScene'
import { useWeapon } from '@/stores/weapon'
import type { HandSide } from '@/types/tracking'
import { buildWeapon, disposeWeapon } from './parts'

/** World size of one part unit; stage height = 1, so a ~3.5 unit weapon spans about 0.8 of it. */
const SCALE = 0.24
/** Start position (display space, left of the part picker) and grab radius in stage heights. */
const HOME = { x: 0.33, y: 0.46, radius: 0.28 }
const SIDES: HandSide[] = ['Left', 'Right']

const home = () => ({ id: 1, kind: 'cube' as const, ...HOME, scale: 1, rot: 0 })

/**
 * The weapon being built, as a wireframe hologram. Pinch to grab and drag it, twist the hand to
 * rotate it, pinch with both hands to resize it. When nobody holds it, it sways gently.
 */
export function WeaponHologram() {
  const holder = useRef<THREE.Group>(null)
  const build = useWeapon((s) => s.build)
  const viewResets = useWeapon((s) => s.viewResets)
  const field = useMemo(() => {
    const f = new HologramField()
    f.objects = [home()]
    return f
  }, [])
  const sway = useRef(0)

  useEffect(() => {
    field.objects = [home()]
    field.release()
  }, [field, viewResets])

  useEffect(() => {
    const dbg = (window as unknown as { __ironverse?: Record<string, unknown> }).__ironverse
    if (dbg) dbg.weaponHolo = field
    return () => field.release()
  }, [field])

  useEffect(() => {
    const h = holder.current!
    const w = buildWeapon(build)
    h.add(w)
    return () => {
      h.remove(w)
      disposeWeapon(w)
    }
  }, [build])

  useFrame(({ clock }, dt) => {
    const h = holder.current
    if (!h) return
    const a = runtime.aspect
    const snap = runtime.engine.snapshot
    const hands = { Left: null, Right: null } as Record<HandSide, HoloHand | null>
    for (const s of SIDES) {
      hands[s] = toHoloHand(
        s === 'Left' ? runtime.frame.left : runtime.frame.right,
        snap.poses[s] === 'PINCH',
        a,
      )
    }
    field.update(hands, false, performance.now(), a)

    const o = field.objects[0]!
    const held = field.holders(o).length > 0
    if (!held) sway.current += Math.min(dt, 0.1)
    const t = clock.elapsedTime
    const [x, y] = displayToWorld(o.x, o.y, a)
    h.position.set(x, y + (held ? 0 : Math.sin(t * 1.4) * 0.008), 0)
    h.scale.setScalar(SCALE * o.scale)
    h.rotation.set(0.22, Math.sin(sway.current * 0.5) * 0.5, -o.rot)

    if (held && fx.particles && Math.random() < 0.6) {
      fx.particles.spawn({
        x: x + (Math.random() - 0.5) * 0.5,
        y: y + (Math.random() - 0.5) * 0.15,
        vy: 0.08,
        life: 0.5,
        size: 0.007,
        r: 1,
        g: 0.8,
        b: 0.3,
      })
    }
  })

  return <group ref={holder} scale={SCALE} />
}
