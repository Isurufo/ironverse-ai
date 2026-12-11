// Audio-thread helper for NOVA's live voice (src/core/assistant/live.ts). It averages the microphone
// down to `rate` Hz and hands the page `chunk` 16-bit samples at a time. Nothing is stored: each
// piece is posted to the page and dropped.
class MicCapture extends AudioWorkletProcessor {
  constructor(options) {
    super()
    const { rate, chunk } = options.processorOptions
    this.step = sampleRate / rate // input samples per output sample; may be fractional (44100 / 16000)
    this.phase = 0
    this.sum = 0
    this.count = 0
    this.out = new Int16Array(chunk)
    this.at = 0
  }

  process(inputs) {
    const x = inputs[0][0]
    if (!x) return true
    for (let i = 0; i < x.length; i++) {
      this.sum += x[i]
      this.count++
      if (++this.phase < this.step) continue
      this.phase -= this.step
      const v = Math.max(-1, Math.min(1, this.sum / this.count))
      this.sum = 0
      this.count = 0
      this.out[this.at++] = v < 0 ? v * 32768 : v * 32767
      if (this.at === this.out.length) {
        this.port.postMessage(this.out.buffer.slice(0))
        this.at = 0
      }
    }
    return true
  }
}
registerProcessor('mic-capture', MicCapture)
