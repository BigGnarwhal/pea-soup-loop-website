// Plays a loop: plans steps a little ahead and tells the page which step is being heard.
import { STEPS } from './core.js'
import { voice, render } from './synth.js'

let ctx, out, playing = null
const cache = new Map()

function wake() {
  if (!ctx) {
    // Asks iPhones to play even when the ringer is off, as the app does.
    if (navigator.audioSession) try { navigator.audioSession.type = 'playback' } catch {}
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    const limit = ctx.createDynamicsCompressor()
    Object.entries({ threshold: -3, knee: 0, ratio: 20, attack: .001, release: .1 }).forEach(([k, v]) => { limit[k].value = v })
    out = ctx.createGain()
    out.gain.value = .8
    out.connect(limit).connect(ctx.destination)
  }
  if (ctx.state !== 'running') ctx.resume()
}

function sound(loop, layer, n, at, stepSeconds, to) {
  const each = n.length / n.repeats * stepSeconds, v = voice(loop, layer, n.row, n.loudness, each), key = JSON.stringify(v)
  let buffer = cache.get(key)
  if (!buffer) {
    const data = render(v, ctx.sampleRate)
    buffer = ctx.createBuffer(1, data.length, ctx.sampleRate)
    buffer.copyToChannel(data, 0)
    if (cache.size > 400) cache.clear()
    cache.set(key, buffer)
  }
  for (let i = 0; i < n.repeats; i++) {
    const s = ctx.createBufferSource()
    s.buffer = buffer
    s.connect(to)
    s.start(at + i * each)
  }
}

/** `read` gives { loop, onlyLayer, onlyPage } as they are now; `onStep` gets (page, step), or nothing when stopped. */
export class Player {
  constructor(read, onStep) { this.read = read; this.onStep = onStep }
  get isPlaying() { return playing === this }

  play() {
    playing?.stop()
    wake()
    playing = this
    this.bus = ctx.createGain()
    this.bus.connect(out)
    this.shown = []
    this.next = ctx.currentTime + .08
    this.position = (this.read().onlyPage ?? 0) * STEPS
    this.timer = setInterval(() => this.plan(), 25)
    this.plan()
    const show = () => {
      if (!this.isPlaying) return
      // What is heard lags the clock by the output's delay.
      const now = ctx.currentTime - (ctx.outputLatency || 0)
      let due
      while (this.shown.length && this.shown[0].at <= now) due = this.shown.shift()
      if (due) this.onStep(due.page, due.step)
      requestAnimationFrame(show)
    }
    requestAnimationFrame(show)
  }

  plan() {
    while (this.next < ctx.currentTime + .15) {
      const { loop, onlyLayer, onlyPage } = this.read()
      if (onlyPage != null && Math.floor(this.position / STEPS) !== onlyPage) this.position = onlyPage * STEPS
      if (this.position >= loop.pages.length * STEPS) this.position = 0
      const page = Math.floor(this.position / STEPS), step = this.position % STEPS, length = 30 / loop.speed
      loop.pages[page].forEach((notes, layer) => {
        if (onlyLayer != null && layer !== onlyLayer) return
        for (const n of notes) if (n.step === step) sound(loop, layer, n, this.next, length, this.bus)
      })
      this.shown.push({ at: this.next, page, step })
      this.next += length
      this.position++
    }
  }

  stop() {
    if (!this.isPlaying) return
    clearInterval(this.timer)
    this.bus.gain.setTargetAtTime(0, ctx.currentTime, .004)
    const bus = this.bus
    setTimeout(() => bus.disconnect(), 200)
    playing = null
    this.onStep()
  }

  /** A few notes by themselves, so you hear what you placed or picked. */
  taste(notes, layer) {
    if (this.isPlaying) return
    playing?.stop()
    wake()
    const { loop } = this.read()
    for (const n of notes) sound(loop, layer, n, ctx.currentTime + .02 + (n.step - notes[0].step) * .22, .22, out)
  }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) playing?.stop() })
