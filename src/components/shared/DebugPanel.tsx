import { useEffect, useState } from 'react'
import { runtime } from '@/core/tracking/runtime'
import { isSimulating, setSimulation, sim, type SimPose } from '@/core/tracking/simulatedHands'

const POSES: SimPose[] = ['off', 'open', 'fist', 'sideways', 'pinch']

function PoseSelect({ side }: { side: 'left' | 'right' }) {
  const [v, setV] = useState<SimPose>(sim[side])
  return (
    <label className="flex items-center justify-between gap-2">
      {side}
      <select
        data-testid={`sim-${side}`}
        className="bg-black/60 px-1"
        value={v}
        onChange={(e) => {
          sim[side] = e.target.value as SimPose
          setV(sim[side])
        }}
      >
        {POSES.map((p) => (
          <option key={p}>{p}</option>
        ))}
      </select>
    </label>
  )
}

/** Developer panel: drive synthetic hands and watch engine state. Shown in dev or with ?debug=1. */
export function DebugPanel() {
  const [, tick] = useState(0)
  const [simOn, setSimOn] = useState(isSimulating())
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 120)
    const move = (e: MouseEvent) => {
      if (!sim.followMouse) return
      sim.x = e.clientX / window.innerWidth
      sim.y = e.clientY / window.innerHeight
    }
    window.addEventListener('mousemove', move)
    return () => {
      clearInterval(id)
      window.removeEventListener('mousemove', move)
    }
  }, [])
  const s = runtime.engine.snapshot
  return (
    <div
      data-testid="debug-panel"
      className="absolute bottom-3 left-3 z-50 w-64 space-y-1 rounded border border-arc/40 bg-black/70 p-3 font-mono text-[11px] text-arc"
    >
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          data-testid="sim-toggle"
          checked={simOn}
          onChange={(e) => {
            setSimulation(e.target.checked)
            setSimOn(e.target.checked)
          }}
        />
        simulate hands (mouse moves them)
      </label>
      <PoseSelect side="left" />
      <PoseSelect side="right" />
      <label className="flex items-center justify-between gap-2">
        gap
        <input
          type="range"
          min={0.1}
          max={1.2}
          step={0.01}
          defaultValue={sim.separation}
          onChange={(e) => (sim.separation = +e.target.value)}
        />
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" onChange={(e) => (sim.crossed = e.target.checked)} /> crossed
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          defaultChecked
          onChange={(e) => (sim.followMouse = e.target.checked)}
        />{' '}
        follow mouse
      </label>
      <pre data-testid="engine-state" className="whitespace-pre-wrap text-[10px] text-white/80">
        {`poses L:${s.poses.Left} R:${s.poses.Right}
repulsor L:${s.repulsor.Left.phase} R:${s.repulsor.Right.phase}
charge L:${s.repulsor.Left.charge.toFixed(2)} R:${s.repulsor.Right.charge.toFixed(2)}
ball:${s.energyBall.phase} shield:${s.shield.phase}(${s.shield.energy.toFixed(2)}) wave:${s.shockwave.phase}
track ${runtime.stats.trackingFps.toFixed(0)}fps inf ${runtime.stats.inferenceMs.toFixed(1)}ms ${runtime.stats.delegate}`}
      </pre>
    </div>
  )
}
