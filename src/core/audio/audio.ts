/**
 * Sound effects (Web Audio). Recorded samples in public/sfx (npm run sfx) with procedural fallbacks; hums stay procedural.
 * Browsers require a user gesture before audio can start, so call `unlock()` from the
 * operator's first click/keypress (or launch Chrome with --autoplay-policy=no-user-gesture-required).
 */
const SFX = [
  'blast',
  'impact',
  'ball-fire',
  'shockwave',
  'shield-on',
  'shield-off',
  'tick',
  'select',
  'enemy-fire',
  'player-hit',
  'su-scan',
  'su-servo',
  'su-clank',
  'su-hum',
  'su-boom',
] as const
type Sfx = (typeof SFX)[number]
export type MusicTrack = 'menu' | 'combat' | 'products'
const MUSIC_FILE: Record<MusicTrack, string> = {
  menu: 'menu.mp3',
  combat: 'combat.mp3',
  products: 'products.ogg',
}
const MUSIC_LEVEL = 0.35
const MUSIC_DUCK = 0.35

type HumKey = 'Left' | 'Right' | 'ball'

class AudioEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private noiseBuf: AudioBuffer | null = null
  private volume = 0.7
  private speaking = false
  private samples = new Map<Sfx, AudioBuffer>()
  private musicBus: GainNode | null = null
  private tracks = new Map<MusicTrack, { el: HTMLAudioElement; gain: GainNode }>()
  private wanted: MusicTrack | null = null
  private hums = new Map<
    HumKey,
    { osc: OscillatorNode; gain: GainNode; filter: BiquadFilterNode }
  >()

  unlock(): void {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return
      this.ctx = new Ctor()
      this.master = this.ctx.createGain()
      this.master.gain.value = this.volume
      this.master.connect(this.ctx.destination)
      this.musicBus = this.ctx.createGain()
      this.musicBus.gain.value = this.musicLevel()
      this.musicBus.connect(this.master)
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    this.loadSamples(this.ctx)
    this.setMusic(this.wanted)
  }

  /** Looping background track; crossfades to the new one. null = silence. Applies once audio is unlocked. */
  setMusic(track: MusicTrack | null): void {
    this.wanted = track
    const c = this.ctx
    if (!c || !this.musicBus) return
    for (const [name, t] of this.tracks) {
      if (name !== track) t.gain.gain.setTargetAtTime(0, c.currentTime, 0.6)
    }
    if (!track) return
    let t = this.tracks.get(track)
    if (!t) {
      const el = new Audio(`${import.meta.env.BASE_URL}music/${MUSIC_FILE[track]}`)
      el.loop = true
      const gain = c.createGain()
      gain.gain.value = 0
      c.createMediaElementSource(el).connect(gain).connect(this.musicBus)
      t = { el, gain }
      this.tracks.set(track, t)
    }
    void t.el.play().catch(() => undefined)
    t.gain.gain.setTargetAtTime(1, c.currentTime, 0.6)
  }

  /** Music level now: ducked while NOVA speaks. */
  private musicLevel(): number {
    return this.speaking ? MUSIC_LEVEL * MUSIC_DUCK : MUSIC_LEVEL
  }

  /** Keep the music low while NOVA speaks, so the voice stays clear. */
  setSpeech(on: boolean): void {
    this.speaking = on
    const c = this.ctx
    if (!c || !this.musicBus) return
    this.musicBus.gain.setTargetAtTime(this.musicLevel(), c.currentTime, 0.2)
  }

  /** Dip the music briefly under big effects. */
  private duck(seconds: number): void {
    const c = this.ctx
    if (!c || !this.musicBus) return
    const g = this.musicBus.gain
    g.cancelScheduledValues(c.currentTime)
    g.setTargetAtTime(MUSIC_LEVEL * MUSIC_DUCK, c.currentTime, 0.03)
    g.setTargetAtTime(this.musicLevel(), c.currentTime + seconds, 0.4)
  }

  /** Recorded effects (public/sfx). Until one is decoded, the procedural sound plays instead. */
  private loadSamples(c: AudioContext): void {
    for (const name of SFX) {
      if (this.samples.has(name)) continue
      void fetch(`${import.meta.env.BASE_URL}sfx/${name}.mp3`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(name))))
        .then((b) => c.decodeAudioData(b))
        .then((buf) => this.samples.set(name, buf))
        .catch(() => undefined)
    }
  }

  /** `delay` (s) schedules on the audio clock, so a sequence stays in sync. */
  private play(name: Sfx, gain = 1, rate = 1, delay = 0): boolean {
    const c = this.ctx
    const buf = this.samples.get(name)
    if (!c || !this.master || !buf) return false
    const src = c.createBufferSource()
    src.buffer = buf
    src.playbackRate.value = rate
    const g = c.createGain()
    g.gain.value = gain
    src.connect(g).connect(this.master)
    src.start(c.currentTime + delay)
    return true
  }

  setVolume(v: number): void {
    this.volume = v
    if (this.master) this.master.gain.value = v
  }

  /** Continuous hum whose pitch/level follows a 0..1 value. Pass 0 to fade out. */
  setHum(key: HumKey, level: number): void {
    const c = this.ctx
    if (!c || !this.master) return
    let h = this.hums.get(key)
    if (!h) {
      if (level <= 0.01) return
      const osc = c.createOscillator()
      osc.type = 'sawtooth'
      const filter = c.createBiquadFilter()
      filter.type = 'lowpass'
      const gain = c.createGain()
      gain.gain.value = 0
      osc.connect(filter).connect(gain).connect(this.master)
      osc.start()
      h = { osc, gain, filter }
      this.hums.set(key, h)
    }
    const base = key === 'ball' ? 110 : 80
    h.osc.frequency.setTargetAtTime(base + level * 240, c.currentTime, 0.05)
    h.filter.frequency.setTargetAtTime(300 + level * 1800, c.currentTime, 0.05)
    h.gain.gain.setTargetAtTime(level > 0.01 ? 0.05 + level * 0.12 : 0, c.currentTime, 0.08)
  }

  blast(charge: number): void {
    this.duck(0.5)
    if (this.play('blast', 0.6 + charge * 0.4, 1.1 - charge * 0.25)) return
    this.noiseSweep(0.35 + charge * 0.25, 5000, 220, 0.35 + charge * 0.3)
    this.sweep('sine', 700 + charge * 300, 80, 0.4 + charge * 0.2, 0.35)
  }

  impact(): void {
    if (this.play('impact')) return
    this.noiseSweep(0.25, 3000, 150, 0.35)
    this.sweep('sine', 140, 40, 0.3, 0.5)
  }

  ballFire(): void {
    this.duck(0.7)
    if (this.play('ball-fire')) return
    this.noiseSweep(0.5, 2500, 120, 0.5)
    this.sweep('sawtooth', 500, 60, 0.6, 0.3)
  }

  shockwave(): void {
    this.duck(1.5)
    if (this.play('shockwave')) return
    this.sweep('sine', 90, 28, 1.4, 0.9)
    this.noiseSweep(1.4, 1800, 60, 0.7)
  }

  shield(on: boolean): void {
    if (this.play(on ? 'shield-on' : 'shield-off')) return
    this.sweep('triangle', on ? 200 : 900, on ? 900 : 180, 0.45, 0.25)
  }

  enemyFire(): void {
    if (this.play('enemy-fire', 0.7)) return
    this.sweep('sawtooth', 900, 250, 0.25, 0.2)
  }

  playerHit(): void {
    this.duck(0.4)
    if (this.play('player-hit')) return
    this.noiseSweep(0.3, 2500, 120, 0.5)
    this.sweep('sine', 120, 40, 0.35, 0.6)
  }

  tick(): void {
    if (this.play('tick', 0.6)) return
    this.sweep('sine', 1400, 1100, 0.05, 0.15)
  }

  /** New-visitor intro: one sample per phase, timed to the .suitup animation (seconds from start). */
  suitUp(): void {
    this.duck(3)
    const cues: [Sfx, number, number][] = [
      ['su-scan', 0, 1.6],
      ['su-servo', 0.3, 0.8],
      ['su-clank', 0.72, 1],
      ['su-hum', 0.9, 2.5],
      ['tick', 1.4, 0.6],
      ['tick', 1.6, 0.6],
      ['tick', 1.8, 0.6],
      ['su-boom', 1.98, 1],
    ]
    if (cues.every(([name]) => this.samples.has(name))) {
      for (const [name, at, gain] of cues) this.play(name, gain, 1, at)
      return
    }
    // Procedural fallback when samples are missing.
    const at = (s: number, fn: () => void) => setTimeout(fn, s * 1000)
    this.sweep('sine', 1300, 1250, 0.09, 0.2)
    at(0.3, () => this.sweep('sawtooth', 160, 420, 0.45, 0.08))
    at(0.75, () => {
      this.noiseSweep(0.15, 1500, 400, 0.6)
      this.sweep('sine', 110, 50, 0.25, 0.5)
    })
    at(0.9, () => this.sweep('sine', 60, 120, 1.1, 0.2))
    at(2, () => {
      this.sweep('sine', 70, 38, 0.9, 0.7)
      this.noiseSweep(0.5, 600, 80, 0.5)
    })
  }

  select(): void {
    if (this.play('select', 0.8)) return
    this.sweep('triangle', 500, 1500, 0.2, 0.25)
  }

  private sweep(type: OscillatorType, f0: number, f1: number, dur: number, vol: number): void {
    const c = this.ctx
    if (!c || !this.master) return
    const t = c.currentTime
    const osc = c.createOscillator()
    const g = c.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(f0, t)
    osc.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + dur)
    osc.connect(g).connect(this.master)
    osc.start(t)
    osc.stop(t + dur + 0.05)
  }

  private noiseSweep(dur: number, f0: number, f1: number, vol: number): void {
    const c = this.ctx
    if (!c || !this.master) return
    this.noiseBuf ??= (() => {
      const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
      const d = b.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      return b
    })()
    const t = c.currentTime
    const src = c.createBufferSource()
    src.buffer = this.noiseBuf
    const f = c.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.setValueAtTime(f0, t)
    f.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur)
    const g = c.createGain()
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + dur)
    src.connect(f).connect(g).connect(this.master)
    src.start(t)
    src.stop(t + dur + 0.05)
  }
}

export const audio = new AudioEngine()
