import type { GestureEvent } from '@/types/gestures'

type Listener = (e: GestureEvent) => void

/** Tiny synchronous typed bus. Listeners are expected to be cheap; heavy work belongs in frame loops. */
export class GestureEventBus {
  private listeners = new Set<Listener>()

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  emit(e: GestureEvent): void {
    for (const fn of this.listeners) fn(e)
  }

  clear(): void {
    this.listeners.clear()
  }
}
