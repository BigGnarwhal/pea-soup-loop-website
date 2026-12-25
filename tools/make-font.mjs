// Draws the site's lettering, "Split Pea", and writes it as a TrueType font.
// Every letter below was drawn for this site.
//   node tools/make-font.mjs
// Rows run top to bottom: seven above the baseline, then up to two below it.
import { writeFileSync } from 'node:fs'

const G = {
A:'.###./#...#/#...#/#####/#...#/#...#/#...#', B:'####./#...#/#...#/####./#...#/#...#/####.',
C:'.###./#...#/#..../#..../#..../#...#/.###.', D:'####./#...#/#...#/#...#/#...#/#...#/####.',
E:'#####/#..../#..../####./#..../#..../#####', F:'#####/#..../#..../####./#..../#..../#....',
G:'.###./#...#/#..../#.###/#...#/#...#/.###.', H:'#...#/#...#/#...#/#####/#...#/#...#/#...#',
I:'###/.#./.#./.#./.#./.#./###', J:'..###/...#./...#./...#./...#./#..#./.##..',
K:'#...#/#..#./#.#../##.../#.#../#..#./#...#', L:'#..../#..../#..../#..../#..../#..../#####',
M:'#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#', N:'#...#/##..#/#.#.#/#..##/#...#/#...#/#...#',
O:'.###./#...#/#...#/#...#/#...#/#...#/.###.', P:'####./#...#/#...#/####./#..../#..../#....',
Q:'.###./#...#/#...#/#...#/#.#.#/#..#./.##.#', R:'####./#...#/#...#/####./#.#../#..#./#...#',
S:'.####/#..../#..../.###./....#/....#/####.', T:'#####/..#../..#../..#../..#../..#../..#..',
U:'#...#/#...#/#...#/#...#/#...#/#...#/.###.', V:'#...#/#...#/#...#/#...#/#...#/.#.#./..#..',
W:'#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#', X:'#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
Y:'#...#/#...#/.#.#./..#../..#../..#../..#..', Z:'#####/....#/...#./..#../.#.../#..../#####',
a:'...../...../.###./....#/.####/#...#/.####', b:'#..../#..../####./#...#/#...#/#...#/####.',
c:'..../..../.###/#.../#.../#.../.###', d:'....#/....#/.####/#...#/#...#/#...#/.####',
e:'...../...../.###./#...#/#####/#..../.####', f:'..##/.#../####/.#../.#../.#../.#..',
g:'...../...../.####/#...#/#...#/#...#/.####/....#/.###.', h:'#..../#..../####./#...#/#...#/#...#/#...#',
i:'#/./#/#/#/#/#', j:'..#/.../..#/..#/..#/..#/..#/..#/##.',
k:'#.../#.../#..#/#.#./##../#.#./#..#', l:'#./#./#./#./#./#./.#',
m:'...../...../####./#.#.#/#.#.#/#.#.#/#.#.#', n:'...../...../####./#...#/#...#/#...#/#...#',
o:'...../...../.###./#...#/#...#/#...#/.###.', p:'...../...../####./#...#/#...#/#...#/####./#..../#....',
q:'...../...../.####/#...#/#...#/#...#/.####/....#/....#', r:'..../..../#.##/##../#.../#.../#...',
s:'..../..../.###/#.../.##./...#/###.', t:'.#../.#../####/.#../.#../.#../..##',
u:'...../...../#...#/#...#/#...#/#...#/.####', v:'...../...../#...#/#...#/#...#/.#.#./..#..',
w:'...../...../#.#.#/#.#.#/#.#.#/#.#.#/.####', x:'...../...../#...#/.#.#./..#../.#.#./#...#',
y:'...../...../#...#/#...#/#...#/#...#/.####/....#/.###.', z:'..../..../####/...#/.##./#.../####',
0:'.###./#...#/#..##/#.#.#/##..#/#...#/.###.', 1:'.#./##./.#./.#./.#./.#./###',
2:'.###./#...#/....#/..##./.#.../#..../#####', 3:'.###./#...#/....#/..##./....#/#...#/.###.',
4:'...#./..##./.#.#./#..#./#####/...#./...#.', 5:'#####/#..../####./....#/....#/#...#/.###.',
6:'.###./#..../#..../####./#...#/#...#/.###.', 7:'#####/....#/...#./..#../..#../..#../..#..',
8:'.###./#...#/#...#/.###./#...#/#...#/.###.', 9:'.###./#...#/#...#/.####/....#/....#/.###.',
'.':'././././././#', ',':'../../../../../../.#/#.', ':':'././#/./././#', ';':'../../.#/../../../.#/#.',
'!':'#/#/#/#/#/./#', '?':'.###./#...#/....#/..##./..#../...../..#..', "'":'#/#', '\u2019':'.#/.#/#.',
'"':'#.#/#.#', '-':'..../..../..../####', '+':'...../..#../..#../#####/..#../..#..', '=':'..../..../####/..../####',
'#':'.#.#./.#.#./#####/.#.#./#####/.#.#./.#.#.', '/':'....#/....#/...#./..#../.#.../#..../#....',
'(':'.#/#./#./#./#./#./.#', ')':'#./.#/.#/.#/.#/.#/#.', '&':'.##../#..#./.##../.#.../#.#.#/#..#./.##.#',
}
const PX = 100, EM = 1000
const chars = Object.keys(G).sort((a, b) => a.codePointAt(0) - b.codePointAt(0))
const glyphs = [{ rows: ['####', '#..#', '#..#', '#..#', '#..#', '#..#', '####'] }, { rows: [], adv: 400, code: 32 },
  ...chars.map(c => ({ rows: G[c].split('/'), code: c.codePointAt(0) }))]

