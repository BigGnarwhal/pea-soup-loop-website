// The playable grid. It behaves like the app's: tap, slide and hold all mean the same thing.
import * as C from './core.js'
import { Player } from './player.js'

const INK = '#0F380F', SHADE = '#306230', FAINT = '#8BAC0F', PAPER = '#9BBC0F', B = 2
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e }

// MARK: Drawing, from the app's GridView and LayerShape

function shapeRows(layer, x, y, w, h) {
  if (layer === 0) return [[x, y, w, h]]
  if (layer === 2) { const t = Math.max(B * 2, Math.round(h * .44 / B) * B); return [[x, y + h - t, w, t]] }
  if (layer === 1) {
    const n = Math.max(2, Math.floor(h / B)), deep = Math.min(n >> 1, Math.max(1, Math.floor(Math.floor(w / B) / 3)))
    return Array.from({ length: n }, (_, i) => { const d = Math.floor(Math.abs(i + .5 - n / 2) / (n / 2) * deep) * B; return [x + d, y + i * h / n, w - d * 2, h / n + .5] })
  }
  const n = Math.max(3, Math.floor(Math.min(w, h) / B)), side = n * B, r = n / 2
  const left = Math.round(x + (w - side) / 2), top = Math.round(y + (h - side) / 2)
  return Array.from({ length: n }, (_, i) => { const v = i + .5 - r, d = Math.round(r - Math.sqrt(r * r - v * v)) * B; return [left + d, top + i * B, side - d * 2, B] })
}
function sized(canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight, dpr = window.devicePixelRatio || 1
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr)
  const g = canvas.getContext('2d')
  g.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0)
  return [g, w, h]
}
function drawGrid(canvas, page, layer, now) {
  if (!canvas.clientWidth) return
  const [g, w, h] = sized(canvas), rows = C.rowsOf(layer)
  const X = s => B + Math.round((w - B * 2) * s / 8), Y = r => B + Math.round((h - B * 2) * r / rows)
  const fill = (c, ...r) => { g.fillStyle = c; g.fillRect(...r) }
  fill(INK, 0, 0, w, h); fill(PAPER, B, B, w - B * 2, h - B * 2)
  for (let s = 1; s < 8; s++) if (s !== 4) fill(FAINT, X(s) - B, B, B, h - B * 2)
  for (let r = 1; r < rows; r++) fill(FAINT, B, Y(r) - B, w - B * 2, B)
  fill(SHADE, X(4) - B, B, B, h - B * 2)
  const cell = n => [X(n.step), Y(n.row), X(n.step + n.length) - X(n.step), Y(n.row + 1) - Y(n.row)]
  // Drawn once normally, then again inside the playing column with light and dark swapped.
  const paint = lit => {
    if (layer !== C.DRUMS) for (const other of [0, 1, 2]) if (other !== layer) for (const n of page[other]) {
      const [x, y, cw, ch] = cell(n), side = Math.round(cw / n.length * .24), c = lit ? PAPER : SHADE
      const l = x + side, t = Math.round(y + ch / 2 - B * 2.5), rw = cw - side * 2 - B, rh = B * 4
      fill(c, l, t, rw, B); fill(c, l, t + rh - B, rw, B); fill(c, l, t, B, rh); fill(c, l + rw - B, t, B, rh)
    }
    for (const n of page[layer]) {
      const ink = lit ? PAPER : INK, gap = n.loudness === 2 ? 0 : B * 2
      let [x, y, cw, ch] = cell(n); x += gap; y += gap; cw -= gap * 2 + B; ch -= gap * 2 + B
      const shape = shapeRows(layer, x, y, cw, ch)
      g.save(); g.beginPath(); shape.forEach(r => g.rect(...r)); g.clip()
      if (n.loudness === 0) {
        fill(lit ? SHADE : FAINT, x, y, cw, ch)
        for (let j = 0; j * B <= ch; j++) for (let i = j % 2; i * B <= cw; i += 2) fill(ink, x + i * B, y + j * B, B, B)
      } else fill(ink, x, y, cw, ch)
      const left = Math.min(...shape.map(r => r[0])), right = Math.max(...shape.map(r => r[0] + r[2]))
      for (let k = 1; k < n.repeats; k++) fill(lit ? SHADE : PAPER, Math.round(left + (right - left) * k / n.repeats) - B / 2, y, B, ch)
      g.restore()
    }
  }
  paint(false)
  if (now != null) {
    g.save(); g.beginPath(); g.rect(X(now), B, X(now + 1) - X(now), h - B * 2); g.clip()
    fill(SHADE, 0, 0, w, h); paint(true); g.restore()
  }
}
function drawMini(canvas, page, on) {
  if (!canvas.clientWidth) return
  const [g, w, h] = sized(canvas)
  g.fillStyle = on ? PAPER : INK
  page.forEach((notes, l) => notes.forEach(n => g.fillRect(n.step * w / 8, n.row * h / C.rowsOf(l), n.length * w / 8 - 1, 2)))
}
function layerIcon(layer) {
  const canvas = el('canvas', { className: 'icon', width: 36, height: 28 }), g = canvas.getContext('2d')
  g.scale(2, 2)
  const paint = on => { g.clearRect(0, 0, 18, 14); g.fillStyle = on ? PAPER : INK; (layer === 0 ? [[2, 0, 14, 14]] : shapeRows(layer, 0, 0, 18, 14)).forEach(r => g.fillRect(...r)) }
  return { canvas, paint }
}

