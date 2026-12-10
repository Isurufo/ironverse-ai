import { Component, type ReactNode } from 'react'

interface State {
  error: Error | null
}

interface Props {
  children: ReactNode
  label: string
  /** One line telling the operator what to try. */
  hint?: string
  /** Try again by itself after this many ms. A browser GPU restart takes a few seconds, then WebGL works again. */
  autoRetryMs?: number
}

/** Catches render-time failures (notably missing WebGL) and shows an operator-readable screen. */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null }
  private timer: ReturnType<typeof setTimeout> | undefined

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  // Runs on every caught error, so a retry that fails again schedules the next one.
  override componentDidCatch(): void {
    if (this.props.autoRetryMs) this.timer = setTimeout(this.retry, this.props.autoRetryMs)
  }

  override componentWillUnmount(): void {
    clearTimeout(this.timer)
  }

  private retry = (): void => {
    clearTimeout(this.timer)
    this.setState({ error: null })
  }

  override render() {
    if (!this.state.error) return this.props.children
    const { label, hint, autoRetryMs } = this.props
    return (
      <div
        className="absolute inset-0 z-50 grid place-items-center bg-void text-center"
        data-testid="error-screen"
      >
        <div className="max-w-xl space-y-4 p-6">
          <div className="text-3xl font-black tracking-widest text-ember">{label}</div>
          <p className="text-sm text-white/70">{this.state.error.message}</p>
          {hint && <p className="text-base text-white/85">{hint}</p>}
          {autoRetryMs && (
            <p className="k">Trying again automatically every {Math.round(autoRetryMs / 1000)} s</p>
          )}
          <button className="hud-btn mx-auto !min-w-0" onClick={this.retry}>
            RETRY
          </button>
        </div>
      </div>
    )
  }
}
