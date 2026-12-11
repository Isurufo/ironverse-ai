/** Reports configured Gemini availability. Upstream failures are handled by the live session. */
export async function novaStatus(): Promise<{ online: boolean; live: boolean }> {
  try {
    const r = await fetch('/api/health', { signal: AbortSignal.timeout(3000) })
    const body = (await r.json()) as { ok?: unknown; live?: unknown }
    const online = r.ok && body.ok === true && body.live === true
    return { online, live: online }
  } catch {
    return { online: false, live: false }
  }
}