// MARK: The widget

let ids = 0
export class Widget {
  /** `show` lists the controls: layers pages edit hear only mood key speed sound write starters. */
  constructor(root, { loop, layer = 0, show = [], goals = [], done = '' }) {
    Object.assign(this, { root, start: loop, show: new Set(show), goals: goals.map(g => ({ ...g })), doneText: done, firstLayer: layer, id: ++ids })
    this.reset()
    this.player = new Player(() => ({ loop: this.loop, onlyLayer: this.onlyLayer ? this.layer : null, onlyPage: this.onlyPage ? this.page : null }),
      (page, step) => { this.now = page == null ? null : { page, step }; if (page == null) this.draw(); else { this.drawCanvas(); this.markPages() } })
    this.build()
    this.draw()
    new ResizeObserver(() => { this.drawCanvas(); this.drawMinis() }).observe(this.canvas)
  }

  reset() {
    this.loop = this.start(); this.layer = this.firstLayer; this.page = 0; this.undo = []
    this.selected = null; this.onlyLayer = this.onlyPage = false; this.now = null
    this.seen = { moods: new Set([this.loop.mood]), wrote: new Set(), played: false }
  }
  get notes() { return this.loop.pages[this.page][this.layer] }

  /** Any change, kept as one step of undo. */
  change(edit) {
    this.closeCard(false)
    const before = C.copy(this.loop)
    edit(this.loop)
    this.commit(before)
  }
  commit(before) {
    if (!C.same(before, this.loop)) { this.undo.push(before); if (this.undo.length > 60) this.undo.shift() }
    this.page = Math.min(this.page, this.loop.pages.length - 1)
    if (this.selected && !this.picked()) this.selected = null
    this.draw()
  }
  picked() { return this.selected && C.noteAt(this.notes, this.selected.step, this.selected.row) }

  // MARK: Building

