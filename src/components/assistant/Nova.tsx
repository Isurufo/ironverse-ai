import { useEffect, useRef, useState, type ReactNode } from 'react'
import { novaStatus } from '@/core/assistant/client'
import { completeWord, mentionedProduct, suggest } from '@/core/assistant/suggest'
import { useVoice, voice } from '@/core/assistant/voice'
import type { MicProblem } from '@/hooks/useDictation'
import { useMic } from '@/hooks/useMic'
import { useApp } from '@/stores/app'
import { useAssistant, type NovaMsg } from '@/stores/assistant'
import { useSettings } from '@/stores/settings'
import { useWeapon } from '@/stores/weapon'

const IDLE_CLOSE_S = 60
/** Reply typing effect: letters per second, but any reply finishes within MAX_TYPE_S. */
const TYPE_CPS = 120
const MAX_TYPE_S = 1.2
const CHIPS = ['What products do you have?', 'Tell me about AXIS HRM', 'How do I contact FocalID?']
/** After an off-topic question: steer the visitor back to what NOVA knows. */
const STEER = ['What products do you have?', 'How do I contact FocalID?', 'Can I see a demo?']
const KEY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']
const MAX_DRAFT = 300

/** NOVA's orb: arc-reactor rings + sonar ripples (pure CSS, see .nova-orb). `size` = outer ring diameter in px. */
export const NovaOrb = ({ size, thinking }: { size: number; thinking?: boolean }) => (
  <div
    aria-hidden="true"
    className={`nova-orb ${thinking ? 'thinking' : ''}`}
    style={{ fontSize: size }}
  >
    <span className="rip" />
    <span className="rip r2" />
    <span className="rip r3" />
    <span className="q3" />
    <span className="q2" />
    <span className="q1" />
    <span className="core" />
  </div>
)

/** Small static orb used as NOVA's avatar next to each reply. */
const Avatar = ({ size = 32 }: { size?: number }) => (
  <span
    aria-hidden="true"
    className="flex-none rounded-full bg-[radial-gradient(circle_at_40%_35%,#cffafe,#22d3ee_40%,#0e7490_75%,#083344)] shadow-[0_0_14px_rgba(34,211,238,0.6)]"
    style={{ width: size, height: size }}
  />
)

