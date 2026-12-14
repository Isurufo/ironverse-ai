import { useState } from 'react'
import { COMPANY, PRODUCTS } from '@/config/products'
import { useAssistant } from '@/stores/assistant'
import { Demo } from './demos'
import { Dwell, Hud, Icon, parseFact, vars, type View } from './parts'

type ProductView = Extract<View, { kind: 'product' }>

/**
 * One product: module rail on the left, screenshot + feature stepper (or the live demo) in the
 * middle, and a dossier with the "Try the demo" and "Ask NOVA" actions on the right.
 * Mount it with `key={product.id}` so the screen and feature positions reset per product.
 */
export function ProductPage({
  view,
  setTab,
  pick,
  back,
}: {
  view: ProductView
  setTab: (tab: ProductView['tab']) => void
  pick: (i: number) => void
  back: () => void
}) {
  const { product: p, tab } = view
  const [fi, setFi] = useState(0)
  const [si, setSi] = useState(0)
  const shot = p.screens[si]
  const f = p.features[fi]!
  const last = Math.max(1, p.features.length - 1)

  return (
    <div className="po-layer" style={vars({ '--acc': p.accent })}>
      <nav className="po-railw po-rise" aria-label="Products">
        <button
          data-gesture-target
          data-testid="products-back"
          className="po-rail back"
          aria-label="Back to all products"
          onClick={back}
        >
          <Icon name="back" size={30} />
          <b>All products</b>
          <Dwell />
        </button>
        {PRODUCTS.map((t, i) => (
          <button
            key={t.id}
            data-gesture-target
            data-testid={`rail-${t.id}`}
            className={`po-rail ${t.id === p.id ? 'on' : ''}`}
            style={vars({ '--acc': t.accent })}
            aria-current={t.id === p.id}
            onClick={() => pick(i)}
          >
            <span className="rl" style={{ background: t.logoBg }}>
              <img src={t.logo} alt="" draggable={false} />
            </span>
            <span>
              <em>0{i + 1}</em>
              <b>{t.name}</b>
            </span>
            <Dwell />
          </button>
        ))}
      </nav>

      {tab === 'about' ? (
        <div className="po-main po-rise">
          <div className="po-frame">
            <i className="c tl" />
            <i className="c tr" />
            <i className="c bl" />
            <i className="c br" />
            <div className="img">
              {shot ? (
                <>
                  <img key={shot.src} className="big" src={shot.src} alt={shot.caption} draggable={false} />
                  <div className="scan" />
                  <div className="sweepbar" />
                  <div className="tagl">
                    Screen {si + 1} / {p.screens.length}
                  </div>
                  {p.screens.length > 1 && (
                    <div className="chips">
                      {p.screens.map((s, i) => (
                        <button
                          key={s.src}
                          data-gesture-target
                          data-testid={`screen-${i}`}
                          className={`po-chip ${i === si ? 'on' : ''}`}
                          aria-label={`Show: ${s.caption}`}
                          aria-pressed={i === si}
                          onClick={() => setSi(i)}
                        >
                          Screen {i + 1}
                          <Dwell />
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="stage">
                    <img src={p.logo} alt={`${p.name} logo`} style={{ background: p.logoBg }} />
                  </div>
                  <div className="tagl">{p.tag}</div>
                </>
              )}
            </div>
          </div>
          <p className="po-cap">{shot?.caption ?? p.audience}</p>

          <div className="po-stp">
            <i className="fill" style={{ width: `calc((100% - 174px) * ${fi / last})` }} />
            {p.features.map((ft, i) => (
              <button
                key={ft.title}
                data-gesture-target
                data-testid={`feature-${i}`}
                className={`po-sn ${i === fi ? 'on' : i < fi ? 'done' : ''}`}
                aria-current={i === fi}
                onClick={() => setFi(i)}
              >
                <b>
                  {i + 1}
                  <Dwell />
                </b>
                <span>{ft.title}</span>
              </button>
            ))}
          </div>
          <div className="po-fp" aria-live="polite">
            <div className="bn">0{fi + 1}</div>
            <div>
              <div className="t">{f.title}</div>
              <p>{f.text}</p>
            </div>
          </div>
        </div>
      ) : (
        <Hud className="po-demo-frame po-rise">
          <div className="po-demo">
            <Demo id={p.id} />
          </div>
        </Hud>
      )}

      <Hud className="po-dossier po-rise" inner={{ padding: 32 }}>
        <div className="po-dhead">
          <span className="logo" style={{ background: p.logoBg }}>
            <img src={p.logo} alt={`${p.name} logo`} draggable={false} />
          </span>
          <div>
            <h2>{p.name}</h2>
            <div className="tag">{p.tag}</div>
            <div className="url">{p.url ?? `${p.name} by FocalID`}</div>
          </div>
        </div>
        <p className="po-purpose">{p.purpose}</p>
        <p className="po-meta">
          <b className="po-k">For</b>
          {p.audience}
        </p>
        {p.reference && (
          <p className="po-meta">
            <b className="po-k">Used by</b>
            {p.reference}
          </p>
        )}
        <div className="po-actions">
          <button
            data-gesture-target
            data-testid="try-demo"
            className="po-btn pri"
            aria-pressed={tab === 'demo'}
            onClick={() => setTab(tab === 'demo' ? 'about' : 'demo')}
          >
            <Icon name={tab === 'demo' ? 'back' : 'play'} size={28} />
            {tab === 'demo' ? 'Back to overview' : 'Try the demo'}
            <Dwell />
          </button>
          <button
            data-gesture-target
            data-testid="ask-nova"
            className="po-btn nova"
            onClick={() => void useAssistant.getState().openWith(`Tell me about ${p.name}`)}
          >
            <Icon name="spark" size={28} />
            Ask NOVA
            <Dwell />
          </button>
        </div>
        <div className="po-dfacts">
          {COMPANY.facts.map((t) => {
            const fact = parseFact(t)
            return fact ? (
              <div key={t}>
                <div className="n">
                  {fact.n}
                  {fact.plus && '+'}
                </div>
                <div className="l">{fact.label}</div>
              </div>
            ) : null
          })}
        </div>
      </Hud>
    </div>
  )
}
