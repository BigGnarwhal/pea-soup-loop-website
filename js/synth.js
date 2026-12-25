// The app's four-channel chip sound (Sources/Sound/Synth.swift), worked out one note at a
// time into a buffer the browser can play.
import { DRUMS, midiNote } from './core.js'

const P = (duty, more) => ({ duty, shape: 'fade', gain: 1, ...more }), W = (wave, more) => ({ wave, shape: 'fade', gain: 1, ...more })
const SOUNDS = [
  [P(.25), P(.125, { gain: 1.2 }), P(.5, { gain: .8 }), W('sine', { shape: 'hold', vibrato: 25, gain: 1.3 }), W('organ', { shape: 'pluck', gain: 1.8 }), P(.25, { flicker: 12, gain: .9 })],
  [P(.5), P(.25, { shape: 'pluck', gain: 1.6 }), W('organ', { shape: 'hold', gain: 1.2 }), W('sine', { shape: 'hold', vibrato: 18, gain: 1.3 }), P(.125, { gain: 1.3 }), P(.5, { flicker: 12, gain: .9 })],
  [W('bass'), W('saw', { gain: .85 }), W('triangle', { shape: 'hold', gain: 1.1 }), P(.5, { shape: 'pluck', drop: 12, gain: .8 }), W('bass', { shape: 'hold', vibrato: 60, gain: .8 }), P(.5, { gain: .55 })],
]
// Seconds, clock, low cut, gain, metallic for crash, hat, snare; then the kick.
const KITS = [
  { parts: [[.5, 24000, 2500, .6], [.05, 44000, 6500, .8], [.14, 14000, 700, .75]], kick: [.16, 170, 42, 1.2] },
  { parts: [[.25, 32000, 3500, .6], [.025, 48000, 8000, 1], [.08, 20000, 1200, .8]], kick: [.09, 220, 60, 1.2] },
  { parts: [[.9, 16000, 1200, .55], [.09, 30000, 5000, .7], [.24, 9000, 350, .7]], kick: [.3, 140, 36, 1.25] },
  { parts: [[.45, 12000, 900, .45, true], [.05, 40000, 3000, .6, true], [.13, 6000, 300, .65]], kick: [.14, 300, 45, 1.1] },
]
const PARTIALS = { bass: [1, .55, .4, .25, 0, .15], saw: Array.from({ length: 9 }, (_, i) => 1 / (i + 1)), sine: [1, .12], organ: [1, .7, 0, .5, 0, 0, 0, .25], triangle: [1, 0, -1 / 9, 0, 1 / 25] }
const TABLES = Object.fromEntries(Object.entries(PARTIALS).map(([name, parts]) => {
  const raw = Array.from({ length: 32 }, (_, i) => parts.reduce((s, a, k) => s + a * Math.sin(2 * Math.PI * (i + .5) / 32 * (k + 1)), 0))
  const top = Math.max(...raw.map(Math.abs))
  return [name, raw.map(v => Math.round((v / top + 1) * 7.5))]
}))
const GATE = .92      // a note stops just before the next, so repeated notes stay separate
const area = (p, duty) => { const w = Math.floor(p); return w * duty + Math.min(p - w, duty) }

/** What one hit needs, in plain numbers. `seconds` is how long the hit lasts. */
export function voice(loop, layer, row, loudness, seconds) {
  if (layer === DRUMS) {
    const level = [.2, .4, .65][loudness], kit = KITS[loop.sounds[DRUMS]]
    if (row === 3) { const [d, from, to, g] = kit.kick; return { kind: 'kick', seconds: d, freq: from, end: to, gain: level * g, shape: 'fade' } }
    const [d, clock, cut, g, metallic] = kit.parts[row]
    return { kind: 'noise', seconds: d, freq: clock, cut, gain: level * g, metallic, shape: 'fade' }
  }
  const s = SOUNDS[layer][loop.sounds[layer]]
  return { ...s, kind: s.wave ? 'wave' : 'pulse', seconds: seconds * GATE, freq: 440 * 2 ** ((midiNote(loop, layer, row) - 69) / 12),
    gain: [.1, .2, .32][loudness] * [.8, .5, 1.4][layer] * s.gain }
}

export function render(v, rate) {
  const duration = Math.max(1, Math.floor(v.seconds * rate)), out = new Float32Array(duration + Math.ceil(rate * .008))
  const drop = Math.max(1, Math.min(Math.floor(.04 * rate), Math.floor(duration * 2 / 5)))
  const base = Math.min(v.freq / rate, v.kind === 'noise' ? 1 : .45), table = TABLES[v.wave]
  const fall = v.kind === 'kick' ? (v.end / v.freq) ** (1 / (.75 * duration)) : 1
  const cut = v.kind === 'noise' ? 1 - Math.exp(-2 * Math.PI * v.cut / rate) : 0
  const moving = v.vibrato || v.flicker || v.drop
  let inc = base, phase = 0, level = 0, lfsr = 0x7FFF, bit = 1, a = 0, b = 0
  const env = age => {
    if (age >= duration) return 0
    if (v.shape === 'pluck') { const x = 1 - age / (.35 * rate); return x > 0 ? x * x : 0 }
    if (v.shape === 'hold') return Math.min(.75, .75 * (duration - age) / Math.min(duration, .05 * rate))
    return age < drop ? 1 : .7 * (duration - age) / Math.max(1, duration - drop)
  }
  const pulse = duty => {
    const next = phase + inc, high = (area(next, duty) - area(phase, duty)) / inc
    phase = next >= 1 ? next - 1 : next
    return (high - duty) / Math.max(duty, 1 - duty)
  }
  for (let age = 0; age < out.length; age++) {
    if (moving && age % 32 === 0) {
      const t = age / rate
      let oct = (v.drop ?? 0) / 12 * Math.max(0, 1 - t / .05)
      if (v.vibrato) oct += v.vibrato / 1200 * Math.sin(2 * Math.PI * 5.5 * t) * Math.min(1, t / .2)
      if (v.flicker && Math.floor(t * 24) % 2) oct += v.flicker / 12
      inc = Math.min(.45, base * 2 ** oct)
    }
    level += (Math.ceil(env(age) * 15) / 15 - level) * .04     // the chip's sixteen levels
    let s
    if (v.kind === 'pulse') s = pulse(v.duty)
    else if (v.kind === 'kick') { s = pulse(.5); if (age * 4 < duration * 3) inc *= fall }
    else if (v.kind === 'wave') { s = (table[Math.floor(phase * 32) & 31] - 7.5) / 7.5; phase += inc; if (phase >= 1) phase-- }
    else {
      phase += inc
      if (phase >= 1) {
        phase--
        const x = (lfsr ^ (lfsr >> 1)) & 1
        lfsr = (lfsr >> 1) | (x << 14)
        if (v.metallic) lfsr = (lfsr & ~0x40) | (x << 6)
        bit = ~lfsr & 1
      }
      a += (bit * 2 - 1 - a) * cut
      const y = bit * 2 - 1 - a
      b += (y - b) * cut
      s = y - b
    }
    out[age] = s * level * v.gain
  }
  return out
}
