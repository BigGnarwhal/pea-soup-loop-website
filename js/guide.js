import { newLoop, tune, beat, copy, same, STARTERS, DRUMS } from './core.js'
import { Widget } from './widget.js'

const page = (lead = '', harmony = '', bass = '', drums = '') => [tune(lead), tune(harmony), tune(bass), beat(drums)]
const has = (notes, row, ...steps) => steps.every(s => notes.some(n => n.row === row && n.step === s))
const notes = loop => loop.pages.flat(2)

const LESSONS = {
  beat: {
    layer: DRUMS, loop: () => newLoop({ speed: 100, pages: [page('', '', '', 'K...K...')] }),
    goals: [
      { text: 'Press Play and watch the column move.', test: (_, w) => w.seen.played },
      { text: 'Add a Snare on steps 3 and 7.', test: l => has(l.pages[0][DRUMS], 2, 2, 6) },
      { text: 'Add a Hat on all eight steps.', test: l => has(l.pages[0][DRUMS], 1, 0, 1, 2, 3, 4, 5, 6, 7) },
    ],
    done: 'That is the beat under a huge share of rock and pop. Now take some Hats away, or add a Kick on step 4, and hear it change.',
  },
  notes: {
    loop: () => newLoop({ speed: 104, pages: [page('0.2.4.7.')] }),
    goals: [
      { text: 'Slide right on a note so it lasts two steps or more.', test: l => notes(l).some(n => n.length > 1) },
      { text: 'Hold a note until its card opens, then make it Loud or Soft.', test: l => notes(l).some(n => n.loudness !== 1) },
      { text: 'Set a note to repeat 2 x or more.', test: l => notes(l).some(n => n.repeats > 1) },
    ],
    done: 'Those three changes are most of what makes a loop sound played instead of typed in.',
  },
  moods: {
    show: ['mood', 'key'], loop: () => newLoop({ speed: 120, sounds: [2, 0, 0, 0], pages: [page('01234567')] }),
    goals: [
      { text: 'Press Play. You are hearing all eight rows, low to high.', test: (_, w) => w.seen.played },
      { text: 'Try all four moods while it loops.', test: (_, w) => w.seen.moods.size === 4 },
      { text: 'Go back to Bright, then move the starting note.', test: l => l.mood === 'bright' && l.key !== 0 },
    ],
    done: 'The squares never moved. The mood and the starting note changed what they mean.',
  },
  layers: {
    layer: 2, show: ['layers', 'hear'], loop: () => newLoop({ speed: 96, mood: 'dark', key: 9, sounds: [2, 3, 0, 0], pages: [page('', '', '', 'K.h.S.h.')] }),
    goals: [
      { text: 'On Bass, put notes in the bottom row on steps 1, 4 and 7.', test: l => has(l.pages[0][2], 7, 0, 3, 6) },
      { text: 'On Harmony, stack three notes on step 1: the bottom row, then two more with one empty row between each.', test: l => has(l.pages[0][1], 7, 0) && has(l.pages[0][1], 5, 0) && has(l.pages[0][1], 3, 0) },
      { text: 'Slide those three notes out so they fill the page.', test: l => [7, 5, 3].every(r => l.pages[0][1].some(n => n.row === r && n.step === 0 && n.length === 8)) },
      { text: 'On Lead, add a tune of four notes or more.', test: l => l.pages[0][0].length >= 4 },
    ],
    done: 'You just made a full arrangement: a beat, a bass line, a chord and a tune.',
  },
  pages: {
    show: ['layers', 'pages', 'edit', 'only'], loop: () => newLoop({ speed: 112, mood: 'dark', key: 2, sounds: [0, 1, 0, 0], pages: [page('4.45.4.2', '2.4.2.4.', '0.0.0.0.', 'K.h.S.h.')] }),
    goals: [
      { text: 'Tap Copy page.', test: l => l.pages.length > 1 },
      { text: 'On page 2, change the last few Lead notes.', test: l => l.pages.length > 1 && !same(l.pages[0][0], l.pages[1][0]) },
      { text: 'Tap Play all pages, so it plays only the page you are on.', test: (_, w) => w.onlyPage },
    ],
    done: 'Same start, different ending. A lot of music is built from exactly that.',
  },
  sound: {
    show: ['layers', 'sound', 'speed'], loop: () => copy(STARTERS.find(s => s.name === 'Night walk')),
    goals: [
      { text: 'Give the Lead a different sound.', test: l => l.sounds[0] !== 2 },
      { text: 'Give the Bass a different sound.', test: l => l.sounds[2] !== 0 },
      { text: 'Push the speed past 140.', test: l => l.speed > 140 },
    ],
    done: 'Same notes, another song. Try a slow Deep bass next.',
  },
  stuck: {
    layer: 2, show: ['layers', 'write'], loop: () => newLoop({ speed: 112, mood: 'dark', key: 0, pages: [page('', '', '', 'K.hKS.h.')] }),
    goals: [
      { text: 'On Bass, tap Write a part for me.', test: (_, w) => w.seen.wrote.has(2) },
      { text: 'Do the same on Harmony, then on Lead.', test: (_, w) => w.seen.wrote.has(1) && w.seen.wrote.has(0) },
      { text: 'Change at least one note yourself.', test: (_, w) => w.seen.edited },
    ],
    done: 'Keep what you like and tap again for the rest.',
  },
  starters: { show: ['starters', 'layers', 'pages'], loop: () => copy(STARTERS[0]) },
}

for (const root of document.querySelectorAll('[data-lesson]')) new Widget(root, LESSONS[root.dataset.lesson])
