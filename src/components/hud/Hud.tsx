import { useState } from 'react'
import { HUD_WARN, PLAYER } from '@/config/combat'
import { Training } from './Training'
import { useApp } from '@/stores/app'
import { useHud } from '@/stores/hud'
import { boardFor, useLeaderboard } from '@/stores/leaderboard'
import { useWeapon } from '@/stores/weapon'

/** Flat HUD meter: mono label and value over a 10 px bar. */
function Meter({
  label,
  pct,
  color = '#38e8ff',
  alert = false,
  testId,
}: {
  label: string
  pct: number
  color?: string
  alert?: boolean
  testId?: string
}) {
  return (
    <div data-testid={testId}>
      <div className="flex justify-between">
        <span className="k">{label}</span>
        <span className={`font-tech text-sm font-bold tabular-nums ${alert ? 'text-ember' : ''}`}>
          {Math.round(pct)}%
        </span>
      </div>
      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${alert ? 'pulse' : ''}`}
          style={{ width: `${pct}%`, background: alert ? '#ff7a1a' : color }}
        />
      </div>
    </div>
  )
}

/** Bottom strip shared by Free Play and Combat: charge, active power, shield. */
function Footer({ inset = false }: { inset?: boolean }) {
  const { activePower, charge, shieldEnergy, hint, hands } = useHud()
  const weapon = useWeapon((s) => s.active)
  return (
    <div
      className={`absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-6 bg-gradient-to-t from-void/80 to-transparent pt-16 ${inset ? 'px-[9%] pb-[11%]' : 'px-8 pb-5'}`}
    >
      <div className="panel w-60 px-4 py-3">
        <Meter label="Charge" pct={charge * 100} color="linear-gradient(90deg, #22d3ee, #fbbf24)" />
      </div>
      <div className="panel max-w-[40vw] px-6 py-3 text-center">
        <div className="k">Active power</div>
        <div className="font-display text-2xl font-bold tracking-tight text-gold">
          {activePower}
        </div>
        {weapon && <div className="k text-arc">{weapon.name}</div>}
        <div className={`mt-1 text-lg ${hands === 0 ? 'pulse text-ember' : 'text-label'}`}>
          {hint}
        </div>
      </div>
      <div className="panel w-60 px-4 py-3">
        <Meter label="Shield energy" pct={shieldEnergy * 100} />
      </div>
    </div>
  )
}

/** Gesture guide: the power in use lights up, so players learn by doing. */
const GUIDE = [
  { key: 'REPULSOR', name: 'REPULSOR', how: 'Open palm, fist to charge, open to fire' },
  { key: 'SHIELD', name: 'SHIELD', how: 'Cross your arms' },
  { key: 'BALL', name: 'ENERGY BALL', how: 'Palms facing each other' },
  { key: 'SHOCKWAVE', name: 'SHOCKWAVE', how: 'Both fists for 2 s, then open' },
  { key: 'HOLO', name: 'HOLOGRAMS', how: 'Pinch to grab and move' },
] as const

function activeGuideKey(power: string, hint: string): string {
  if (power.includes('REPULSOR')) return 'REPULSOR'
  if (power.includes('SHIELD')) return 'SHIELD'
  if (power.includes('BALL')) return 'BALL'
  if (power.includes('SHOCKWAVE') || power.includes('ULTIMATE')) return 'SHOCKWAVE'
  return hint.startsWith('MOVE TO DRAG') ? 'HOLO' : ''
}

function PowerGuide() {
  const power = useHud((s) => s.activePower)
  const hint = useHud((s) => s.hint)
  const active = activeGuideKey(power, hint)
  return (
    <ul
      className="panel absolute left-[9%] top-[24%] z-10 w-[20%] p-2 text-[0.8rem]"
      data-testid="power-guide"
    >
      {GUIDE.map((g) => (
        <li
          key={g.key}
          className={`border-b border-white/10 px-2 py-1.5 last:border-b-0 ${active === g.key ? 'bg-arc/10 text-arc shadow-[inset_2px_0_0_var(--color-arc)]' : 'text-white/80'}`}
        >
          <div className="flex items-center justify-between font-display text-[0.7rem] font-bold tracking-tight">
            {g.name}
            {active === g.key && <span className="k !text-status">Active</span>}
          </div>
          <div className="text-[0.95rem] leading-tight text-label">{g.how}</div>
        </li>
      ))}
    </ul>
  )
}

export function FreePlayHud() {
  const setMode = useApp((s) => s.setMode)
  // Every Free Play visit starts with training; finishing or skipping it shows the power guide.
  const [training, setTraining] = useState(true)
  return (
    <>
      <div className="panel k absolute left-[9%] top-[19%] z-10 flex items-center gap-2 !rounded-full px-3.5 py-1.5 !text-arc">
        <span className="h-1.5 w-1.5 rounded-full bg-status shadow-[0_0_8px_var(--color-status)]" />
        Free play · no timer
      </div>
      <button
        data-gesture-target
        className="hud-btn absolute! right-[9%] top-[7%] z-30 !min-h-14 !px-5 !text-sm"
        onClick={() => setMode('menu')}
      >
        MENU
      </button>
      {training ? <Training onFinish={() => setTraining(false)} /> : <PowerGuide />}
      <Footer inset />
    </>
  )
}

/** Red edge flash for ~0.4 s after the player is hit; keyed so every hit restarts it. */
function HurtFlash() {
  const hurtAt = useHud((s) => s.hurtAt)
  if (!hurtAt) return null
  return <div key={hurtAt} className="hurt-flash pointer-events-none absolute inset-0 z-20" />
}

/** Gauge geometry in the 1440×810 box the layer stretches over. Each arc follows the visor's curved edge and runs bottom to top. */
const ARC = { left: 'M104 544Q56 380 104 216', right: 'M1336 544Q1384 380 1336 216' } as const
const SEGMENTS = '4 1.2' // dash pattern over pathLength 100: about 19 segments

/** One segmented arc: a dim track, then the lit segments revealed by a mask whose dash length is the percentage. */
function Arc({
  side,
  pct,
  color,
  alert = false,
}: {
  side: 'left' | 'right'
  pct: number
  color: string
  alert?: boolean
}) {
  const id = `cmb-mask-${side}`
  const d = ARC[side]
  const lit = Math.max(0, Math.min(100, pct))
  return (
    <>
      <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="1440" height="810">
        <path
          d={d}
          pathLength={100}
          fill="none"
          stroke="#fff"
          strokeWidth={16}
          style={{ strokeDasharray: `${lit} 100`, transition: 'stroke-dasharray 0.3s' }}
        />
      </mask>
      <path
        d={d}
        pathLength={100}
        fill="none"
        stroke="#1b2b3a"
        strokeWidth={11}
        strokeDasharray={SEGMENTS}
      />
      <g
        className={alert ? 'pulse' : undefined}
        style={{ filter: `drop-shadow(0 0 7px ${color})` }}
      >
        <g mask={`url(#${id})`}>
          <path
            d={d}
            pathLength={100}
            fill="none"
            stroke={color}
            strokeWidth={11}
            strokeDasharray={SEGMENTS}
          />
        </g>
      </g>
    </>
  )
}

/** Active power with the charge bar built in, low in the middle but above the visor's dashboard piece. */
function PowerTag() {
  const { activePower, charge, hint, hands } = useHud()
  const weapon = useWeapon((s) => s.active)
  const pct = Math.round(charge * 100)
  return (
    <div className="cmb-ch cmb-power" data-hot>
      <div className="cmb-pad">
        <div className="cmb-row">
          <span className="cmb-k !text-gold">Active power</span>
          <span className="cmb-k">
            Charge <b className="text-arc">{pct}%</b>
          </span>
        </div>
        <div className="cmb-title">
          {activePower}
          {weapon && <span className="cmb-k !text-arc">{weapon.name}</span>}
        </div>
        <div className={`cmb-hint ${hands === 0 ? 'pulse !text-ember' : ''}`}>{hint}</div>
        <div className="cmb-bar">
          <i style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  )
}

/**
 * Combat HUD ("Edge gauges"): score and time float in the top corners, armour and shield are curved
 * gauges on the visor's edge, one power tag sits low in the middle. The whole layer fills the screen
 * like the stretched visor art, and every size uses `cqw` of that layer, so nothing can drift apart
 * the way mixed width-% and height-% did. The front view stays clear.
 */
export function CombatHud() {
  const { score, timeLeft, phase, combo, multiplier, health, shieldEnergy } = useHud()
  const armour = Math.round((health / PLAYER.maxHealth) * 100)
  const shield = Math.round(shieldEnergy * 100)
  const lowArmour = armour <= HUD_WARN.armourPct
  const hot = phase === 'playing' && timeLeft <= HUD_WARN.timeS
  return (
    <>
      <div className="cmb">
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 1440 810"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <Arc
            side="left"
            pct={armour}
            color={lowArmour ? '#fb923c' : '#4ade80'}
            alert={lowArmour}
          />
          <Arc side="right" pct={shield} color="#22d3ee" />
        </svg>
        <div className="cmb-corner left-[9.4%]">
          <div className="cmb-k">Score</div>
          <div className="cmb-num">{score.toLocaleString('en-US')}</div>
          <div className="cmb-ch cmb-combo" data-hot={multiplier > 1 ? '' : undefined}>
            <div className="cmb-row">
              <span className="cmb-k !text-[#fcd34d]">Combo {combo}</span>
              <span className="cmb-mult">×{multiplier}</span>
            </div>
          </div>
        </div>
        <div className="cmb-corner right-[9.4%] items-end text-right">
          <div className="cmb-k">{phase === 'countdown' ? 'Get ready' : 'Time'}</div>
          <div className="cmb-num" data-hot={hot ? '' : undefined}>
            {Math.ceil(timeLeft)}
          </div>
          <div className="cmb-k">seconds left</div>
        </div>
        <div className="cmb-g left-[8.6%]">
          <span className="cmb-k">Armour</span>
          <b
            data-testid="health"
            className={`cmb-val ${lowArmour ? '!text-ember' : '!text-status'}`}
          >
            {armour}%
          </b>
        </div>
        <div className="cmb-g right-[8.6%] items-end">
          <span className="cmb-k">Shield</span>
          <b className="cmb-val !text-arc">{shield}%</b>
        </div>
        <PowerTag />
      </div>
      {phase === 'countdown' && (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
          <span className="font-display text-[14rem] font-bold text-white [text-shadow:0_0_40px_rgba(56,232,255,0.5)]">
            {Math.ceil(timeLeft)}
          </span>
        </div>
      )}
      <HurtFlash />
      {phase === 'results' && <Results />}
    </>
  )
}

function Results() {
  const { score, lastRank, player, timeLeft, health, roundS } = useHud()
  const setMode = useApp((s) => s.setMode)
  const entries = useLeaderboard((s) => s.entries)
  const top = boardFor(entries, roundS).slice(0, 8) // only runs of the same length are comparable
  const lost = health <= 0
  return (
    <div className="menu-bg absolute inset-0 z-30" data-testid="results">
      <div className="absolute left-[7vw] top-[11vh] w-[42vw] max-w-[640px]">
        <div className={`k ${lost ? '!text-[#ff9a9a]' : '!text-status'}`}>
          ● Debrief · combat challenge
        </div>
        <h1 className="mt-4 font-display text-[clamp(2.5rem,4vw,3.5rem)] font-bold leading-tight">
          {lost ? (
            <span className="text-[#ff6b6b]">System offline</span>
          ) : (
            <>
              Mission
              <br />
              <span className="text-arc">complete</span>
            </>
          )}
        </h1>
        <div className="panel mt-9 px-5 py-4">
          <div className="k">Final score</div>
          <div className="font-tech text-6xl font-bold tabular-nums [text-shadow:0_0_28px_rgba(34,211,238,0.35)]">
            {score}
          </div>
        </div>
        <div className="mt-6 flex items-center gap-4 rounded-2xl border border-gold/70 bg-[linear-gradient(180deg,rgba(251,191,36,0.16),rgba(251,191,36,0.06))] px-5 py-4 shadow-[0_0_28px_rgba(251,191,36,0.14)]">
          <div className="font-tech text-2xl font-bold text-gold">Player {player}</div>
          {lastRank ? (
            <div className="ml-auto text-lg text-label">Rank #{lastRank} today</div>
          ) : null}
        </div>
        <div className="mt-9 flex items-center gap-4">
          <button
            data-gesture-target
            data-testid="results-menu"
            className="hud-btn primary !min-h-20 !px-9"
            onClick={() => setMode('menu')}
          >
            Main menu
          </button>
          <span className="k">Returning to menu in {Math.ceil(timeLeft)}</span>
        </div>
      </div>

      <section
        aria-label="Leaderboard"
        className="panel absolute right-[7vw] top-[11vh] w-[34vw] max-w-[480px]"
      >
        <div className="flex items-center justify-between border-b border-glass-edge px-4 py-3.5">
          <span className="font-display text-base font-bold">
            Today&apos;s top 8 · {roundS} s round
          </span>
          <span className="k">Anonymous</span>
        </div>
        <ol className="font-mono text-base">
          {top.map((e, i) => {
            const me = e.player === player && e.score === score
            return (
              <li
                key={`${e.player}-${i}`}
                className={`grid h-12 grid-cols-[3.5rem_1fr_auto] items-center border-b border-white/10 px-4 last:border-b-0 ${me ? 'bg-gold/15 text-gold shadow-[inset_2px_0_0_var(--color-gold)]' : i < 3 ? 'text-ink' : 'text-label'}`}
              >
                <span>{String(i + 1).padStart(2, '0')}</span>
                <span>
                  PLAYER {e.player}
                  {me ? ' · you' : ''}
                </span>
                <span className="tabular-nums">{e.score}</span>
              </li>
            )
          })}
        </ol>
      </section>
    </div>
  )
}