const u16 = v => [(v >> 8) & 255, v & 255], u32 = v => [...u16(v >>> 16), ...u16(v & 65535)]
const pad = a => { while (a.length % 4) a.push(0); return a }

for (const g of glyphs) {
  const w = g.rows[0]?.length ?? 0, on = (r, c) => g.rows[r]?.[c] === '#'
  g.rows.forEach(r => { if (r.length !== w) throw Error(`uneven rows in ${String.fromCodePoint(g.code)}`) })
  g.adv ??= (w + 1) * PX
  // Runs across and runs down overlap, so no seams show between pixels.
  const rects = []
  for (let r = 0; r < g.rows.length; r++) for (let c = 0; c < w; c++) {
    if (!on(r, c)) continue
    if (!on(r, c - 1)) { let e = c; while (on(r, e + 1)) e++; rects.push([c, r, e + 1, r + 1]) }
    if (!on(r - 1, c)) { let e = r; while (on(e + 1, c)) e++; if (e > r) rects.push([c, r, c + 1, e + 1]) }
  }
  if (!rects.length) { g.data = []; g.box = [0, 0, 0, 0]; g.n = 0; continue }
  const pts = rects.flatMap(([x0, y0, x1, y1]) => { const [l, t, r, b] = [x0 * PX, (7 - y0) * PX, x1 * PX, (7 - y1) * PX]; return [[l, b], [l, t], [r, t], [r, b]] })
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1])
  g.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
  g.n = rects.length
  let px = 0, py = 0; const dx = [], dy = []
  for (const [x, y] of pts) { dx.push(...u16(x - px)); dy.push(...u16(y - py)); px = x; py = y }
  g.data = pad([...u16(rects.length), ...g.box.flatMap(u16), ...rects.flatMap((_, i) => u16(i * 4 + 3)), ...u16(0), ...pts.map(() => 1), ...dx, ...dy])
}
const all = i => glyphs.map(g => g.box[i])
const box = [Math.min(...all(0)), Math.min(...all(1)), Math.max(...all(2)), Math.max(...all(3))]
let at = 0; const loca = [0]; for (const g of glyphs) loca.push(at += g.data.length)

