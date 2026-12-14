import { useEffect, useRef } from 'react'
import { COMPANY, PRODUCTS } from '@/config/products'
import { Dwell, Hud, Icon, parseFact, vars } from './parts'

/** Node centre on the stage (px) and the beam that joins it to the console, one per product in order. */
const SLOTS = [
  { x: 387, y: 331, beam: 'M497 331C600 331 600 410 680 410' },
  { x: 1533, y: 331, beam: 'M1423 331C1320 331 1320 410 1240 410' },
  { x: 387, y: 709, beam: 'M497 709C600 709 600 640 680 640' },
  { x: 1533, y: 709, beam: 'M1423 709C1320 709 1320 640 1240 640' },
] as const
const NODE_RADIUS = 110

/** First sentence of the purpose: the console has room for about two lines. */
const firstSentence = (s: string) => {
  const i = s.indexOf('. ')
  return i < 0 ? s : s.slice(0, i + 1)
}

function Fact({ text }: { text: string }) {
  const f = parseFact(text)
  return (
    <Hud className="po-fact">
      {f ? (
        <>
          <span className="num" aria-hidden="true">
            <span className="po-tick" style={vars({ '--to': f.n })} />
            {f.plus && '+'}
          </span>
          <span className="sr-only">{text}</span>
          <span aria-hidden="true">{f.label}</span>
        </>
      ) : (
        text
      )}
    </Hud>
  )
}

/**
 * Hub: four product nodes orbit a HUD console. Pointing at a node (mouse, focus, or the gesture
 * cursor) makes it "hot", so the console shows that product; selecting it opens the product.
 */
export function ProductsHub({
  hot,
  setHot,
  open,
}: {
  hot: number
  setHot: (i: number) => void
  open: (i: number) => void
}) {
  const ref = useRef<HTMLDivElement>(null)

  // The gesture cursor has no pointer events: it only marks its target with `data-hover`.
  useEffect(() => {
    const root = ref.current
    if (!root) return
    const watch = new MutationObserver(() => {
      const node = root.querySelector<HTMLElement>('[data-node][data-hover]')
      if (node) setHot(Number(node.dataset.node))
    })
    watch.observe(root, { subtree: true, attributes: true, attributeFilter: ['data-hover'] })
    return () => watch.disconnect()
  }, [setHot])

  const p = PRODUCTS[hot]!
  return (
    <div ref={ref} className="po-layer" style={vars({ '--acc': p.accent })}>
      <div className="po-sweepw" aria-hidden="true">
        <div className="po-sweep" />
      </div>

      <svg className="po-sv" viewBox="0 0 1920 1080" aria-hidden="true">
        {SLOTS.map((s, i) => (
          <path
            key={s.beam}
            className={`po-bm ${i === hot ? 'on' : ''}`}
            style={vars({ '--acc': PRODUCTS[i]!.accent })}
            d={s.beam}
          />
        ))}
      </svg>
      <div className="po-layer" aria-hidden="true">
        <div key={hot} className="po-pulse" style={{ offsetPath: `path('${SLOTS[hot]!.beam}')` }} />
      </div>

      {PRODUCTS.map((pr, i) => (
        <button
          key={pr.id}
          data-gesture-target
          data-node={i}
          data-testid={`product-${pr.id}`}
          aria-label={`Open ${pr.name}`}
          className={`po-node ${i === hot ? 'hot' : ''}`}
          style={vars({
            left: SLOTS[i]!.x - NODE_RADIUS,
            top: SLOTS[i]!.y - NODE_RADIUS,
            '--acc': pr.accent,
          })}
          onPointerEnter={() => setHot(i)}
          onFocus={() => setHot(i)}
          onClick={() => open(i)}
        >
          <span className="norb">
            <i />
          </span>
          <svg className="nring" viewBox="0 0 220 220" aria-hidden="true">
            <circle className="base" cx="110" cy="110" r="102" />
            <circle className="prog" cx="110" cy="110" r="102" />
          </svg>
          <span className="nbg" />
          <span className="nlogo" style={{ background: pr.logoBg }}>
            <img src={pr.logo} alt="" draggable={false} />
          </span>
          <span className="nlabel">
            <b>{pr.name}</b>
            <em>{pr.tag}</em>
          </span>
        </button>
      ))}

      <Hud
        className="po-console"
        testId="hub-console"
        style={vars({ '--acc': p.accent })}
        inner={{ padding: '30px 32px' }}
      >
        <div key={hot} className="po-rise">
          <div className="po-k">
            Module 0{hot + 1} / 0{PRODUCTS.length}
          </div>
          <div className="cname">{p.name}</div>
          <div className="ctg">{p.tag}</div>
          <p className="csh">{firstSentence(p.purpose)}</p>
        </div>
        <button
          data-gesture-target
          data-testid="hub-open"
          className="po-open"
          onClick={() => open(hot)}
        >
          Open {p.name}
          <Icon name="arrow" size={28} />
          <Dwell />
        </button>
      </Hud>

      <div className="po-facts">
        {COMPANY.facts.map((f) => (
          <Fact key={f} text={f} />
        ))}
      </div>
    </div>
  )
}
