import { useState, type ReactNode } from 'react'
import type { ProductId } from '@/config/products'

function Btn({
  children,
  onClick,
  pressed,
}: {
  children: ReactNode
  onClick: () => void
  pressed?: boolean
}) {
  return (
    <button data-gesture-target className="pbtn" aria-pressed={pressed} onClick={onClick}>
      {children}
    </button>
  )
}

const Card = ({
  children,
  tone = 'arc',
}: {
  children: ReactNode
  tone?: 'arc' | 'gold' | 'ok'
}) => (
  <div
    className={`card p-3.5 text-lg text-[var(--ink)] ${tone === 'gold' ? '!border-[var(--orange)]' : tone === 'ok' ? '!border-[var(--sky)] !bg-[var(--blue-soft)]' : ''}`}
  >
    {children}
  </div>
)

const Sample = () => (
  <p className="text-sm font-semibold text-[var(--muted)]">Sample data for demonstration</p>
)
const rs = (n: number) => `Rs ${n.toLocaleString('en-US')}`

/** AXIS HRM: approve leave, then see the payslip. */
function AxisDemo() {
  const [reqs, setReqs] = useState([
    { who: 'Nimali P.', what: '2 days annual leave', state: 'pending' },
    { who: 'Kasun R.', what: '1 day medical leave', state: 'pending' },
    { who: 'Dilini S.', what: '3 days annual leave', state: 'pending' },
  ])
  const decide = (i: number, state: string) =>
    setReqs((r) => r.map((x, j) => (j === i ? { ...x, state } : x)))
  const done = reqs.every((r) => r.state !== 'pending')
  const basic = 100000
  return (
    <div className="space-y-3">
      {!done && (
        <p className="text-lg font-bold text-[var(--blue)]">LEAVE REQUESTS: APPROVE OR DECLINE</p>
      )}
      {reqs.map((r, i) => (
        <Card
          key={r.who}
          tone={r.state === 'approved' ? 'ok' : r.state === 'declined' ? 'gold' : 'arc'}
        >
          <div className="flex items-center justify-between gap-4">
            <span>
              {r.who} · {r.what}
            </span>
            {r.state === 'pending' ? (
              <span className="flex gap-3">
                <Btn onClick={() => decide(i, 'approved')}>APPROVE</Btn>
                <Btn onClick={() => decide(i, 'declined')}>DECLINE</Btn>
              </span>
            ) : (
              <span className="font-bold text-[var(--orange-ink)]">{r.state.toUpperCase()}</span>
            )}
          </div>
        </Card>
      ))}
      {done && (
        <Card tone="ok">
          <div className="text-lg font-bold text-[var(--blue)]">PAYSLIP READY</div>
          <div className="mt-2 grid grid-cols-2 gap-x-8 text-base">
            <span>Basic salary</span>
            <span className="text-right">{rs(basic)}</span>
            <span>EPF employee (8%)</span>
            <span className="text-right">- {rs(basic * 0.08)}</span>
            <span>EPF employer (12%)</span>
            <span className="text-right">{rs(basic * 0.12)}</span>
            <span>ETF employer (3%)</span>
            <span className="text-right">{rs(basic * 0.03)}</span>
          </div>
        </Card>
      )}
      <Sample />
    </div>
  )
}

const LOAN_STEPS = [
  { t: 'Member onboarded', d: 'KYC documents captured and verified.' },
  { t: 'Loan application', d: 'Group loan requested at the centre meeting.' },
  { t: 'Multi-level approval', d: 'Branch manager, then head office approve.' },
  { t: 'Disbursed', d: 'Funds released; accounting entries post automatically.' },
  {
    t: 'Field collection',
    d: 'Officer collects offline; it syncs when signal returns, and an SMS reminder goes out.',
  },
]

/** Plonio: walk one loan through its life. */
function PlonioDemo() {
  const [step, setStep] = useState(0)
  return (
    <div className="space-y-3">
      <p className="text-lg font-bold text-[var(--blue)]">FOLLOW ONE LOAN</p>
      <ol className="flex gap-2">
        {LOAN_STEPS.map((s, i) => (
          <li
            key={s.t}
            className={`h-2 flex-1 rounded-full ${i <= step ? 'bg-[var(--orange)]' : 'bg-[var(--line)]'}`}
          />
        ))}
      </ol>
      <Card tone="gold">
        <div className="text-2xl font-extrabold text-[var(--blue)]">
          {step + 1}. {LOAN_STEPS[step]!.t}
        </div>
        <p className="mt-2">{LOAN_STEPS[step]!.d}</p>
      </Card>
      <div className="flex gap-3">
        <Btn onClick={() => setStep((s) => Math.min(LOAN_STEPS.length - 1, s + 1))}>NEXT STEP</Btn>
        <Btn onClick={() => setStep(0)}>RESTART</Btn>
      </div>
    </div>
  )
}

