import { LIVE } from '@/config/voice'

/**
 * NOVA's live voice: one WebSocket to Gemini Live carries the visitor's microphone in and NOVA's
 * voice out. The API key never reaches the browser: /api/live-token gives a one-time token.
 * The microphone is read by an AudioWorklet (public/mic-worklet.js), sent straight on, and never
 * recorded or kept. Everything here is plain browser APIs, so it needs no library.
 */

const WORKLET_URL = `${import.meta.env.BASE_URL}mic-worklet.js`
const socketUrl = (token: string) =>
  `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.${LIVE.apiVersion}.GenerativeService.BidiGenerateContentConstrained?access_token=${token}`

export interface LiveGrant {
  token: string
  model: string
  /** NOVA's rules and the FocalID facts, written by the server (server/assist.mjs). */
  instruction: string
}

/** Why a session ended. 'tap' = we closed it on purpose. */
export type LiveEnd = 'tap' | 'silence' | 'limit' | 'error'

/** `unavailable`: no token or no connection (the caller may fall back). `blocked`: the mic was refused. */
export class LiveError extends Error {
  kind: 'unavailable' | 'blocked'
  constructor(kind: 'unavailable' | 'blocked') {
    super(kind)
    this.kind = kind
  }
}

/** The few fields of a Gemini Live server message that NOVA uses. */
export interface ServerMessage {
  setupComplete?: object
  serverContent?: {
    modelTurn?: { parts?: { inlineData?: { data?: string } }[] }
    inputTranscription?: { text?: string }
    outputTranscription?: { text?: string }
    interrupted?: boolean
    turnComplete?: boolean
  }
}

export interface LiveEvents {
  ready: boolean
  /** A piece of what the visitor said, as text. */
  user: string
  /** A piece of what NOVA is saying, as text. */
  nova: string
  /** Base64 16-bit PCM pieces of NOVA's voice. */
  audio: string[]
  interrupted: boolean
  turnEnd: boolean
}

export function readMessage(m: ServerMessage): LiveEvents {
  const c = m.serverContent
  return {
    ready: m.setupComplete !== undefined,
    user: c?.inputTranscription?.text ?? '',
    nova: c?.outputTranscription?.text ?? '',
    audio: (c?.modelTurn?.parts ?? []).flatMap((p) =>
      p.inlineData?.data ? [p.inlineData.data] : [],
    ),
    interrupted: c?.interrupted === true,
    turnEnd: c?.turnComplete === true,
  }
}

/** First message on the socket: which model, NOVA's rules, audio replies, and text of both sides. */
export const setupMessage = (g: LiveGrant) => ({
  setup: {
    model: `models/${g.model}`,
    generationConfig: { responseModalities: ['AUDIO'] },
    systemInstruction: { parts: [{ text: g.instruction }] },
    inputAudioTranscription: {},
    outputAudioTranscription: {},
  },
})

export const audioMessage = (data: string) => ({
  realtimeInput: { audio: { data, mimeType: `audio/pcm;rate=${LIVE.inRate}` } },
})

/** Base64 of little-endian 16-bit PCM -> floats in -1..1, ready for an AudioBuffer. */
export function pcmToFloat(b64: string): Float32Array<ArrayBuffer> {
  const bin = atob(b64)
  const out = new Float32Array(bin.length >> 1)
  for (let i = 0; i < out.length; i++) {
    const v = (((bin.charCodeAt(2 * i + 1) << 8) | bin.charCodeAt(2 * i)) << 16) >> 16 // sign-extend
    out[i] = v / 32768
  }
  return out
}

/** Loudness of one piece of microphone audio, 0..1. */
export function rms(pcm: Int16Array): number {
  if (pcm.length === 0) return 0
  let sum = 0
  for (const s of pcm) sum += s * s
  return Math.sqrt(sum / pcm.length) / 32768
}

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))

export interface LiveHandlers {
  /** The session is open: the visitor can talk. */
  onReady: () => void
  /** A piece of the visitor's words. */
  onUser: (piece: string) => void
  /** A piece of NOVA's words. */
  onNova: (piece: string) => void
  /** NOVA finished her answer. */
  onTurnEnd: () => void
  /** NOVA's voice started (true) or stopped (false) playing. */
  onSpeaking: (on: boolean) => void
  /** Someone spoke, or NOVA did: the visitor is still there. */
  onActivity: () => void
  /** The session is over and everything is released. */
  onEnd: (why: LiveEnd) => void
}

export interface LiveSession {
  /** Close the session now: mic off, socket closed, sound stopped. */
  stop: () => void
  /** Silence NOVA's voice without ending the session. */
  setMuted: (muted: boolean) => void
}

async function fetchGrant(): Promise<LiveGrant> {
  const r = await fetch('/api/live-token', { signal: AbortSignal.timeout(LIVE.tokenTimeoutMs) })
  const g = (await r.json()) as Partial<LiveGrant>
  if (!r.ok || !g.token || !g.model || !g.instruction) throw new Error('no token')
  return { token: g.token, model: g.model, instruction: g.instruction }
}

const getMic = () =>
  navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  })

/**
 * Starts a live voice session. Call it straight from the tap, so the browser allows sound.
 * Resolves once the microphone is open and the socket is connecting; `onReady` follows.
 * Rejects (with everything released) if there is no token or the mic is refused.
 */
