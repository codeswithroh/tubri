import { clamp } from '../lib/math'

export class Crackle {
  on = false
  private context?: AudioContext
  private hiss?: GainNode
  private pop?: AudioBuffer
  private due = 0

  async toggle() {
    this.on = !this.on
    if (this.on) {
      this.context ??= this.build()
      await this.context.resume()
    } else this.hiss?.gain.setTargetAtTime(0, this.context!.currentTime, 0.05)
    return this.on
  }

  private noise(context: AudioContext, seconds: number, shape: (t: number) => number) {
    const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * shape(i / data.length)
    return buffer
  }

  private build() {
    const context = new AudioContext()
    this.pop = this.noise(context, 0.06, (t) => Math.pow(1 - t, 6))
    const source = new AudioBufferSourceNode(context, { buffer: this.noise(context, 2, () => 1), loop: true })
    const filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: 3400, Q: 0.6 })
    this.hiss = new GainNode(context, { gain: 0 })
    source.connect(filter).connect(this.hiss).connect(context.destination)
    source.start()
    return context
  }

  tick(heat: number, dt: number) {
    if (!this.on || !this.context || !this.hiss || !this.pop) return
    const level = clamp(heat / 5)
    this.hiss.gain.setTargetAtTime(level * 0.05, this.context.currentTime, 0.12)
    this.due -= dt * level * 38
    if (this.due > 0 || level < 0.02) return
    this.due = Math.random() * 1.4
    const pop = new AudioBufferSourceNode(this.context, { buffer: this.pop, playbackRate: 0.5 + Math.random() * 1.4 })
    pop.connect(new GainNode(this.context, { gain: 0.03 + Math.random() * 0.1 })).connect(this.context.destination)
    pop.start()
  }
}
