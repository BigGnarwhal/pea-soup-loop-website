// The music rules of Pea Soup Loop, copied from the app's Sources/Core.
// tests/facts.test.mjs reads the app's code and fails if the two drift apart.

export const STEPS = 8, MAX_PAGES = 8, SPEEDS = [60, 200]
export const LAYERS = ['Lead', 'Harmony', 'Bass', 'Drums'], DRUMS = 3
export const BASE = [72, 60, 36, 0]
export const DRUM_NAMES = ['Crash', 'Hat', 'Snare', 'Kick']
export const LOUDNESS = ['Soft', 'Medium', 'Loud']
export const MOODS = {
  bright: [0, 2, 4, 5, 7, 9, 11, 12],
  dark: [0, 2, 3, 5, 7, 8, 10, 12],
  dreamy: [0, 2, 4, 6, 7, 9, 11, 12],
  spooky: [0, 1, 4, 5, 7, 8, 11, 12],
}
export const SOUND_NAMES = [
  ['Classic', 'Thin', 'Round', 'Flute', 'Bell', 'Sparkle'],
  ['Soft', 'Pluck', 'Organ', 'Choir', 'Thin', 'Sparkle'],
  ['Round', 'Buzz', 'Deep', 'Punch', 'Wobble', 'Square'],
  ['Classic', 'Tight', 'Boomy', 'Crunchy'],
]
export const rowsOf = layer => layer === DRUMS ? 4 : 8

const NATURALS = [0, 2, 4, 5, 7, 9, 11], WHITE = { 0: 'C', 2: 'D', 4: 'E', 5: 'F', 7: 'G', 9: 'A', 11: 'B' }
const signed = x => { const m = ((x % 12) + 12) % 12; return m > 6 ? m - 12 : m }

/** Names for the eight rows, low to high. */
export function scaleNames(key, mood) {
  let best
  for (let root = 0; root < 7; root++) {
    const shift = signed(key - NATURALS[root])
    if (Math.abs(shift) > 1) continue
    let cost = shift > 0 ? 1 : 0
    const names = MOODS[mood].map((semi, i) => {
      const pitch = (key + semi) % 12, acc = signed(pitch - NATURALS[(root + i) % 7])
      cost += Math.abs(acc) * 2 + (Math.abs(acc) > 1 ? 10 : 0)
      return WHITE[pitch] ?? (acc > 0 ? WHITE[(pitch + 11) % 12] + '#' : WHITE[(pitch + 1) % 12] + 'b')
    })
    if (!best || cost < best.cost) best = { cost, names }
  }
  return best.names
}
export const rowNames = (loop, layer) => layer === DRUMS ? DRUM_NAMES : scaleNames(loop.key, loop.mood).reverse()
export const midiNote = (loop, layer, row) => BASE[layer] + loop.key + MOODS[loop.mood][7 - row]

// MARK: Notes and pages

export const note = (step, row, length = 1, loudness = 1, repeats = 1) => ({ step, row, length, loudness, repeats })
export const emptyPage = () => [[], [], [], []]
export const newLoop = (more = {}) => ({ name: 'Loop', speed: 112, mood: 'bright', key: 0, sounds: [0, 0, 0, 0], pages: [emptyPage()], ...more })
export const copy = x => structuredClone(x)
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
export const isEmpty = page => page.every(l => !l.length)
export const covers = (n, step) => step >= n.step && step < n.step + n.length
export const noteAt = (notes, step, row) => notes.find(n => n.row === row && covers(n, step))
export function maxLength(notes, n, layer) {
  if (layer === DRUMS) return 1
  return Math.min(STEPS, ...notes.filter(o => o.row === n.row && o.step > n.step).map(o => o.step)) - n.step
}