  button(text, act, cls = '') {
    const b = el('button', { type: 'button', className: `btn ${cls}`, onclick: act })
    b.append(...[text].flat())
    return b
  }
  build() {
    const has = k => this.show.has(k), parts = []
    this.root.className += ' widget'
    this.root.setAttribute('role', 'group')

    if (has('starters')) {
      this.starters = C.STARTERS.map(s => this.button(s.name, () => {
        const on = this.player.isPlaying
        this.player.stop(); this.loop = C.copy(s); this.undo = []; this.page = 0; this.selected = null
        if (on) this.player.play()
        this.draw()
      }))
      parts.push(el('div', { className: 'row four starters' }, ...this.starters))
    }
    if (has('layers')) {
      this.tabs = C.LAYERS.map((name, i) => {
        const icon = layerIcon(i), b = this.button([icon.canvas, el('span', { textContent: name })], () => { this.closeCard(false); this.layer = i; this.draw() }, 'tab')
        b.icon = icon
        return b
      })
      parts.push(el('div', { className: 'row four' }, ...this.tabs))
    }

    this.names = el('div', { className: 'names' }); this.names.ariaHidden = 'true'
    this.canvas = el('canvas'); this.canvas.ariaHidden = 'true'
    this.cells = el('div', { className: 'cells' })
    parts.push(el('div', { className: 'grid' }, this.names, el('div', { className: 'board' }, this.canvas, this.cells)))
    this.touches()
    this.card = el('div', { className: 'card', hidden: true })
    parts.push(this.card)

    if (has('pages')) { this.pageRow = el('div', { className: 'row pages' }); parts.push(this.pageRow) }

    const steppers = []
    if (has('mood')) {
      this.moods = Object.keys(C.MOODS).map(m => this.button(m[0].toUpperCase() + m.slice(1), () => { this.seen.moods.add(m); this.change(l => { l.mood = m }) }))
      parts.push(el('div', { className: 'row four' }, ...this.moods)); this.moods[0].parentNode.role = 'group'; this.moods[0].parentNode.ariaLabel = 'Mood'
    }
    if (has('key')) steppers.push(this.keyStep = this.stepper('Starting note', d => this.change(l => { l.key = (l.key + d + 12) % 12 })))
    if (has('speed')) steppers.push(this.speedStep = this.stepper('Speed', d => this.change(l => { l.speed = Math.min(200, Math.max(60, l.speed + d * 10)) })))
    if (has('sound')) steppers.push(this.soundStep = this.stepper('Sound', d => {
      this.change(l => { const n = C.SOUND_NAMES[this.layer].length; l.sounds[this.layer] = (l.sounds[this.layer] + d + n) % n })
      this.player.taste(this.layer === C.DRUMS ? C.beat('KhSh') : [C.note(0, 7), C.note(1, 5), C.note(2, 3, 2)], this.layer)
    }))
    if (steppers.length) parts.push(el('div', { className: 'row steppers' }, ...steppers))

    const extra = []
    if (has('hear')) extra.push(this.hear = this.button('', () => { this.onlyLayer = !this.onlyLayer; this.draw() }))
    if (has('only')) extra.push(this.only = this.button('', () => { this.onlyPage = !this.onlyPage; this.draw() }))
    if (has('write')) extra.push(this.button('Write a part for me', () => {
      this.seen.wrote.add(this.layer)
      this.change(l => { for (let i = 0; i < 5; i++) { const part = C.writePart(l, this.page, this.layer); if (!C.same(part, this.notes)) { l.pages[this.page][this.layer] = part; break } } })
    }))
    if (extra.length) parts.push(el('div', { className: 'row' }, ...extra))

    this.playButton = this.button('Play', () => {
      if (this.player.isPlaying) this.player.stop(); else { this.player.play(); this.seen.played = true }
      this.draw()
    }, 'on play')
    this.undoButton = this.button('Undo', () => { this.closeCard(false); this.loop = this.undo.pop(); this.page = Math.min(this.page, this.loop.pages.length - 1); this.draw() })
    const last = [this.playButton, this.undoButton]
    if (has('edit')) {
      last.push(this.copyButton = this.button('Copy page', () => { this.change(l => l.pages.splice(this.page + 1, 0, C.copy(l.pages[this.page]))); this.page++; this.draw() }))
      last.push(this.clearButton = this.button('', () => this.change(l => {
        if (C.isEmpty(l.pages[this.page])) { l.pages.splice(this.page, 1); this.page = Math.max(0, this.page - 1) } else l.pages[this.page] = C.emptyPage()
      })))
    } else last.push(this.button('Start over', () => { this.player.stop(); this.reset(); this.goals.forEach(g => { g.met = false }); this.draw() }))
    parts.push(el('div', { className: 'row transport' }, ...last))

    if (this.goals.length) {
      this.goalItems = this.goals.map(g => el('li', {}, el('span', { className: 'box' }), el('span', { textContent: g.text }), el('span', { className: 'sr', textContent: '' })))
      this.praise = el('p', { className: 'praise' }); this.praise.role = 'status'
      parts.push(el('div', { className: 'goals' }, el('h3', { textContent: 'Try it' }), el('ol', {}, ...this.goalItems), this.praise))
    }
    this.root.replaceChildren(...parts)
  }
  stepper(title, act) {
    const value = el('output'), low = this.button('-', () => act(-1)), high = this.button('+', () => act(1))
    low.ariaLabel = `${title} down`; high.ariaLabel = `${title} up`
    const box = el('div', { className: 'stepper' }, el('span', { className: 'title', textContent: title }), low, value, high)
    return Object.assign(box, { value, low, high })
  }

