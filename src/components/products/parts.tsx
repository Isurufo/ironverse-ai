import type { CSSProperties, ReactNode } from 'react'
import type { Product } from '@/config/products'

export type View =
  | { kind: 'hub' }
  | { kind: 'contact' }
  | { kind: 'product'; product: Product; tab: 'about' | 'demo' }

/** Inline CSS custom properties (React's style type only knows real properties). */
export const vars = (v: Record<string, string | number>) => v as CSSProperties

/** "10+ years in the industry" → number, plus sign, label. Anything else returns null (show as text). */
export const parseFact = (text: string) => {
  const m = /^(\d+)(\+?)\s+(.+)$/.exec(text)
  return m ? { n: Number(m[1]), plus: m[2] === '+', label: m[3]! } : null
}

/** Dwell bar: the gesture cursor sets `--dwell` (0..1) on the hovered `[data-gesture-target]`. */
export const Dwell = () => <i className="po-dw" aria-hidden="true" />

/** Chamfered HUD frame (two clipped layers make the 1.5 px edge). */
export function Hud({
  children,
  className = '',
  style,
  inner,
  testId,
}: {
  children: ReactNode
  className?: string
  style?: CSSProperties
  inner?: CSSProperties
  testId?: string
}) {
  return (
    <div className={`po-hud ${className}`} style={style} data-testid={testId}>
      <div className="in" style={inner}>
        {children}
      </div>
    </div>
  )
}

const ICONS = {
  mail: <path d="M3 7l9 6 9-6M5 5h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2z" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  back: <path d="M15 5l-7 7 7 7" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  play: <path d="M8 5l11 7-11 7z" fill="currentColor" stroke="none" />,
  spark: (
    <>
      <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
      <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
    </>
  ),
} as const

export function Icon({ name, size }: { name: keyof typeof ICONS; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  )
}

/** Header-style chamfered button. */
export function HudBtn({
  children,
  onClick,
  testId,
  icon,
}: {
  children: ReactNode
  onClick: () => void
  testId?: string
  icon: keyof typeof ICONS
}) {
  return (
    <button data-gesture-target data-testid={testId} className="po-hb" onClick={onClick}>
      <Icon name={icon} />
      {children}
      <Dwell />
    </button>
  )
}
