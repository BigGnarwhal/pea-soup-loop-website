// Checks what the site says and plays against the app's own code.
//   node --test        (needs ../pea-soup-loop, or POCKET_LOOP=/path/to/it)
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as C from '../js/core.js'
import { voice, render } from '../js/synth.js'

const app = process.env.POCKET_LOOP ?? new URL('../../pea-soup-loop', import.meta.url).pathname
const swift = f => readFileSync(`${app}/Sources/${f}.swift`, 'utf8')
const html = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')
const list = s => JSON.parse(`[${s}]`)
const sorted = notes => [...notes].sort((a, b) => a.step - b.step || a.row - b.row)

test('moods match Scale.swift', () => {
  const found = Object.fromEntries([...swift('Core/Scale').matchAll(/case \.(\w+): \[([\d, ]+)\]/g)].map(m => [m[1], list(m[2])]))
  assert.deepEqual(found, C.MOODS)
})
test('the guide’s mood table is what the rows play', () => {
  const cells = [...html('guide.html').matchAll(/<td data-mood="(\w+)">(.*?)<\/td>/g)]
  assert.equal(cells.length, 4)
  const bright = C.scaleNames(0, 'bright')
  for (const [, mood, cell] of cells) {
    const names = C.scaleNames(0, mood)
    assert.equal(cell, names.map((n, i) => n === bright[i] ? n : `<b>${n}</b>`).join(' '))
  }
})
test('limits and base notes match Loop.swift', () => {
  const s = swift('Core/Loop')
  assert.deepEqual(list(s.match(/baseNote: Int \{ \[([^\]]+)\]/)[1]), C.BASE)
  assert.deepEqual(list(s.match(/drumNames = \[([^\]]+)\]/)[1]), C.DRUM_NAMES)
  assert.deepEqual(s.match(/speeds = (\d+)\.\.\.(\d+)/).slice(1).map(Number), C.SPEEDS)
  assert.equal(Number(s.match(/maxPages = (\d+)/)[1]), C.MAX_PAGES)
  assert.equal(Number(s.match(/static let steps = (\d+)/)[1]), C.STEPS)
  assert.match(s, /maxNameLength = 16\b/)
  assert.match(s, /channel: UInt8 \{ \[0, 1, 2, 9\]/)
})
test('sound names match Sounds.swift', () => {
  const s = swift('Core/Sounds'), names = t => [...t.matchAll(/(?:Sound|DrumKit)\(name: "(\w+)"/g)].map(m => m[1])
  const part = (a, b) => names(s.slice(s.indexOf(a), s.indexOf(b)))
  assert.deepEqual([part('case .lead: [', 'case .harmony: ['), part('case .harmony: [', 'case .bass: ['), part('case .bass: [', 'case .drums: ['), names(s.slice(s.indexOf('static let all')))], C.SOUND_NAMES)
})
test('starters match Starters.swift', () => {
  const s = swift('Core/Starters')
  const re = /make\("([^"]+)", (\d+), \.(\w+), (\d+), sounds: \[([^\]]+)\],\s*lead: \[([^\]]+)\],\s*harmony: \[([^\]]+)\],\s*bass: \[([^\]]+)\],\s*drums: \[([^\]]+)\]/g
  const found = [...s.matchAll(re)].map(([, name, speed, mood, key, sounds, l, h, b, d]) => C.newLoop({ name, speed: +speed, mood, key: +key, sounds: list(sounds),
    pages: list(l).map((_, i) => [C.tune(list(l)[i]), C.tune(list(h)[i]), C.tune(list(b)[i]), C.beat(list(d)[i])]) }))
  assert.equal(found.length, 8)
  assert.deepEqual(C.STARTERS, found)
})
test('the first loop matches Loop.swift', () => {
  const s = swift('Core/Loop'), demo = s.slice(s.indexOf('return Loop(name: "First loop"'), s.indexOf('extension Loop {'))
  const level = { '.soft': 0, '.medium': 1, '.loud': 2 }
  const lines = [...demo.matchAll(/^ +\[(n\(.*\))\],$/gm)].map(m => [...m[1].matchAll(/n\(([^)]+)\)/g)].map(([, a]) => {
    const [step, row, len = 1, v = '.medium', rep = 1] = a.split(', ')
    return C.note(+step, +row, +len, level[v], +rep)
  }))
  assert.equal(lines.length, 8)
  assert.deepEqual(C.firstLoop().pages.flat().map(sorted), lines.map(sorted))
})
test('other numbers the guide states', () => {
  assert.match(swift('Sound/Player'), /backgroundLimit = 30\.0 \* 60/)
  assert.match(swift('App/AppModel'), /undoStack\.count > 60/)
  assert.match(swift('UI/GridView'), /holdSeconds = 0\.45/)
  assert.equal([...swift('UI/Palette').matchAll(/Palette\("/g)].length, 13)
})
test('the More controls section matches the app', () => {
  const card = swift('UI/CardView'), model = swift('App/AppModel'), loop = swift('Core/Loop'), tweaks = swift('Core/Tweaks')
  const more = html('guide.html').match(/<section id="more">([\s\S]*?)<\/section>/)[1]
  const part = (a, b) => card.slice(card.indexOf(a), card.indexOf(b))
  const titles = s => [...s.matchAll(/Choices\(title: "([^"]+)"/g)].map(m => m[1])
  const rows = [...more.matchAll(/<tr><th>([^<]+)<\/th><td>/g)].map(m => m[1])
  assert.deepEqual(rows, titles(part('private struct SoundTweaks', 'private struct DrumTweaks')))
  assert.deepEqual(titles(part('private struct DrumTweaks', 'private struct HelpCard')), ['Drum', 'Length', 'Pitch', 'Volume'])
  for (const words of ['Tweak this sound', 'Tweak a drum', 'More controls', 'Same as the loop', 'Use one mood for all', 'Back to ', 'Mood on page '])
    assert.ok(card.includes(words) && html('guide.html').includes(words), words)
  assert.match(tweaks, /layer == \.bass \? \[\.round, \.buzzy, \.deep, \.full\] : \[\.thin, \.bright, base == \.organ \? \.organ : \.full, \.soft\]/)
  assert.match(model, /moreControls = defaults\.bool\(forKey: "moreControls"\)/)      // off until turned on
  assert.match(model, /pages\[page\]\.layers = Page\(\)\.layers/)                    // clearing keeps the mood
  assert.match(loop, /pages\[page\]\.mood \?\? mood/)
  assert.match(loop, /isTweaked\(layer\) \? " \+"/)
})
test('every sound renders cleanly', () => {
  for (let layer = 0; layer < 4; layer++) C.SOUND_NAMES[layer].forEach((_, i) => {
    const loop = C.newLoop(); loop.sounds[layer] = i
    for (let row = 0; row < C.rowsOf(layer); row++) {
      const peak = render(voice(loop, layer, row, 2, .3), 48000).reduce((m, x) => Math.max(m, Math.abs(x)), 0)
      assert.ok(peak > .05 && peak < 1.5, `${C.LAYERS[layer]} ${i} row ${row}: ${peak}`)
    }
  })
})