  // MARK: Drawing

  draw() {
    const { loop, layer, page } = this, rows = C.rowsOf(layer), names = C.rowNames(loop, layer), pressed = (b, on) => { b.classList.toggle('on', on); b.ariaPressed = String(on) }
    this.root.classList.toggle('drums', layer === C.DRUMS)
    this.names.replaceChildren(...names.map(n => el('span', { textContent: n })))
    if (this.cells.childElementCount !== rows * 8) {
      this.cells.style.gridTemplateRows = `repeat(${rows}, 1fr)`
      this.cells.replaceChildren(...Array.from({ length: rows * 8 }, (_, i) => el('button', { type: 'button', tabIndex: i ? -1 : 0 })))
    }
    [...this.cells.children].forEach((b, i) => {
      const row = i >> 3, step = i & 7, n = C.noteAt(this.notes, step, row)
      b.ariaLabel = `${names[row]}${layer !== C.DRUMS && row === 0 ? ' high' : ''}, step ${step + 1}${n ? `, ${C.LOUDNESS[n.loudness].toLowerCase()} note${n.length > 1 ? `, ${n.length} steps` : ''}${n.repeats > 1 ? `, ${n.repeats} times` : ''}` : ''}`
      b.ariaPressed = String(!!n)
    })
    this.tabs?.forEach((b, i) => { pressed(b, i === layer); b.icon.paint(i === layer) })
    this.starters?.forEach((b, i) => pressed(b, C.STARTERS[i].name === loop.name))
    this.moods?.forEach((b, i) => pressed(b, Object.keys(C.MOODS)[i] === loop.mood))
    if (this.keyStep) this.keyStep.value.textContent = C.scaleNames(loop.key, loop.mood)[0]
    if (this.speedStep) { this.speedStep.value.textContent = loop.speed; this.speedStep.low.disabled = loop.speed <= 60; this.speedStep.high.disabled = loop.speed >= 200 }
    if (this.soundStep) this.soundStep.value.textContent = C.SOUND_NAMES[layer][loop.sounds[layer]]
    if (this.hear) { this.hear.textContent = this.onlyLayer ? `Hear only ${C.LAYERS[layer]}` : 'Hear all layers'; pressed(this.hear, this.onlyLayer) }
    if (this.only) { this.only.textContent = this.onlyPage ? `Play only page ${page + 1}` : 'Play all pages'; pressed(this.only, this.onlyPage) }
    this.playButton.textContent = this.player.isPlaying ? 'Stop' : 'Play'
    this.undoButton.disabled = !this.undo.length
    if (this.copyButton) {
      this.copyButton.disabled = loop.pages.length >= C.MAX_PAGES
      const empty = C.isEmpty(loop.pages[page])
      this.clearButton.textContent = empty ? 'Remove page' : 'Clear page'
      this.clearButton.disabled = empty && loop.pages.length === 1
    }
    if (this.pageRow) this.drawPages()
    this.drawCard()
    this.drawCanvas()
    this.checkGoals()
  }
  drawCanvas() { drawGrid(this.canvas, this.loop.pages[this.page], this.layer, this.now?.page === this.page ? this.now.step : null) }
  drawPages() {
    // Rebuilding would drop keyboard focus, so put it back.
    const focus = [...this.pageRow.children].indexOf(document.activeElement)
    const buttons = this.loop.pages.map((_, i) => {
      const b = this.button([el('canvas'), el('span', { textContent: i + 1 })], () => { this.closeCard(false); this.page = i; this.draw() }, i === this.page ? 'on' : '')
      b.ariaLabel = `Page ${i + 1}`; b.ariaPressed = String(i === this.page)
      return b
    })
    if (this.loop.pages.length < C.MAX_PAGES) { const add = this.button('+', () => { this.change(l => l.pages.push(C.emptyPage())); this.page = this.loop.pages.length - 1; this.draw() }); add.ariaLabel = 'Add a page'; buttons.push(add) }
    this.pageRow.replaceChildren(...buttons)
    if (focus >= 0) buttons[Math.min(focus, buttons.length - 1)].focus()
    this.drawMinis(); this.markPages()
  }
  drawMinis() { this.pageRow?.querySelectorAll('canvas').forEach((c, i) => drawMini(c, this.loop.pages[i], i === this.page)) }
  markPages() { if (this.pageRow) [...this.pageRow.children].forEach((b, i) => b.classList.toggle('playing', this.now?.page === i)) }

