import { LIVE, type GeminiVoice } from '@/config/voice'

const WORKLET_URL = `${import.meta.env.BASE_URL}mic-worklet.js`
const socketUrl = (token: string) =>
  `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.${LIVE.apiVersion}.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(token)}`

export interface LiveGrant {
  token: string
  model: string
  instruction: string
}

export interface LiveTurn {
  role: 'user' | 'model'
  parts: { text: string }[]
}

export type LiveEnd = 'tap' | 'silence' | 'limit' | 'error'
export type MicProblem = 'unavailable' | 'blocked' | 'nothing'

export class LiveError extends Error {
  constructor(public readonly kind: 'unavailable' | 'blocked') {
    super(kind)
  }
}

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

export function readMessage(m: ServerMessage) {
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

export const setupMessage = (g: LiveGrant, voiceName: GeminiVoice) => ({
  setup: {
    model: `models/${g.model}`,
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
    },
    systemInstruction: { parts: [{ text: g.instruction }] },
    inputAudioTranscription: {},
    outputAudioTranscription: {},
  },
})

export const textMessage = (text: string) => ({
  clientContent: { turns: [{ role: 'user', parts: [{ text }] }], turnComplete: true },
})

export const audioMessage = (data: string) => ({
  realtimeInput: { audio: { data, mimeType: `audio/pcm;rate=${LIVE.inRate}` } },
})

export function pcmToFloat(b64: string): Float32Array<ArrayBuffer> {
  const bin = atob(b64)
  const out = new Float32Array(bin.length >> 1)
  for (let i = 0; i < out.length; i++) {
    const v = (((bin.charCodeAt(2 * i + 1) << 8) | bin.charCodeAt(2 * i)) << 16) >> 16
    out[i] = v / 32768
  }
  return out
}

export function rms(pcm: Int16Array): number {
  if (pcm.length === 0) return 0
  let sum = 0
  for (const s of pcm) sum += s * s
  return Math.sqrt(sum / pcm.length) / 32768
}

export interface LiveHandlers {
  onUser: (piece: string) => void
  onNova: (piece: string) => void
  onTurnEnd: () => void
  onSpeaking: (on: boolean) => void
  onMicrophone: (on: boolean) => void
  onActivity: () => void
  onEnd: (why: LiveEnd) => void
}

export interface LiveSession {
  ready: Promise<void>
  sendText: (text: string) => void
  setMicrophone: (on: boolean) => Promise<void>
  setMuted: (muted: boolean, volume?: number) => void
  stop: () => void
}

