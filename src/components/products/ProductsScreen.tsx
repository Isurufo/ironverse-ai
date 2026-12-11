import { useEffect, useMemo, useRef, useState } from 'react'
import { COMPANY, FEATURES_PER_PAGE, PRODUCTS, type Product } from '@/config/products'
import { useSwipeNav } from '@/hooks/useSwipeNav'
import { useApp } from '@/stores/app'
import { useAssistant } from '@/stores/assistant'
import { Demo } from './demos'
import { HoloStage, type HoloItem, type PointerState } from './HoloStage'

type View =
  | { kind: 'hub' }
  | { kind: 'contact' }
  | { kind: 'product'; product: Product; tab: 'about' | 'demo' }

const keyOf = (v: View) => (v.kind === 'product' ? v.product.id : v.kind)

function Btn({
  children,
  onClick,
  pressed,
  testId,
  cyan,
}: {
  children: React.ReactNode
  onClick: () => void
  pressed?: boolean
  testId?: string
  /** The "ask NOVA" accent, so it reads as a different kind of action from the tabs. */
  cyan?: boolean
}) {
  return (
    <button
      data-gesture-target
      data-testid={testId}
      className={cyan ? 'pbtn cyan' : 'pbtn'}
      aria-pressed={pressed}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

/** Hub: one stack per product (main screenshot in front), or a drawn logo card without screens. */
const HUB_ITEMS: HoloItem[] = PRODUCTS.map((p) => ({
  key: p.id,
  images: p.screens.map((s) => s.src),
  card: { logo: p.logo, logoBg: p.logoBg, name: p.name, tag: p.tag, line: p.audience },
}))

/** Product page: each screen on its own, or the logo card alone. */
const screenItems = (p: Product): HoloItem[] =>
  p.screens.length
    ? p.screens.map((s) => ({ key: s.src, images: [s.src] }))
    : [HUB_ITEMS.find((h) => h.key === p.id)!]

const PAGER_ICON = { prev: 'M15 18l-6-6 6-6', next: 'M9 18l6-6-6-6' }

/** About tab: page 1 is the overview, then the features a few at a time (the panel never scrolls). */
function About({ p }: { p: Product }) {
  const [page, setPage] = useState(0)
  const pages = 1 + Math.ceil(p.features.length / FEATURES_PER_PAGE)
  const shown = p.features.slice((page - 1) * FEATURES_PER_PAGE, page * FEATURES_PER_PAGE)
  const pager = (dir: keyof typeof PAGER_ICON) => {
    const to = page + (dir === 'next' ? 1 : -1)
    const off = to < 0 || to >= pages
    return (
      <button
        data-gesture-target
        className="stage-btn"
        aria-label={dir === 'next' ? 'Next page' : 'Previous page'}
        disabled={off}
        style={{ opacity: off ? 0.3 : 1 }}
        onClick={() => setPage(to)}
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d={PAGER_ICON[dir]} />
        </svg>
      </button>
    )
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col text-xl">
      <div className="min-h-0 flex-1 space-y-3">
        {page === 0 ? (
          <>
            <p>{p.purpose}</p>
            <p className="text-[var(--muted)]">
              <b className="text-[var(--ink)]">For:</b> {p.audience}
            </p>
            {p.reference && <p className="text-base text-[var(--muted)]">Used by: {p.reference}</p>}
            {p.url && <p className="text-base text-[var(--muted)]">Web: {p.url}</p>}
          </>
        ) : (
          <ul className="space-y-3">
            {shown.map((f) => (
              <li
                key={f.title}
                className="flex gap-3 rounded-xl border border-white/10 bg-white/[0.035] p-4"
              >
                <span className="mt-2 h-3 w-3 flex-none rounded-full bg-arc shadow-[0_0_12px_var(--color-arc)]" />
                <span>
                  <b className="block">{f.title}</b>
                  <span className="text-[var(--muted)]">{f.text}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex flex-none items-center justify-between pt-3">
        {pager('prev')}
        <span className="text-base font-semibold text-[var(--muted)]">
          {page + 1} / {pages}
        </span>
        {pager('next')}
      </div>
    </div>
  )
}

function ProductPanel({
  view,
  go,
}: {
  view: Extract<View, { kind: 'product' }>
  go: (v: View) => void
}) {
  const { product: p, tab } = view
  return (
    <section className="holo-panel" key={p.id} aria-live="polite">
      <div className="flex items-center gap-4">
        <img
          src={p.logo}
          alt={`${p.name} logo`}
          style={{ background: p.logoBg }}
          className="h-16 w-16 rounded-2xl object-contain"
          draggable={false}
        />
        <div>
          <h2 className="font-display text-3xl font-extrabold">{p.name}</h2>
          <span className="mt-1.5 inline-flex h-7 items-center rounded-full border border-gold/45 bg-gold/10 px-3 font-mono text-xs tracking-[0.14em] text-[#fcd34d]">
            {p.tag}
          </span>
        </div>
      </div>
      <div className="my-3 flex flex-none flex-wrap gap-3">
        <Btn pressed={tab === 'about'} onClick={() => go({ ...view, tab: 'about' })}>
          About
        </Btn>
        <Btn
          pressed={tab === 'demo'}
          testId="try-demo"
          onClick={() => go({ ...view, tab: 'demo' })}
        >
          Try the demo
        </Btn>
        <Btn
          cyan
          testId="ask-nova"
          onClick={() => void useAssistant.getState().openWith(`Tell me about ${p.name}`)}
        >
          Ask NOVA
        </Btn>
      </div>
      {tab === 'about' ? <About p={p} /> : <Demo id={p.id} />}
    </section>
  )
}

function Contact() {
  return (
    <section className="holo-panel holo-panel--center">
      <h2 className="font-display text-3xl font-extrabold">Contact FocalID</h2>
      <p className="mb-5 mt-2 text-xl text-[var(--muted)]">
        Scan the code to save our details, or talk to the team at the stand.
      </p>
      <div className="grid grid-cols-[13rem_1fr] items-start gap-8 text-xl">
        <img
          src={COMPANY.qr}
          alt="QR code for focalid.tech"
          className="w-full rounded-xl bg-white p-3"
          draggable={false}
        />
        <dl className="space-y-2">
          {(
            [
              ['WEB', 'focalid.tech'],
              ['EMAIL', COMPANY.email],
              ['PHONE', COMPANY.phone],
              ['WHATSAPP', COMPANY.whatsapp],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="rounded-xl border border-white/10 bg-white/[0.035] px-4 py-2">
              <dt className="k text-arc">{k}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
          <dt className="k pt-2 text-gold">OFFICES</dt>
          {COMPANY.offices.map((o) => (
            <dd
              key={o}
              className="rounded-xl border border-white/10 bg-white/[0.035] px-4 py-2 text-lg"
            >
              {o}
            </dd>
          ))}
        </dl>
      </div>
    </section>
  )
}

/** Adult-facing section: FocalID products as a hologram gallery, with info, demos and contact. */
export function ProductsScreen() {
  const setMode = useApp((s) => s.setMode)
  // Browser-style history: pages push, in-page tab changes replace the current entry.
  const [nav, setNav] = useState<{ stack: View[]; i: number }>({ stack: [{ kind: 'hub' }], i: 0 })
  const view = nav.stack[nav.i]!
  const push = (v: View) =>
    setNav((n) => ({ stack: [...n.stack.slice(0, n.i + 1), v], i: n.i + 1 }))
  const replace = (v: View) =>
    setNav((n) => ({ ...n, stack: n.stack.map((x, k) => (k === n.i ? v : x)) }))
  const back = () => (nav.i === 0 ? setMode('menu') : setNav((n) => ({ ...n, i: n.i - 1 })))
  const forward = () => setNav((n) => ({ ...n, i: Math.min(n.stack.length - 1, n.i + 1) }))
  useSwipeNav(back, forward)

  // Centred item per page, so going back returns to the product you came from.
  const viewKey = keyOf(view)
  const [targets, setTargets] = useState<Record<string, number>>({ hub: 1 })
  const target = targets[viewKey] ?? 0
  const setTarget = (i: number) => setTargets((t) => ({ ...t, [viewKey]: i }))

  // NOVA's "Show me": open that product, with the hub centred on it for the way back.
  const focus = useApp((s) => s.productFocus)
  useEffect(() => {
    if (!focus) return
    const i = PRODUCTS.findIndex((p) => p.id === focus)
    setTargets((t) => ({ ...t, hub: i }))
    setNav({
      stack: [{ kind: 'hub' }, { kind: 'product', product: PRODUCTS[i]!, tab: 'about' }],
      i: 1,
    })
    useApp.getState().showProduct(null)
  }, [focus])
  const [held, setHeld] = useState(false)
  const hits = useRef<(HTMLElement | null)[]>([])
  const pointer = useRef<PointerState>({ x: 0.5, holding: -1 })

  const product = view.kind === 'product' ? view.product : null
  const items = useMemo(
    () => (view.kind === 'hub' ? HUB_ITEMS : product ? screenItems(product) : []),
    [view.kind, product],
  )
  const centre = view.kind === 'hub' ? PRODUCTS[target] : null
  const screen = product?.screens[target]

  return (
    <div
      className="holo absolute inset-0 z-20 overflow-hidden"
      data-testid="products"
      onPointerMove={(e) => (pointer.current.x = e.clientX / window.innerWidth)}
      onPointerUp={() => (pointer.current.holding = -1)}
      onPointerLeave={() => (pointer.current.holding = -1)}
    >
      <HoloStage
        viewKey={viewKey}
        items={items}
        target={target}
        stack={view.kind === 'hub'}
        side={view.kind === 'product'}
        hits={hits}
        pointer={pointer}
        onHold={setHeld}
      />

      {/* Invisible buttons that follow the floating items (positioned by HoloStage each frame). */}
      {items.map((it, i) => {
        const hub = view.kind === 'hub'
        const name = hub ? PRODUCTS[i]!.name : (product?.screens[i]?.caption ?? product?.name)
        const isCentre = i === target
        return (
          <button
            key={`${viewKey}-${it.key}`}
            ref={(el) => {
              hits.current[i] = el
            }}
            className="holo-hit"
            // Nearer the centre = drawn in front, so it wins where hit boxes overlap.
            style={{ zIndex: 10 - Math.abs(i - target) }}
            data-testid={hub ? `product-${PRODUCTS[i]!.id}` : `screen-${i}`}
            aria-label={
              hub
                ? isCentre
                  ? `Open ${name}`
                  : `Show ${name}`
                : isCentre
                  ? `Hold: ${name}`
                  : `Show: ${name}`
            }
            // The centre screen on a product page is held by pinching, not dwell-clicked.
            data-gesture-target={hub || !isCentre ? '' : undefined}
            onPointerDown={() => {
              if (!hub && isCentre) pointer.current.holding = i
            }}
            onClick={() => {
              if (!isCentre) return setTarget(i)
              if (hub) push({ kind: 'product', product: PRODUCTS[i]!, tab: 'about' })
            }}
          />
        )
      })}

      <header className="absolute inset-x-[2.5vw] top-[3vh] flex items-start justify-between gap-6">
        <div>
          <div className="text-base text-[var(--muted)]">
            Menu / FocalID products
            {product && <span className="text-[var(--ink)]"> / {product.name}</span>}
            {view.kind === 'contact' && <span className="text-[var(--ink)]"> / Contact</span>}
          </div>
          <h1 className="mt-1 text-4xl font-extrabold tracking-tight">
            {product ? product.name : view.kind === 'contact' ? 'Contact FocalID' : 'Our products'}
          </h1>
          {view.kind === 'hub' && (
            <p className="mt-1 text-lg text-[var(--muted)]">{COMPANY.facts.join('  ·  ')}</p>
          )}
        </div>
        <div className="flex gap-3">
          {view.kind !== 'contact' && (
            <Btn onClick={() => push({ kind: 'contact' })}>Contact us</Btn>
          )}
          <Btn testId="products-back" onClick={back}>
            {nav.i === 0 ? 'Menu' : view.kind === 'product' ? '‹ All products' : 'Back'}
          </Btn>
        </div>
      </header>

      {centre && (
        <>
          {(
            [
              ['left-[6vw]', -1, 'Previous product', 'M15 18l-6-6 6-6'],
              ['right-[6vw]', 1, 'Next product', 'M9 18l6-6-6-6'],
            ] as const
          ).map(([pos, d, label, path]) => (
            <button
              key={label}
              data-gesture-target
              className={`stage-arrow ${pos}`}
              aria-label={label}
              onClick={() => setTarget((target + d + PRODUCTS.length) % PRODUCTS.length)}
            >
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d={path} />
              </svg>
            </button>
          ))}
          <div className="stage-pill">
            <img src={centre.logo} alt="" style={{ background: centre.logoBg }} draggable={false} />
            <b>{centre.name}</b>
            <span className="sep" />
            <span className="count">
              {centre.screens.length
                ? `${centre.screens.length} screen${centre.screens.length > 1 ? 's' : ''}`
                : 'Logo card'}
            </span>
            <button
              data-gesture-target
              className="stage-btn"
              aria-label={`View ${centre.name}`}
              onClick={() => push({ kind: 'product', product: centre, tab: 'about' })}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
              </svg>
            </button>
          </div>
          <div className="stage-dots" aria-hidden="true">
            {PRODUCTS.map((p, i) => (
              <i key={p.id} data-on={i === target ? '' : undefined} />
            ))}
          </div>
        </>
      )}

      {view.kind === 'product' && <ProductPanel view={view} go={replace} />}
      {view.kind === 'contact' && <Contact />}

      <div
        className={`holo-caption ${view.kind === 'product' ? 'holo-caption--side' : ''} ${centre ? 'holo-caption--hub' : ''}`}
      >
        {centre && <span>{centre.tag} · point and pinch to open</span>}
        {product && (
          <>
            <b>{product.name}</b>
            <span>
              {screen?.caption ?? product.audience}
              {product.screens.length > 1 ? ` · ${target + 1} / ${product.screens.length}` : ''}
              {held ? <i> · Holding</i> : ' · pinch and hold to grab'}
            </span>
          </>
        )}
        <small>
          Swipe your open hand right to go back
          {nav.i < nav.stack.length - 1 ? ', left to go forward' : ''}
        </small>
      </div>
    </div>
  )
}