const coded = glyphs.map((g, i) => [g.code, i]).filter(x => x[0]).sort((a, b) => a[0] - b[0])
const segs = []
for (const [c, i] of coded) { const s = segs.at(-1); if (s && c === s.end + 1 && i - c === s.delta) s.end = c; else segs.push({ start: c, end: c, delta: i - c }) }
segs.push({ start: 65535, end: 65535, delta: 1 })
const p2 = 2 ** Math.floor(Math.log2(segs.length))
const sub = [...u16(segs.length * 2), ...u16(p2 * 2), ...u16(Math.log2(p2)), ...u16((segs.length - p2) * 2),
  ...segs.flatMap(s => u16(s.end)), 0, 0, ...segs.flatMap(s => u16(s.start)), ...segs.flatMap(s => u16(s.delta)), ...segs.flatMap(() => [0, 0])]
const cmap = [...u16(0), ...u16(1), ...u16(3), ...u16(1), ...u32(12), ...u16(4), ...u16(sub.length + 6), ...u16(0), ...sub]

const names = [[1, 'Split Pea'], [2, 'Regular'], [3, 'Split Pea 1'], [4, 'Split Pea'], [5, 'Version 1.0'], [6, 'SplitPea-Regular']]
let text = []; const recs = names.flatMap(([id, s]) => { const b = [...s].flatMap(c => u16(c.charCodeAt(0))); const r = [3, 1, 0x409, id, b.length, text.length].flatMap(u16); text.push(...b); return r })
const wide = Math.max(...glyphs.map(g => g.adv))
const T = {
  'OS/2': [u16(4), u16(500), u16(400), u16(5), u16(0), ...[600, 600, 0, 0, 600, 600, 0, 300, 100, 300].map(u16), u16(0), Array(10).fill(0), Array(16).fill(0),
    [...'PEAS'].map(c => c.charCodeAt(0)), u16(64), u16(32), u16(coded.at(-1)[0]), u16(800), u16(-200), u16(0), u16(900), u16(300), u32(1), u32(0), u16(500), u16(700), u16(0), u16(32), u16(1)].flat(),
  cmap,
  glyf: glyphs.flatMap(g => g.data),
  head: [u32(0x10000), u32(0x10000), u32(0), u32(0x5F0F3CF5), u16(3), u16(EM), Array(16).fill(0), ...box.map(u16), u16(0), u16(10), u16(2), u16(1), u16(0)].flat(),
  hhea: [u32(0x10000), u16(900), u16(-300), u16(0), u16(wide), u16(0), u16(0), u16(box[2]), u16(1), Array(14).fill(0), u16(glyphs.length)].flat(),
  hmtx: glyphs.flatMap(g => [...u16(g.adv), ...u16(g.box[0])]),
  loca: loca.flatMap(u32),
  maxp: [u32(0x10000), u16(glyphs.length), u16(Math.max(...glyphs.map(g => g.n * 4))), u16(Math.max(...glyphs.map(g => g.n))), u16(0), u16(0), u16(2), Array(16).fill(0)].flat(),
  name: [...u16(0), ...u16(names.length), ...u16(6 + names.length * 12), ...recs, ...text],
  post: [...u32(0x30000), ...Array(28).fill(0)],
}
const sum = a => { let s = 0; for (let i = 0; i < a.length; i += 4) s = (s + ((a[i] << 24 | a[i + 1] << 16 | a[i + 2] << 8 | a[i + 3]) >>> 0)) >>> 0; return s }
const tags = Object.keys(T).sort((a, b) => a < b ? -1 : 1), k = 2 ** Math.floor(Math.log2(tags.length))
const dir = [...u32(0x10000), ...u16(tags.length), ...u16(k * 16), ...u16(Math.log2(k)), ...u16((tags.length - k) * 16)], body = []
let off = 12 + tags.length * 16, headAt = 0
for (const t of tags) {
  const len = T[t].length, d = pad([...T[t]])
  if (t === 'head') headAt = off
  dir.push(...[...t].map(c => c.charCodeAt(0)), ...u32(sum(d)), ...u32(off), ...u32(len))
  body.push(...d); off += d.length
}
const file = [...dir, ...body]
file.splice(headAt + 8, 4, ...u32((0xB1B0AFBA - sum(file)) >>> 0))
writeFileSync(new URL('../assets/split-pea.ttf', import.meta.url), Uint8Array.from(file))
console.log(`${glyphs.length} glyphs, ${file.length} bytes`)