/** One cancellable conversation. Typing never requests microphone access. */
export function openLive(
  h: LiveHandlers,
  options: { voiceName: GeminiVoice; history?: LiveTurn[]; muted?: boolean; volume?: number },
): LiveSession {
  const ctx = new AudioContext()
  const resume = ctx.resume().catch(() => undefined)
  const controller = new AbortController()
  const started = performance.now()
  let lastActivity = started
  let ready = false
  let ended = false
  let waiting = false
  let playNext = 0
  let ws: WebSocket | null = null
  let stream: MediaStream | null = null
  let source: MediaStreamAudioSourceNode | null = null
  let node: AudioWorkletNode | null = null
  let micRun = 0
  const playing = new Set<AudioBufferSourceNode>()
  const gain = ctx.createGain()
  let volume = options.volume ?? 1
  gain.gain.value = options.muted ? 0 : volume
  gain.connect(ctx.destination)

  let resolveReady: () => void
  let rejectReady: (error: LiveError) => void
  const connection = new Promise<void>((resolve, reject) => {
    resolveReady = resolve
    rejectReady = reject
  })
  // A caller can cancel before it starts awaiting ready.
  void connection.catch(() => undefined)

  const send = (message: object) => {
    if (ws?.readyState !== WebSocket.OPEN) throw new LiveError('unavailable')
    ws.send(JSON.stringify(message))
  }
  const activity = () => {
    lastActivity = performance.now()
    h.onActivity()
  }
  const stopPlayback = () => {
    playing.forEach((s) => s.stop())
    playing.clear()
    playNext = 0
    h.onSpeaking(false)
  }
  const stopMicrophone = () => {
    micRun++
    stream?.getTracks().forEach((t) => t.stop())
    stream = null
    source?.disconnect()
    source = null
    if (node) node.port.onmessage = null
    node?.disconnect()
    node = null
    h.onMicrophone(false)
  }
  function end(why: LiveEnd): void {
    if (ended) return
    ended = true
    controller.abort()
    clearInterval(timer)
    stopMicrophone()
    stopPlayback()
    if (ws) {
      ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null
      if (ws.readyState <= WebSocket.OPEN) ws.close(1000)
    }
    void ctx.close().catch(() => undefined)
    rejectReady(new LiveError('unavailable'))
    h.onEnd(why)
  }
  const timer = setInterval(() => {
    const now = performance.now()
    if (!ready && now - started > LIVE.connectTimeoutMs) end('error')
    else if (waiting && now - lastActivity > LIVE.replyTimeoutMs) end('error')
    else if (now - started > LIVE.maxSessionS * 1000) end('limit')
    else if (ready && !waiting && ctx.currentTime >= playNext && now - lastActivity > LIVE.silenceCloseS * 1000)
      end('silence')
  }, 1000)

  const play = (b64: string) => {
    const samples = pcmToFloat(b64)
    if (samples.length === 0) return
    if (ctx.state !== 'running') throw new LiveError('unavailable')
    const buffer = ctx.createBuffer(1, samples.length, LIVE.outRate)
    buffer.copyToChannel(samples, 0)
    const sound = ctx.createBufferSource()
    sound.buffer = buffer
    sound.connect(gain)
    const at = Math.max(playNext, ctx.currentTime + LIVE.cushionS)
    sound.start(at)
    playNext = at + buffer.duration
    playing.add(sound)
    sound.onended = () => {
      playing.delete(sound)
      if (!ended && playing.size === 0) h.onSpeaking(false)
    }
    h.onSpeaking(true)
  }

  void (async () => {
    try {
      const r = await fetch('/api/live-token', {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(LIVE.tokenTimeoutMs)]),
      })
      const grant = (await r.json()) as LiveGrant
      if (!r.ok || !grant.token || !grant.model || !grant.instruction) throw new LiveError('unavailable')
      if (ended) return
      await resume
      if (ended) return
      ws = new WebSocket(socketUrl(grant.token))
      ws.binaryType = 'arraybuffer'
      ws.onopen = () => send(setupMessage(grant, options.voiceName))
      ws.onmessage = (e: MessageEvent<string | ArrayBuffer>) => {
        try {
          const text = typeof e.data === 'string' ? e.data : new TextDecoder().decode(e.data)
          const ev = readMessage(JSON.parse(text) as ServerMessage)
          if (ev.ready) {
            ready = true
            if (options.history?.length)
              send({ clientContent: { turns: options.history, turnComplete: false } })
            resolveReady()
          }
          if (ev.interrupted) stopPlayback()
          if (ev.user) {
            waiting = true
            h.onUser(ev.user)
          }
          if (ev.nova) h.onNova(ev.nova)
          ev.audio.forEach(play)
          if (ev.user || ev.nova || ev.audio.length) activity()
          if (ev.turnEnd) {
            waiting = false
            h.onTurnEnd()
          }
        } catch {
          end('error')
        }
      }
      ws.onerror = ws.onclose = () => end('error')
    } catch {
      if (!ended) end('error')
    }
  })()

  return {
    ready: connection,
    sendText: (text) => {
      if (ended || !ready) throw new LiveError('unavailable')
      stopPlayback()
      waiting = true
      activity()
      send(textMessage(text))
    },
    setMicrophone: async (on) => {
      const hadStream = stream !== null
      stopMicrophone()
      if (!on) {
        if (hadStream && !ended && ready) send({ realtimeInput: { audioStreamEnd: true } })
        return
      }
      if (ended || !ready) throw new LiveError('unavailable')
      const mine = micRun
      let acquired: MediaStream | null = null
      try {
        acquired = await navigator.mediaDevices.getUserMedia({
          audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        })
        if (ended || mine !== micRun) {
          acquired.getTracks().forEach((t) => t.stop())
          return
        }
        stream = acquired
        await ctx.audioWorklet.addModule(WORKLET_URL)
        if (ended || mine !== micRun) return
        source = ctx.createMediaStreamSource(acquired)
        node = new AudioWorkletNode(ctx, 'mic-capture', {
          processorOptions: { rate: LIVE.inRate, chunk: (LIVE.inRate * LIVE.chunkMs) / 1000 },
        })
        const quiet = ctx.createGain()
        quiet.gain.value = 0
        source.connect(node)
        node.connect(quiet)
        quiet.connect(ctx.destination)
        node.port.onmessage = (e: MessageEvent<ArrayBuffer>) => {
          if (ended || ctx.currentTime < playNext + LIVE.echoTailMs / 1000) return
          try {
            if (rms(new Int16Array(e.data)) > LIVE.speechRms) activity()
            send(audioMessage(btoa(String.fromCharCode(...new Uint8Array(e.data)))))
          } catch {
            end('error')
          }
        }
        activity()
        h.onMicrophone(true)
      } catch (error) {
        acquired?.getTracks().forEach((t) => t.stop())
        if (ended || mine !== micRun) return
        stopMicrophone()
        const blocked = error instanceof DOMException && /NotAllowed|Security/.test(error.name)
        throw new LiveError(blocked ? 'blocked' : 'unavailable')
      }
    },
    setMuted: (muted, level = volume) => {
      volume = level
      gain.gain.value = muted ? 0 : volume
    },
    stop: () => end('tap'),
  }
}
