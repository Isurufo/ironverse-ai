import { useEffect, useState } from 'react'
import { COMPANY, PRODUCTS, PRODUCTS_STAGE } from '@/config/products'
import { useSwipeNav } from '@/hooks/useSwipeNav'
import { useApp } from '@/stores/app'
import { ProductPage } from './ProductPage'
import { ProductsHub } from './ProductsHub'
import { Hud, HudBtn, vars, type View } from './parts'

const fitScale = () =>
  Math.min(window.innerWidth / PRODUCTS_STAGE.w, window.innerHeight / PRODUCTS_STAGE.h)

/** The screen is drawn on a fixed 1920×1080 stage; this is the scale that fits it in the window. */
function useFitScale() {
  const [scale, setScale] = useState(fitScale)
  useEffect(() => {
    const onResize = () => setScale(fitScale())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return scale
}

const CONTACT_ROWS = [
  ['WEB', 'focalid.tech'],
  ['EMAIL', COMPANY.email],
  ['PHONE', COMPANY.phone],
  ['WHATSAPP', COMPANY.whatsapp],
] as const

function Contact() {
  return (
    <Hud className="po-contact po-rise" inner={{ padding: '36px 44px' }}>
      <div className="po-k">Get in touch</div>
      <h2>Contact FocalID</h2>
      <p className="lead">Scan the code to save our details, or talk to the team at the stand.</p>
      <div className="cols">
        <img src={COMPANY.qr} alt="QR code for focalid.tech" draggable={false} />
        <dl>
          {CONTACT_ROWS.map(([k, v]) => (
            <div key={k} className="row">
              <dt className="po-k">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
          <dt className="po-k gold">OFFICES</dt>
          {COMPANY.offices.map((o) => (
            <dd key={o} className="row office">
              {o}
            </dd>
          ))}
        </dl>
      </div>
    </Hud>
  )
}

/** Adult-facing section: FocalID products as an orbit of modules, with a dossier, demos and contact. */
export function ProductsScreen() {
  const setMode = useApp((s) => s.setMode)
  // Browser-style history: pages push, in-page changes replace the current entry.
  const [nav, setNav] = useState<{ stack: View[]; i: number }>({ stack: [{ kind: 'hub' }], i: 0 })
  const view = nav.stack[nav.i]!
  const push = (v: View) =>
    setNav((n) => ({ stack: [...n.stack.slice(0, n.i + 1), v], i: n.i + 1 }))
  const replace = (v: View) =>
    setNav((n) => ({ ...n, stack: n.stack.map((x, k) => (k === n.i ? v : x)) }))
  const back = () => (nav.i === 0 ? setMode('menu') : setNav((n) => ({ ...n, i: n.i - 1 })))
  const forward = () => setNav((n) => ({ ...n, i: Math.min(n.stack.length - 1, n.i + 1) }))
  useSwipeNav(back, forward)

  // The product the hub console shows. Opening a product sets it, so going back lands on that one.
  const [hot, setHot] = useState(0)
  const open = (i: number, how: 'push' | 'replace') => {
    setHot(i)
    const v: View = { kind: 'product', product: PRODUCTS[i]!, tab: 'about' }
    if (how === 'push') push(v)
    else replace(v)
  }

  // NOVA's "Show me": open that product, with the hub on it for the way back.
  const focus = useApp((s) => s.productFocus)
  useEffect(() => {
    if (!focus) return
    const i = PRODUCTS.findIndex((p) => p.id === focus)
    setHot(i)
    setNav({
      stack: [{ kind: 'hub' }, { kind: 'product', product: PRODUCTS[i]!, tab: 'about' }],
      i: 1,
    })
    useApp.getState().showProduct(null)
  }, [focus])

  const scale = useFitScale()
  const title =
    view.kind === 'product' ? view.product.name : view.kind === 'contact' ? 'Contact FocalID' : 'Our products'

  return (
    <div className="holo po absolute inset-0 z-20 overflow-hidden" data-testid="products">
      <div
        className="po-stage"
        style={vars({ width: PRODUCTS_STAGE.w, height: PRODUCTS_STAGE.h, '--ps': scale })}
      >
        <svg className="po-sv" viewBox="0 0 1920 1080" aria-hidden="true">
          <ellipse className="rg" cx="960" cy="520" rx="245" ry="116" />
          <ellipse className="rg" cx="960" cy="520" rx="420" ry="198" />
          <ellipse className="rg" cx="960" cy="520" rx="560" ry="264" />
          <ellipse className="rgd" cx="960" cy="520" rx="700" ry="330" />
          <path className="cross" d="M960 120V920M200 520H1720" />
        </svg>

        <header className="po-head">
          <div>
            <div className="po-k">FocalID // product modules</div>
            <h1>{title}</h1>
          </div>
          <div className="po-hbs">
            {view.kind === 'contact' ? (
              <HudBtn icon="back" testId="products-back" onClick={back}>
                Back
              </HudBtn>
            ) : (
              <HudBtn icon="mail" onClick={() => push({ kind: 'contact' })}>
                Contact us
              </HudBtn>
            )}
            <HudBtn icon="menu" testId="products-menu" onClick={() => setMode('menu')}>
              Menu
            </HudBtn>
          </div>
        </header>

        {view.kind === 'hub' && (
          <ProductsHub hot={hot} setHot={setHot} open={(i) => open(i, 'push')} />
        )}
        {view.kind === 'product' && (
          <ProductPage
            key={view.product.id}
            view={view}
            setTab={(tab) => replace({ ...view, tab })}
            pick={(i) => open(i, 'replace')}
            back={back}
          />
        )}
        {view.kind === 'contact' && <Contact />}
        {view.kind !== 'hub' && (
          <p className="po-hint">
            Swipe your open hand right to go back
            {nav.i < nav.stack.length - 1 ? ', left to go forward' : ''}
          </p>
        )}
      </div>
    </div>
  )
}