export async function openLive(h: LiveHandlers): Promise<LiveSession> {
  const ctx = new AudioContext()
  void ctx.resume()
  const release = (s: MediaStream) => s.getTracks().forEach((t) => t.stop())
  // Ask for the token and the mic together, so the first words are not lost to a slow token.
  const micAsk = getMic()
  let grant: LiveGrant
  try {
    grant = await fetchGrant()
  } catch {
    void micAsk.then(release, () => undefined) // no session: whenever the mic opens, close it again
    void ctx.close()
    throw new LiveError('unavailable')
  }
  let stream: MediaStream
  try {
    stream = await micAsk
  } catch (e) {
    void ctx.close()
    const refused =
      e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'SecurityError')
    throw new LiveError(refused ? 'blocked' : 'unavailable')
  }
  try {
    await ctx.audioWorklet.addModule(WORKLET_URL)
  } catch {
    release(stream)
    void ctx.close()
    throw new LiveError('unavailable')
  }

  const chunkSamples = (LIVE.inRate * LIVE.chunkMs) / 1000
  const maxPreRoll = Math.ceil((LIVE.preRollS * 1000) / LIVE.chunkMs)
  const started = performance.now()
  let lastActivity = started
  let ready = false
  let ended = false
  let playNext = 0 // when the voice already queued will have finished (AudioContext time)
  const preRoll: string[] = []
  const playing = new Set<AudioBufferSourceNode>()

  // Microphone -> worklet -> a silent gain -> output. Some browsers only run a node that reaches the
  // output; gain 0 means nothing is heard.
  const node = new AudioWorkletNode(ctx, 'mic-capture', {
    processorOptions: { rate: LIVE.inRate, chunk: chunkSamples },
  })
  const source = ctx.createMediaStreamSource(stream)
  const quiet = ctx.createGain()
  quiet.gain.value = 0
  source.connect(node)
  node.connect(quiet)
  quiet.connect(ctx.destination)
  const voice = ctx.createGain() // NOVA's voice goes through here, so it can be muted
  voice.connect(ctx.destination)

  const ws = new WebSocket(socketUrl(grant.token))
  const send = (m: object) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m))
  }

  function end(why: LiveEnd): void {
    if (ended) return
    ended = true
    clearInterval(timer)
    node.port.onmessage = null
    ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null
    release(stream)
    source.disconnect()
    node.disconnect()
    playing.forEach((s) => s.stop())
    if (ws.readyState <= WebSocket.OPEN) ws.close(1000)
    void ctx.close()
    h.onSpeaking(false)
    h.onEnd(why)
  }

  const timer = setInterval(() => {
    const now = performance.now()
    if (!ready && now - started > LIVE.connectTimeoutMs) end('error')
    else if (now - started > LIVE.maxSessionS * 1000) end('limit')
    else if (ready && ctx.currentTime >= playNext && now - lastActivity > LIVE.silenceCloseS * 1000)
      end('silence')
  }, 1000)

  const play = (b64: string) => {
    const samples = pcmToFloat(b64)
    if (samples.length === 0) return
    const buf = ctx.createBuffer(1, samples.length, LIVE.outRate)
    buf.copyToChannel(samples, 0)
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.connect(voice)
    const wasQuiet = ctx.currentTime >= playNext
    const at = Math.max(playNext, ctx.currentTime + (wasQuiet ? LIVE.cushionS : 0))
    src.start(at)
    playNext = at + buf.duration
    playing.add(src)
    src.onended = () => {
      playing.delete(src)
      if (!ended && playing.size === 0) h.onSpeaking(false)
    }
    if (wasQuiet) h.onSpeaking(true)
  }

  node.port.onmessage = (e: MessageEvent<ArrayBuffer>) => {
    // NOVA is talking (or just stopped): do not let her hear herself.
    if (ctx.currentTime < playNext + LIVE.echoTailMs / 1000) return
    if (rms(new Int16Array(e.data)) > LIVE.speechRms) {
      lastActivity = performance.now()
      h.onActivity()
    }
    const data = toBase64(new Uint8Array(e.data))
    if (ready) return send(audioMessage(data))
    preRoll.push(data) // the socket is still opening: keep the first words
    if (preRoll.length > maxPreRoll) preRoll.shift()
  }

  ws.onopen = () => send(setupMessage(grant))
  ws.onmessage = (e: MessageEvent<string | ArrayBuffer>) => {
    const text = typeof e.data === 'string' ? e.data : new TextDecoder().decode(e.data)
    const ev = readMessage(JSON.parse(text) as ServerMessage)
    if (ev.ready) {
      ready = true
      preRoll.splice(0).forEach((d) => send(audioMessage(d)))
      h.onReady()
    }
    if (ev.interrupted) {
      playing.forEach((s) => s.stop())
      playNext = 0
    }
    ev.audio.forEach(play)
    if (ev.user) h.onUser(ev.user)
    if (ev.nova) h.onNova(ev.nova)
    if (ev.audio.length > 0 || ev.nova) {
      lastActivity = performance.now()
      h.onActivity()
    }
    if (ev.turnEnd) h.onTurnEnd()
  }
  ws.binaryType = 'arraybuffer'
  ws.onclose = () => end('error') // Google closed it (quota, network): `end` ignores our own closes
  return {
    stop: () => end('tap'),
    setMuted: (muted) => {
      voice.gain.value = muted ? 0 : 1
    },
  }
}