/** A digit is a step of the scale (0 low to 7 high), - holds, . is silence, / stacks lines. */
export function tune(text) {
  return text.split('/').flatMap(line => {
    const out = [];
    [...line].forEach((c, step) => {
      if (c >= '0' && c <= '7') out.push(note(step, 7 - Number(c)))
      if (c === '-' && out.length) out.at(-1).length++
    })
    return out
  })
}
/** c crash, h hat, S snare, K kick. */
export const beat = text => text.split('/').flatMap(line => [...line].flatMap((c, step) => {
  const row = 'chSK'.indexOf(c)
  return row < 0 ? [] : [note(step, row, 1, row === 1 ? 0 : 1)]
}))

const starter = (name, speed, mood, key, sounds, lead, harmony, bass, drums) =>
  newLoop({ name, speed, mood, key, sounds, pages: lead.map((_, i) => [tune(lead[i]), tune(harmony[i]), tune(bass[i]), beat(drums[i])]) })

export const STARTERS = [
  starter('Adventure', 132, 'bright', 7, [0, 0, 0, 0],
    ['42045--4', '6-46--54', '7-57--52', '5-345-4-'],
    ['..2...2./..0...0.', '..4...4./..1...1.', '..5...5./..2...2.', '..5...5./..3...3.'],
    ['0.0.0.04', '4.4.4.45', '5.5.5.54', '3.3.3.34'],
    ['K.h.S.h./c.......', 'K.hKS.h.', 'K.h.S.h.', 'K.hKS.SS']),
  starter('Night walk', 92, 'dark', 9, [2, 1, 0, 1],
    ['4-..2-34', '5-..4-2.', '4-..6-4.', '3-1.3-4.'],
    ['0.2.4.2.', '2.5.7.5.', '2.4.6.4.', '1.3.6.3.'],
    ['0--.0-0.', '5--.5-5.', '2--.2-2.', '6--.6-4.'],
    ['K..hS..h', 'K..hS.hh', 'K..hS..h', 'K.K.S.hh']),
  starter('Big boss', 168, 'spooky', 4, [1, 4, 1, 3],
    ['0.01.04.', '0.01.054', '4.45.47.', '6.5.4.1.'],
    ['4...4.../0...0...', '5...5.../1...1...', '4...4.../2...2...', '5...5.../1...1...'],
    ['00.000.1', '00.000.1', '00.000.4', '11.111.1'],
    ['K.KhS.Kh/c.......', 'K.KhS.Kh', 'K.KhS.Kh', 'KKS.KKSS']),
  starter('Daydream', 84, 'dreamy', 5, [3, 3, 2, 1],
    ['4---3-2-', '5---4---', '6---5-3-', '4-------'],
    ['0---2---/4-------', '1---3---/5-------', '1---3---/6-------', '0---2---/4-------'],
    ['0-------', '1-------', '1---4---', '0---4---'],
    ['K...h...', '....h.h.', 'K...h...', '....h.h.']),
  starter('Arcade', 176, 'bright', 0, [5, 1, 3, 0],
    ['0.2.4.7.', '7.5.4.2.', '3.5.7.5.', '4.6.4.1.'],
    ['.4.4.4.4/.2.2.2.2', '.4.4.4.4/.2.2.2.2', '.5.5.5.5/.3.3.3.3', '.6.6.6.6/.4.4.4.4'],
    ['0.7.0.7.', '5.5.5.5.', '3.3.3.3.', '4.4.4.4.'],
    ['K.S.K.S./.h.h.h.h', 'K.S.K.S./.h.h.h.h', 'K.S.K.S./.h.h.h.h', 'K.S.KKSS/c.......']),
  starter('Haunted', 76, 'spooky', 2, [4, 3, 2, 2],
    ['7..6..4.', '5..4..1.', '7..6..4.', '1---0---'],
    ['0-------', '1-------', '2-------/4-------', '0-------/4-------'],
    ['0---....', '1---....', '0---....', '0---4---'],
    ['K......h', 'K...h...', 'K......h', 'K...S...']),
  starter('Rainy day', 104, 'dark', 2, [4, 2, 0, 1],
    ['7.4.2.4.', '7.5.2.5.', '6.4.2.4.', '6.3.1.3.'],
    ['2-------/4-------', '2-------/5-------', '2-------/4-------', '1-------/3-------'],
    ['0..0..0.', '5..5..5.', '2..2..2.', '6..6..6.'],
    ['K.h.S.h.', 'K.h.S.hh', 'K.h.S.h.', 'K.h.S.hS']),
  starter('Victory', 144, 'bright', 5, [0, 5, 5, 0],
    ['444-2-4-', '555-3-5-', '666-4-6-', '7-------'],
    ['222-0-2-', '333-0-3-', '444-1-4-', '4-------/2-------'],
    ['000-0-0-', '333-3-3-', '444-4-4-', '0-4-0---'],
    ['KKK.S.K./c.......', 'KKK.S.K.', 'KKK.S.SS', 'K...S.../c.......']),
]