const Icon = ({ d, size = 22 }: { d: string; size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
)
const CLOSE = 'M6 6l12 12M18 6L6 18'
const SEND = 'M5 12h14M13 6l6 6-6 6'
const KEYS =
  'M4 6h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 15h10'
const BACKSPACE = 'M21 5H9l-6 7 6 7h12zM17 9l-6 6M11 9l6 6'
const SPEAKER = 'M11 5L6 9H2v6h4l5 4V5zM15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14'
const CAPTIONS =
  'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM6 11h4M6 14h2M14 11h4M12 14h6'
const SPEAKER_OFF = 'M11 5L6 9H2v6h4l5 4V5zM22 9l-6 6M16 9l6 6'
const MICROPHONE =
  'M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3zM19 11v1a7 7 0 0 1-14 0v-1M12 19v3M8 22h8'
const MIC_PROBLEMS: Record<MicProblem, string> = {
  unavailable: "Voice isn't working right now. You can type instead.",
  blocked: 'The microphone is blocked. Ask a team member, or type instead.',
  nothing: "I didn't catch that. Tap the mic and try again.",
}

const iconBtn = 'nova-btn grid !h-14 !w-14 flex-none place-items-center !px-0'
const hdrBtn = 'nova-btn grid !h-12 !w-12 flex-none place-items-center !px-0'

/** Newest NOVA reply types itself out; older messages render in full. */
function Bubble({
  m,
  animate,
  hidden,
  live,
}: {
  m: NovaMsg
  animate: boolean
  /** Voice-only: show a sound-bar pill instead of the text (screen readers still get the text). */
  hidden: boolean
  /** NOVA is saying this message right now. */
  live: boolean
}) {
  const [n, setN] = useState(animate ? 0 : m.text.length)
  const end = useRef<HTMLDivElement>(null)
  // Live-voice messages stream in word by word already, so they never type themselves out.
  const shown = m.voiced ? m.text : m.text.slice(0, n)
  // keep the newest words in view while the reply types itself
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [n, m.text.length])
  // Reveal by elapsed time, not one timer per letter: hand tracking shares the main thread and
  // delays timers, so per-letter timers made long replies crawl. Missed frames just catch up.
  useEffect(() => {
    const len = m.text.length
    if (!animate || len === 0) return
    const cps = Math.max(TYPE_CPS, len / MAX_TYPE_S)
    const t0 = performance.now()
    let raf = 0
    const tick = () => {
      const shown = Math.min(len, Math.ceil(((performance.now() - t0) / 1000) * cps))
      setN(shown)
      if (shown < len) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [animate, m.text.length])
  if (m.role === 'user')
    return (
      <div className="max-w-[80%] self-end rounded-2xl rounded-br-sm bg-[linear-gradient(180deg,#fff,#d9e4ea)] px-4 py-3 text-xl leading-snug text-void shadow-[0_0_30px_-10px_rgba(34,211,238,0.6)]">
        {m.text}
      </div>
    )
  const product =
    !m.offTopic && m.id > 0 && (m.voiced || n >= m.text.length) ? mentionedProduct(m.text) : null
  return (
    <div className="flex max-w-[92%] items-start gap-3 self-start">
      <Avatar />
      <div className="flex min-w-0 flex-col gap-2">
        <div
          data-testid={hidden ? 'nova-voice-only' : 'nova-text'}
          className={`whitespace-pre-line rounded-2xl rounded-tl-sm border px-4 py-3 text-xl leading-snug ${m.offTopic ? 'border-gold/50 bg-gold/10' : 'border-white/10 bg-white/5'}`}
        >
          {hidden ? (
            <>
              <span className={`nova-eq ${live ? 'live' : ''}`} aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </span>
              <span className="sr-only">{m.text}</span>
            </>
          ) : (
            <>
              {m.offTopic && <div className="k mb-1 !text-gold">Out of range</div>}
              {shown}
            </>
          )}
        </div>
        {product && (
          <div className="flex items-center gap-3 rounded-2xl border border-arc/30 bg-[linear-gradient(180deg,rgba(34,211,238,0.08),rgba(6,9,13,0.4))] p-3">
            <img
              src={product.logo}
              alt=""
              style={{ background: product.logoBg }}
              className="h-12 w-12 rounded-xl object-contain p-1"
              draggable={false}
            />
            <div className="min-w-0 flex-grow">
              <div className="text-lg font-bold">{product.name}</div>
              <div className="truncate text-sm text-label">{product.tag}</div>
            </div>
            <button
              data-gesture-target
              data-testid="nova-show-product"
              className="nova-btn !border-white !bg-[linear-gradient(180deg,#fff,#d9e4ea)] !text-void"
              onClick={() => {
                useAssistant.getState().setOpen(false)
                useApp.getState().showProduct(product.id)
              }}
            >
              Show me
            </button>
          </div>
        )}
        <div ref={end} />
      </div>
    </div>
  )
}

function Keyboard({
  draft,
  setDraft,
  onSend,
}: {
  draft: string
  setDraft: (d: string) => void
  onSend: (text?: string) => void
}) {
  const k = 'nova-btn !min-h-[3.1rem] !px-0 text-2xl'
  const add = (c: string) => setDraft((draft + c).slice(0, MAX_DRAFT))
  const { words, question } = suggest(draft)
  const row = (children: ReactNode, pad = '') => (
    <div className={`flex justify-center gap-2 ${pad}`}>{children}</div>
  )
  return (
    <div
      className="flex flex-col gap-2 border-t border-white/10 bg-void/60 px-6 py-3"
      data-testid="nova-keys"
    >
      {row(
        words.map((w) => (
          <button
            key={w}
            data-gesture-target
            className="nova-btn cyan flex-1 text-lg"
            onClick={() => setDraft(completeWord(draft, w))}
          >
            {w}
          </button>
        )),
      )}
      {question && (
        <button
          data-gesture-target
          data-testid="nova-question"
          className="nova-btn !border-dashed !border-arc/60 !bg-arc/5 text-left text-lg !text-[#67e8f9]"
          onClick={() => onSend(question)}
        >
          Send: “{question}”
        </button>
      )}
      {KEY_ROWS.map((r, i) =>
        row(
          [...r].map((c) => (
            <button key={c} data-gesture-target className={`${k} flex-1`} onClick={() => add(c)}>
              {c}
            </button>
          )),
          ['', 'px-[4%]', 'px-[12%]'][i],
        ),
      )}
      {row(
        <>
          <button data-gesture-target className={`${k} w-24`} onClick={() => add('?')}>
            ?
          </button>
          <button
            data-gesture-target
            className={`${k} flex-grow !text-lg !text-label`}
            onClick={() => add(' ')}
          >
            space
          </button>
          <button data-gesture-target className={`${k} w-24`} onClick={() => add('.')}>
            .
          </button>
          <button
            data-gesture-target
            className={`${k} w-40 !border-white !bg-[linear-gradient(180deg,#fff,#d9e4ea)] !text-lg !text-void`}
            onClick={() => onSend()}
          >
            Send
          </button>
        </>,
      )}
    </div>
  )
}

/** NOVA, the FocalID-only assistant: corner orb plus chat panel. */
export function Nova() {
  const mode = useApp((s) => s.mode)
  const attract = useApp((s) => s.attract)
  const labOpen = useWeapon((s) => s.open)
  const {
    open,
    msgs,
    thinking,
    offline,
    keys,
    muted,
    captions,
    live,
    setOpen,
    setOffline,
    setLive,
    voiceText,
    voiceTurnEnd,
    toggleKeys,
    toggleMute,
    setCaptions,
    ask,
    reset,
  } = useAssistant()
  const speaking = useVoice((s) => s.speaking)
  const voiceOn = useSettings((s) => s.voiceOn)
  const hasVoice = useVoice((s) => s.voices.length > 0)
  const canSpeak = voiceOn && hasVoice // staff enabled it and this PC has an English voice
  const voiceOnly = useSettings((s) => s.voiceOnly)
  const failed = useVoice((s) => s.failed)
  // Text is hidden only when voice really works: muted, no voice or a blocked/hung engine all show it.
  const captionsOn = !canSpeak || muted || failed || (captions ?? !voiceOnly)
  const [draft, setDraft] = useState('')
  const touched = useRef(performance.now())
  const log = useRef<HTMLDivElement>(null)
  const visible =
    !attract && (mode === 'menu' || mode === 'products' || (mode === 'lab' && !labOpen))
  const touch = () => (touched.current = performance.now())
  // Tap-to-talk: what the visitor says is sent straight away, like a tapped chip.
  // With live voice the conversation streams into the chat by itself; otherwise the one finished
  // sentence is sent like a tapped chip.
  const mic = useMic({
    onText: (text) => {
      touch()
      setDraft('')
      void ask(text)
    },
    onUser: (text) => voiceText('user', text),
    onNova: (text) => voiceText('nova', text),
    onTurnEnd: voiceTurnEnd,
    onActivity: touch,
  })
  const micOn = useSettings((s) => s.micOn)
  const micOk = micOn && !offline && Boolean(navigator.mediaDevices?.getUserMedia)
  const micState = mic.state
  const stopMic = mic.stop
  const talking = speaking || mic.speaking // NOVA's voice is playing (browser voice or live voice)
  const setMicMuted = mic.setMuted
  useEffect(() => setMicMuted(muted), [muted, setMicMuted]) // the mute button also silences live voice
  // The mic is open only while the chat is on screen.
  useEffect(() => {
    if (!open || !visible) stopMic()
  }, [open, visible, stopMic])

  // Hidden screens, attract mode and 60 s idle all mean "visitor left": forget the chat.
  useEffect(() => {
    if (!visible) reset()
  }, [visible, reset])
  useEffect(() => {
    if (!open) return
    touch()
    novaStatus().then(({ online, live }) => {
      setOffline(!online)
      setLive(live)
    })
    const id = setInterval(() => {
      if (performance.now() - touched.current > IDLE_CLOSE_S * 1000) {
        reset()
        setDraft('')
      }
    }, 1000)
    return () => clearInterval(id)
  }, [open, reset, setOffline, setLive])
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight })
  }, [msgs, thinking, keys]) // `keys`: the log shrinks when the keyboard opens, keep the reply in view
  const last = msgs[msgs.length - 1]
  // NOVA reads each new reply (and the greeting) aloud. A new question, mute or close stops it.
  useEffect(() => {
    if (last?.voiced) return // live voice speaks these itself
    if (!open || muted || last?.role !== 'nova') voice.cancel()
    else voice.speak(last.text)
  }, [open, muted, last])

  if (!visible) return null

  const send = (text = draft) => {
    if (!text.trim()) return
    stopMic() // a chip or the keyboard won: stop listening
    setDraft('')
    void ask(text)
  }

  if (!open) {
    if (mode === 'menu') return null // the menu has its own Ask NOVA card
    return (
      <button
        data-gesture-target
        data-testid="nova-orb"
        aria-label="Open NOVA assistant"
        onClick={() => setOpen(true)}
        className="fixed bottom-8 right-8 z-30 flex h-28 w-28 items-center justify-center rounded-full border border-glass-edge bg-void/85 p-0 shadow-[0_0_36px_-4px_rgba(34,211,238,0.6)]"
      >
        <NovaOrb size={84} />
      </button>
    )
  }

  const chips = last?.offTopic ? STEER : CHIPS
  return (
    <div
      data-testid="nova-panel"
      onClickCapture={touch}
      onKeyDownCapture={touch}
      onPointerDownCapture={touch}
      className={`fixed right-8 z-30 flex max-w-[calc(100vw-4rem)] flex-col overflow-hidden rounded-3xl border border-glass-edge bg-[linear-gradient(180deg,rgba(13,20,28,0.97),rgba(8,12,17,0.98))] shadow-[0_40px_100px_-30px_#000,0_0_80px_-24px_rgba(34,211,238,0.5),inset_0_1px_0_rgba(255,255,255,0.07)] ${keys ? 'bottom-4 top-4 w-[860px]' : 'bottom-8 top-8 w-[580px]'}`}
    >
      <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
        <NovaOrb size={52} thinking={thinking || talking || micState === 'listening'} />
        <div className="flex-grow">
          <div className="text-2xl font-extrabold">NOVA</div>
          <div className="text-sm text-label">{keys ? 'Keyboard mode' : 'FocalID assistant'}</div>
        </div>
        <div
          className={`flex h-8 flex-none items-center gap-2 whitespace-nowrap rounded-full border px-3 text-sm font-semibold ${offline ? 'border-gold/50 bg-gold/10 text-gold' : 'border-status/40 bg-status/10 text-status'}`}
        >
          <span className="h-2 w-2 rounded-full bg-current" />
          <span data-testid="nova-status">{offline ? 'Offline mode' : 'Online'}</span>
        </div>
        {canSpeak && !muted && (
          <button
            data-gesture-target
            data-testid="nova-captions"
            aria-label="Show text"
            aria-pressed={captionsOn}
            className={`${hdrBtn} ${captionsOn ? '' : '!border-arc !text-arc'}`}
            onClick={() => setCaptions(!captionsOn)}
          >
            <Icon d={CAPTIONS} />
          </button>
        )}
        {canSpeak && (
          <button
            data-gesture-target
            data-testid="nova-mute"
            aria-label={muted ? 'Unmute NOVA' : 'Mute NOVA'}
            aria-pressed={muted}
            className={`${hdrBtn} ${muted ? '!border-gold/60 !text-gold' : ''}`}
            onClick={toggleMute}
          >
            <Icon d={muted ? SPEAKER_OFF : SPEAKER} />
          </button>
        )}
        <button data-gesture-target aria-label="Close assistant" className={hdrBtn} onClick={reset}>
          <Icon d={CLOSE} />
        </button>
      </div>

      <div
        ref={log}
        className="flex min-h-[8rem] flex-grow flex-col gap-4 overflow-y-auto px-5 py-5"
        data-testid="nova-log"
      >
        {msgs.map((m, i) => (
          <Bubble
            key={m.id}
            m={m}
            animate={m.role === 'nova' && i === msgs.length - 1 && i > 0 && !m.voiced}
            hidden={!captionsOn}
            live={talking && i === msgs.length - 1}
          />
        ))}
        {thinking && (
          <div className="flex items-center gap-3" aria-label="NOVA is thinking">
            <Avatar />
            <div className="flex gap-1.5 rounded-2xl rounded-tl-sm border border-white/10 bg-white/5 px-4 py-4">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="pulse h-2 w-2 rounded-full bg-arc"
                  style={{ animationDelay: `${i * 0.2}s` }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {!keys && (
        <div className="flex shrink-0 flex-wrap gap-2 px-5 pb-3">
          {chips.map((c) => (
            <button
              key={c}
              data-gesture-target
              className="nova-btn cyan shrink-0 !rounded-full text-base"
              onClick={() => send(c)}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      <form
        className="flex gap-2 border-t border-white/10 px-5 py-3"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <label htmlFor="nova-input" className="sr-only">
          Ask NOVA
        </label>
        <div className="relative min-w-0 flex-grow">
          <input
            id="nova-input"
            data-testid="nova-input"
            value={micState === 'listening' ? mic.partial : draft}
            readOnly={micState !== 'idle'}
            maxLength={MAX_DRAFT}
            autoComplete="off"
            placeholder={
              micState === 'listening'
                ? 'Listening… speak now'
                : micState === 'connecting'
                  ? 'Getting ready…'
                  : 'Ask about FocalID…'
            }
            onChange={(e) => setDraft(e.target.value)}
            className={`h-14 w-full rounded-2xl border bg-void px-4 pr-20 text-xl text-ink outline-none focus:border-arc ${keys ? 'border-arc shadow-[0_0_0_3px_rgba(34,211,238,0.15)]' : 'border-white/15'}`}
          />
          {keys && (
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-mono text-xs text-[#71717a]">
              {draft.length}/{MAX_DRAFT}
            </span>
          )}
        </div>
        {keys ? (
          <button
            type="button"
            data-gesture-target
            aria-label="Backspace"
            className={iconBtn}
            onClick={() => setDraft(draft.slice(0, -1))}
          >
            <Icon d={BACKSPACE} />
          </button>
        ) : null}
        <button
          type="button"
          data-gesture-target
          aria-label="Toggle on-screen keyboard"
          aria-pressed={keys}
          className={`${iconBtn} ${keys ? '!border-arc !text-arc' : ''}`}
          onClick={toggleKeys}
        >
          <Icon d={KEYS} size={24} />
        </button>
        {micOk && (
          <button
            type="button"
            data-gesture-target
            data-testid="nova-mic"
            aria-label={micState === 'idle' ? 'Talk to NOVA' : 'Stop listening'}
            aria-pressed={micState !== 'idle'}
            className={`${iconBtn} ${micState === 'listening' ? 'nova-mic-live !border-ember !text-ember' : micState === 'connecting' ? '!border-ember/60 !text-ember/70' : ''}`}
            onClick={mic.toggle}
          >
            <Icon d={MICROPHONE} size={24} />
          </button>
        )}
        <button
          type="submit"
          data-gesture-target
          data-testid="nova-send"
          aria-label="Send"
          className={`${iconBtn} !border-arc !bg-[linear-gradient(180deg,#67e8f9,#22d3ee)] !text-void shadow-[0_0_30px_-6px_rgba(34,211,238,0.8)]`}
        >
          <Icon d={SEND} />
        </button>
      </form>
      {mic.problem && (
        <div
          role="status"
          data-testid="nova-mic-problem"
          className="px-5 pb-3 text-center text-base text-gold"
        >
          {MIC_PROBLEMS[mic.problem]}
        </div>
      )}
      {keys && <Keyboard draft={draft} setDraft={setDraft} onSend={send} />}
      {!keys && (
        <div className="px-5 pb-4 text-center text-xs text-[#71717a]">
          FocalID answers only · the chat clears when you leave
          {micOk && (
            <div>
              The mic is on only while it glows ·{' '}
              {live
                ? 'Your voice goes to Google to get an answer · FocalID never saves it'
                : 'FocalID never saves your voice'}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