  drawCard() {
    const n = this.picked()
    this.card.hidden = !n
    if (!n) return
    const focus = this.card.contains(document.activeElement) ? document.activeElement.dataset.k : null
    // Everything done while the card is open is one undo, as in the app.
    const set = edit => { edit(this.picked()); this.player.taste([this.picked()], this.layer); this.draw() }
    const choice = (title, options, on, act) => el('div', { className: 'choice' }, el('span', { className: 'title', textContent: title }),
      el('div', { className: 'row' }, ...options.map((t, i) => { const b = this.button(t, () => act(i), i === on ? 'on' : ''); b.ariaPressed = String(i === on); b.ariaLabel = `${title}, ${t}`; b.dataset.k = title + i; return b })))
    const kids = [el('h3', { textContent: 'This note' })]
    if (this.layer !== C.DRUMS) {
      const s = this.stepper('Length', d => set(x => { x.length += d }))
      s.value.textContent = n.length === 1 ? '1 step' : `${n.length} steps`
      s.low.disabled = n.length <= 1; s.high.disabled = n.length >= C.maxLength(this.notes, n, this.layer)
      s.low.dataset.k = 'low'; s.high.dataset.k = 'high'
      kids.push(s)
    }
    kids.push(choice('Loudness', C.LOUDNESS, n.loudness, i => set(x => { x.loudness = i })),
      choice('Repeat', ['Once', '2 x', '3 x', '4 x'], n.repeats - 1, i => set(x => { x.repeats = i + 1 })))
    const done = this.button('Done', () => this.closeCard(), 'on'); done.dataset.k = 'done'
    kids.push(done)
    this.card.replaceChildren(...kids)
    if (focus) this.card.querySelector(`[data-k="${focus}"]:not(:disabled)`)?.focus()
  }
  openCard(step, row, before = C.copy(this.loop)) {
    const n = C.noteAt(this.notes, step, row)
    if (!n) return
    this.closeCard(false)
    this.selected = { step: n.step, row }; this.beforeCard = before
    this.draw()
  }
  closeCard(redraw = true) {
    if (!this.selected) return
    this.selected = null
    const before = this.beforeCard
    this.beforeCard = null
    if (before && !C.same(before, this.loop)) this.undo.push(before)
    if (redraw) this.draw()
  }