/** The loop a new player meets first. */
export const firstLoop = () => {
  const hat = (...steps) => steps.map(s => note(s, 1, 1, 0))
  return newLoop({ name: 'First loop', mood: 'dark', pages: [
    [
      [note(0, 3), note(1, 2, 2), note(3, 0), note(4, 1), note(5, 3), note(7, 4)],
      [note(1, 5), note(3, 3), note(5, 5), note(7, 3)],
      [note(0, 7), note(2, 7), note(4, 5), note(6, 6)],
      [note(0, 3), note(2, 2), note(4, 3), note(6, 2), ...hat(1, 3, 5), note(7, 1, 1, 0, 2)],
    ],
    [
      [note(0, 5, 2), note(2, 4), note(3, 3), note(5, 5), note(6, 7, 2)],
      [note(1, 4), note(3, 2), note(5, 3), note(7, 1)],
      [note(0, 4), note(2, 4), note(4, 3), note(6, 3)],
      [note(0, 3), note(2, 2), note(3, 3), note(4, 3), note(6, 2, 1, 2, 2), ...hat(1, 5)],
    ],
  ] })
}

// MARK: "Write a part for me"

const pick = a => a[Math.floor(Math.random() * a.length)]
export function chordFor(loop, page) {
  const first = [...loop.pages[page][2]].sort((a, b) => a.step - b.step || b.row - a.row)[0]
  const root = first ? (7 - first.row) % 7 : [0, 5, 3, 4][page % 4]
  return [root, (root + 2) % 7, (root + 4) % 7]
}
export function writePart(loop, page, layer) {
  if (layer === DRUMS) return beat(pick(['K.h.S.h.', 'K.hKS.h.', 'K..KS..h', 'K.K.S.hh/.h......', 'K.S.K.S./.h.h.h.h', 'K.hhS.hS', 'K.KhS.Kh/c.......', 'K...S...']))
  const chord = chordFor(loop, page)
  if (layer === 2) return tune(pick(['r.r.r.r.', 'r--.r-f.', 'r.rr.rf.', 'r..r..f.', 'rr.rrr.f', 'r---f---']).replaceAll('r', chord[0]).replaceAll('f', chord[2]))
  if (layer === 1) {
    const shape = pick(['x-------', '..x...x.', '.x.x.x.x', 'x---x---', 'x..x..x.'])
    return pick([[chord[1], chord[2]], [chord[0], chord[1]]]).flatMap(d => tune(shape.replaceAll('x', d)))
  }
  let at = pick(chord)
  return tune([...pick(['x-x-xx--', 'x.xxx.x.', 'xxx-x-x-', 'x--xx--x', 'x-.xx-x.', 'xx.xx.x-'])].map((c, step) => {
    if (c !== 'x') return c
    if (step % 4 === 0) {
      const near = Math.min(...chord.map(d => Math.abs(d - at)))
      at = pick(chord.filter(d => Math.abs(d - at) === near))
    } else at = Math.min(7, Math.max(0, at + pick([-2, -1, -1, 1, 1, 2])))
    return at
  }).join(''))
}
