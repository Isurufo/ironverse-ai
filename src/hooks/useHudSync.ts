import { useEffect } from 'react'
import { runtime } from '@/core/tracking/runtime'
import { useHud } from '@/stores/hud'

const MIN_SIZE = 0.1
const MAX_SIZE = 0.4

/** Projects engine state into the HUD store at 10 Hz (never per frame: that would re-render React). */
export function useHudSync(): void {
  useEffect(() => {
    const id = setInterval(() => {
      const s = runtime.engine.snapshot
      const f = runtime.frame
      // Demo hands from attract mode are not a player.
      const hands = (runtime.attract ? 0 : (f.left ? 1 : 0) + (f.right ? 1 : 0)) as 0 | 1 | 2
      const charge = Math.max(s.repulsor.Left.charge, s.repulsor.Right.charge)
      let power = '—'
      if (s.shockwave.phase === 'CHARGING') power = 'ULTIMATE · RELEASE BOTH HANDS'
      else if (s.shockwave.phase === 'RELEASE') power = 'SHOCKWAVE'
      else if (s.shield.phase === 'ACTIVE') power = 'ENERGY SHIELD'
      else if (s.energyBall.phase === 'ACTIVE') power = 'ENERGY BALL'
      else if (s.repulsor.Left.phase === 'CHARGING' || s.repulsor.Right.phase === 'CHARGING')
        power = 'REPULSOR · CHARGING'
      else if (s.repulsor.Left.phase === 'READY' || s.repulsor.Right.phase === 'READY')
        power = 'REPULSOR'

      const size = Math.max(f.left?.handSize ?? 0, f.right?.handSize ?? 0)
      let hint =
        'OPEN PALM → REPULSOR  ·  FIST → CHARGE  ·  OPEN → FIRE  ·  CROSS ARMS → SHIELD  ·  PALMS FACING → ENERGY BALL  ·  PINCH → HOLOGRAMS'
      if (hands === 0) hint = 'RAISE YOUR HAND'
      else if (size < MIN_SIZE) hint = 'MOVE A LITTLE CLOSER'
      else if (size > MAX_SIZE) hint = 'STEP BACK A LITTLE'
      else if (s.poses.Left === 'PINCH' || s.poses.Right === 'PINCH')
        hint = 'MOVE TO DRAG  ·  TWIST TO ROTATE  ·  PINCH WITH BOTH HANDS TO RESIZE'
      else if (s.energyBall.phase === 'ACTIVE')
        hint = 'MOVE HANDS APART / TOGETHER TO RESIZE  ·  CLENCH BOTH FISTS TO THROW'
      else if (power.startsWith('REPULSOR'))
        hint = 'MAKE A FIST TO CHARGE  ·  OPEN YOUR HAND TO FIRE'

      useHud.setState({ hands, activePower: power, charge, shieldEnergy: s.shield.energy, hint })
    }, 100)
    return () => clearInterval(id)
  }, [])
}