  checkGoals() {
    if (!this.goals.length) return
    this.goals.forEach((g, i) => {
      if (!g.met && g.test(this.loop, this)) g.met = true
      this.goalItems[i].classList.toggle('met', !!g.met)
      this.goalItems[i].lastChild.textContent = g.met ? ' Done.' : ''
    })
    const text = this.goals.every(g => g.met) ? this.doneText : ''
    if (this.praise.textContent !== text) this.praise.textContent = text
  }

  // MARK: Tap, slide, hold

  touches() {
    const area = this.cells
    let t = null
    const at = e => { const r = area.getBoundingClientRect(), rows = C.rowsOf(this.layer), clamp = (v, m) => Math.min(m, Math.max(0, Math.floor(v)))
      return { step: clamp((e.clientX - r.left) / r.width * 8, 7), row: clamp((e.clientY - r.top) / r.height * rows, rows - 1) } }
    const heard = () => { if (t?.made && !t.heard) { t.heard = true; this.player.taste([t.note], this.layer) } }
    const end = () => { clearTimeout(t?.hold); t = null }

    area.addEventListener('pointerdown', e => {
      if (t || e.button) return
      this.closeCard()
      const p = at(e), before = C.copy(this.loop), found = C.noteAt(this.notes, p.step, p.row), n = found ?? C.note(p.step, p.row)
      if (!found) this.notes.push(n)
      t = { id: e.pointerId, x: e.clientX, y: e.clientY, before, note: n, made: !found, step: p.step, length: n.length }
      // A finger may be about to scroll the page, so its note sounds when it lifts.
      if (e.pointerType === 'mouse') heard()
      t.hold = setTimeout(() => { if (!t || t.moved) return; const was = t; heard(); end(); this.openCard(was.note.step, was.note.row, was.before) }, 450)
      area.setPointerCapture(e.pointerId)
      this.drawCanvas()
    })
    area.addEventListener('pointermove', e => {
      if (t?.id !== e.pointerId) return
      if (!t.moved && Math.hypot(e.clientX - t.x, e.clientY - t.y) > 12) { t.moved = true; clearTimeout(t.hold) }
      if (!t.moved || this.layer === C.DRUMS) return
      t.note.length = Math.min(C.maxLength(this.notes, t.note, this.layer), Math.max(1, t.length + at(e).step - t.step))
      this.drawCanvas()
    })
    area.addEventListener('pointerup', e => {
      if (t?.id !== e.pointerId) return
      heard()
      this.seen.edited = this.seen.wrote.size > 0
      const { made, moved, note, before } = t
      if (!made && !moved) this.notes.splice(this.notes.indexOf(note), 1)
      end()
      this.commit(before)
    })
    area.addEventListener('pointercancel', e => { if (t?.id !== e.pointerId) return; this.loop = t.before; end(); this.draw() })
    area.addEventListener('contextmenu', e => e.preventDefault())

    // Keyboard and screen readers: every square is a button.
    const square = b => { const i = [...area.children].indexOf(b); return { step: i & 7, row: i >> 3 } }
    area.addEventListener('click', e => {
      if (e.detail || !e.target.matches('button')) return
      const { step, row } = square(e.target), n = C.noteAt(this.notes, step, row)
      this.seen.edited = this.seen.wrote.size > 0
      this.change(() => { if (n) this.notes.splice(this.notes.indexOf(n), 1); else this.notes.push(C.note(step, row)) })
      if (!n) this.player.taste([C.note(step, row)], this.layer)
    })
    area.addEventListener('keydown', e => {
      const { step, row } = square(e.target), move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
      if (move) {
        e.preventDefault()
        const s = step + move[0], r = row + move[1], next = s >= 0 && s < 8 && area.children[r * 8 + s]
        if (next) { e.target.tabIndex = -1; next.tabIndex = 0; next.focus() }
      } else if (e.key === 'Enter' && e.shiftKey) {
        e.preventDefault(); this.openCard(step, row); this.card.querySelector('button:not(:disabled)')?.focus()
      }
    })
  }
}
