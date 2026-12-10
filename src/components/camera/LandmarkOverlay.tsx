import { useEffect, useRef } from 'react'
import { HAND_CONNECTIONS } from '@/config/landmarks'
import { runtime } from '@/core/tracking/runtime'
import type { HandFrame } from '@/types/tracking'

const COLORS = { Left: '#38e8ff', Right: '#ffc247' } as const

function draw(
  ctx: CanvasRenderingContext2D,
  hand: HandFrame,
  w: number,
  h: number,
  reactor: boolean,
) {
  const c = COLORS[hand.side]
  if (reactor) {
    // Arc-reactor glow in the palm: stands in for the hand when the camera picture is hidden.
    const px = hand.palmCenter.x * w
    const py = hand.palmCenter.y * h
    const r = hand.handSize * h * 0.45
    const g = ctx.createRadialGradient(px, py, 0, px, py, r)
    g.addColorStop(0, 'rgba(255,255,255,0.95)')
    g.addColorStop(0.3, 'rgba(56,232,255,0.7)')
    g.addColorStop(1, 'rgba(56,232,255,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(px, py, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.strokeStyle = c
  ctx.fillStyle = c
  ctx.lineWidth = 2
  ctx.shadowColor = c
  ctx.shadowBlur = 10
  ctx.beginPath()
  for (const [a, b] of HAND_CONNECTIONS) {
    const p = hand.landmarks[a]!
    const q = hand.landmarks[b]!
    ctx.moveTo(p.x * w, p.y * h)
    ctx.lineTo(q.x * w, q.y * h)
  }
  ctx.stroke()
  for (const p of hand.landmarks) {
    ctx.beginPath()
    ctx.arc(p.x * w, p.y * h, 3.5, 0, Math.PI * 2)
    ctx.fill()
  }
  // Palm center
  ctx.beginPath()
  ctx.arc(hand.palmCenter.x * w, hand.palmCenter.y * h, 8, 0, Math.PI * 2)
  ctx.stroke()
}

/** 2D skeleton overlay. Reads tracking data straight from the runtime each animation frame. */
export function LandmarkOverlay({ reactor = false }: { reactor?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    let id = 0
    const loop = () => {
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      ctx.clearRect(0, 0, w, h)
      const f = runtime.frame
      if (f.left) draw(ctx, f.left, w, h, reactor)
      if (f.right) draw(ctx, f.right, w, h, reactor)
      id = requestAnimationFrame(loop)
    }
    id = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(id)
  }, [])
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" />
}