const METHODS = ['Cash', 'Cheque', 'Bank transfer', 'LankaQR']

/** RepDesk: record a payment at a shop, see the receipt SMS and the balance drop. */
function RepdeskDemo() {
  const [owed, setOwed] = useState(45000)
  const [method, setMethod] = useState<string | null>(null)
  const [paid, setPaid] = useState<string | null>(null)
  return (
    <div className="space-y-3">
      <p className="text-lg font-bold text-[var(--blue)]">AT THE SHOP: COLLECT 20,000</p>
      <Card>
        <div>Perera Stores · outstanding credit</div>
        <div className="text-3xl font-extrabold text-[var(--blue)]">{rs(owed)}</div>
      </Card>
      <div className="flex flex-wrap gap-3">
        {METHODS.map((m) => (
          <Btn key={m} pressed={method === m} onClick={() => setMethod(m)}>
            {m.toUpperCase()}
          </Btn>
        ))}
      </div>
      <Btn
        onClick={() => {
          if (!method || owed < 20000) return
          setOwed((o) => o - 20000)
          setPaid(method)
        }}
      >
        RECORD PAYMENT<small>{method ? `via ${method}` : 'choose a method first'}</small>
      </Btn>
      {paid && (
        <Card tone="ok">
          <div className="text-sm font-bold text-[var(--blue)]">SMS TO THE SHOP</div>
          <p className="mt-1">
            Receipt: {rs(20000)} received via {paid}. Balance {rs(owed)}. Thank you.
          </p>
        </Card>
      )}
      <Sample />
    </div>
  )
}

const WORKERS = ['Team A', 'Team B']
const JOB_NAMES = ['Office clean · 9:00', 'Deep clean · 11:00', 'Window clean · 14:00']

/** NorthBeam: pick a job, assign it to a team, finish it with proof. */
function NorthbeamDemo() {
  const [jobs, setJobs] = useState(
    JOB_NAMES.map((name) => ({ name, team: null as string | null, done: false })),
  )
  const [sel, setSel] = useState<number | null>(null)
  const assign = (team: string) => {
    if (sel === null) return
    setJobs((j) => j.map((x, i) => (i === sel ? { ...x, team } : x)))
    setSel(null)
  }
  return (
    <div className="space-y-2">
      <p className="text-lg font-bold text-[var(--blue)]">PICK A JOB, THEN A TEAM</p>
      {jobs.map((j, i) => (
        <Card key={j.name} tone={j.done ? 'ok' : 'arc'}>
          <div className="flex items-center justify-between gap-4">
            <span>
              {j.name} ·{' '}
              <span className="font-bold text-[var(--orange-ink)]">{j.team ?? 'unassigned'}</span>
            </span>
            {!j.team && (
              <Btn pressed={sel === i} onClick={() => setSel(i)}>
                SELECT
              </Btn>
            )}
            {j.team && !j.done && (
              <Btn
                onClick={() =>
                  setJobs((x) => x.map((y, k) => (k === i ? { ...y, done: true } : y)))
                }
              >
                MARK DONE
              </Btn>
            )}
            {j.done && (
              <span className="font-bold text-[var(--blue)]">PROOF: PHOTO ✓ · LOCATION ✓</span>
            )}
          </div>
        </Card>
      ))}
      <div className="flex gap-3">
        {WORKERS.map((w) => (
          <Btn key={w} onClick={() => assign(w)}>
            {w.toUpperCase()}
            <small>{sel === null ? 'select a job first' : 'assign here'}</small>
          </Btn>
        ))}
      </div>
      <Sample />
    </div>
  )
}

export function Demo({ id }: { id: ProductId }) {
  if (id === 'axis-hrm') return <AxisDemo />
  if (id === 'plonio') return <PlonioDemo />
  if (id === 'repdesk') return <RepdeskDemo />
  return <NorthbeamDemo />
}
