import { runtime } from '@/core/tracking/runtime'
import { BARRELS, CELLS, CORES, deriveLoadout, MAX_SHOTS, type Build } from '@/config/weapon'
import { PART_ART } from '@/powers/weapon/parts'
import { useWeapon } from '@/stores/weapon'

const ROWS = [
  { slot: 'core', title: '1 · CORE', items: CORES },
  { slot: 'barrel', title: '2 · BARREL', items: BARRELS },
  { slot: 'cell', title: '3 · POWER CELL', items: CELLS },
] as const

function Bar({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="k w-14">{label}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
        <div
          className="h-full bg-arc transition-[width] duration-300"
          style={{
            width: `${Math.round(Math.min(1, value) * 100)}%`,
          }}
        />
      </div>
    </div>
  )
}

/** Fires one demo bolt from the bottom centre up at the hologram, using the equipped (or previewed) weapon. */
function testFire() {
  runtime.engine.bus.emit({
    type: 'repulsor-fire',
    side: 'Right',
    charge: 0.8,
    origin: { x: 0.5, y: 0.9 },
    aim: { x: 0.35, y: 0.3 },
    time: performance.now(),
  })
}

/** Weapon Lab: pick a core, barrel and power cell; the hologram and stats update as you choose. */
export function WeaponLab({ onBack }: { onBack: () => void }) {
  const build = useWeapon((s) => s.build)
  const active = useWeapon((s) => s.active)
  const setPart = useWeapon((s) => s.setPart)
  const equip = useWeapon((s) => s.equip)
  const resetView = useWeapon((s) => s.resetView)
  const preview = deriveLoadout(build)
  const equipped = active?.name === preview.name

  return (
    <div className="absolute inset-0 z-10" data-testid="weapon-lab">
      <div className="absolute left-6 top-5">
        <div className="k !text-arc">AI lab · module 02</div>
        <h1 className="mt-1 font-display text-3xl font-bold">Weapon lab</h1>
      </div>
      <div className="absolute bottom-8 left-6 max-w-[40vw] text-lg leading-snug text-label">
        Pinch the weapon to move it. Twist your hand to turn it. Pinch with both hands to make it
        bigger or smaller. Pick a core, barrel and power cell, then equip it: your repulsor shoots
        like this in Free Play and Combat.
      </div>
      <div className="absolute bottom-6 right-6 top-5 flex w-[36vw] min-w-[26rem] flex-col gap-2 overflow-y-auto panel p-4">
        {ROWS.map((r) => (
          <div key={r.slot}>
            <div className="mb-1 k !text-arc">{r.title}</div>
            <div className="grid grid-cols-3 gap-2">
              {Object.entries(r.items).map(([id, part]) => {
                const on = build[r.slot as keyof Build] === id
                return (
                  <button
                    key={id}
                    data-gesture-target
                    data-testid={`part-${id}`}
                    aria-pressed={on}
                    onClick={() => setPart(r.slot as 'core', id as Build['core'])}
                    className={`rounded-xl border px-2 py-1.5 text-center transition-colors ${on ? 'border-arc bg-arc/15 text-arc' : 'border-line bg-muted text-white/85 hover:border-arc'}`}
                  >
                    <img
                      src={`${import.meta.env.BASE_URL}art/weapons/${PART_ART[id as keyof typeof PART_ART]}`}
                      alt=""
                      className="mx-auto h-9 w-full object-contain"
                    />
                    <div className="mt-1 font-display text-[0.7rem] font-bold tracking-tight">
                      {part.name}
                    </div>
                    <div className="text-[0.9rem] leading-tight text-label">{part.blurb}</div>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
        <div className="mt-1 space-y-1 border-t border-arc/30 pt-2">
          <div
            className="font-display text-base font-bold tracking-tight text-white"
            data-testid="weapon-name"
          >
            {preview.name}
          </div>
          <Bar label="POWER" value={(preview.damage * preview.shots) / (2 * MAX_SHOTS) + 0.1} />
          <Bar label="SPEED" value={1 / preview.flightMult / 1.8} />
          <Bar label="AREA" value={preview.radius / 0.1} />
          <Bar label="BOLTS" value={preview.shots / MAX_SHOTS} />
        </div>
        <div className="mt-auto flex gap-2 pt-2">
          <button
            data-gesture-target
            data-testid="weapon-test"
            className="hud-btn flex-1 justify-center !border-ember !px-3 !text-sm !text-[#ffb27a]"
            onClick={testFire}
          >
            Test fire
          </button>
          <button
            data-gesture-target
            data-testid="weapon-equip"
            className="hud-btn primary flex-1 justify-center !px-3 !text-sm"
            onClick={equip}
          >
            {equipped ? 'Equipped ✓' : 'Equip'}
          </button>
          <button
            data-gesture-target
            data-testid="weapon-reset-view"
            className="hud-btn flex-1 justify-center !px-3 !text-sm"
            onClick={resetView}
          >
            Reset view
          </button>
          <button
            data-gesture-target
            className="hud-btn flex-1 justify-center !px-3 !text-sm"
            onClick={onBack}
          >
            Back
          </button>
        </div>
      </div>
    </div>
  )
}
