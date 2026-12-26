import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { NEW_GAME_IDS, NEW_RELEASE, NEW_SECTIONS, isNewDoor, isNewGame, showsNewDoor, showsNewGame } from './newThisRelease.ts'
import { DOORS } from './doors.ts'

const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string }

// The whole point of this module: the glow is for ONE release. When package.json moves to 1.4.0 this
// goes red — empty NEW_GAME_IDS (or retarget NEW_RELEASE at what 1.4 adds) before shipping.
test('the "new" glow belongs to the release being built — remove it when the version moves on', () => {
  const [major, minor] = pkg.version.split('.')
  assert.equal(
    `${major}.${minor}`,
    NEW_RELEASE,
    `package.json is ${pkg.version} but the glow is still marking ${NEW_RELEASE}'s games — empty NEW_GAME_IDS in newThisRelease.ts`,
  )
})

// Owner, 2026-12-19: Fyld Båden is removed (so Tal stops sparkling), the Krea games keep theirs, and
// the whole Natur section is new — every game in it, present and future.
test('1.3 marks the Krea games, Professorterning and the whole Natur section', () => {
  assert.deepEqual([...NEW_GAME_IDS].sort(), ['krea.beads', 'krea.blocks', 'krea.color', 'krea.draw', 'krea.guide', 'math.cube'])
  assert.equal(isNewGame('krea.draw'), true)
  assert.deepEqual(NEW_SECTIONS, ['natur'])
  assert.equal(isNewGame('natur.dyr'), true)
  assert.equal(isNewGame('natur.anything-later'), true, 'a later Natur game sparkles with no list edit')
  const all = new Set(DOORS.flatMap((d) => d.games))
  for (const id of NEW_GAME_IDS) assert.ok(all.has(id), `${id} is not behind any door`)
  assert.equal(isNewGame('alphabet.quiz'), false)
})

test('exactly the doors holding a new game glow: Tal og regning, Natur og videnskab and Farver og Krea', () => {
  assert.deepEqual(DOORS.filter((d) => isNewDoor(d.id)).map((d) => d.id), ['math', 'natur', 'colors'])
})

// Owner, 2026-10-17: "remove once opened". A game's stars go on its first open; a door's go only when
// EVERY new game behind it has been opened.
test('once opened, a game stops sparkling; a door stops only when all its new games are opened', () => {
  const none = new Set<string>()
  assert.equal(showsNewGame('natur.dyr', none), true)
  assert.equal(showsNewGame('natur.dyr', new Set(['natur.dyr'])), false)
  assert.equal(showsNewGame('alphabet.quiz', none), false, 'an old game never sparkles')
  const someKrea = new Set(['krea.draw', 'krea.guide', 'krea.color'])
  assert.equal(showsNewDoor('colors', someKrea), true, 'Perleplade still unopened')
  assert.equal(showsNewDoor('colors', new Set([...someKrea, 'krea.beads'])), true, 'Byggeklodser still unopened')
  assert.equal(showsNewDoor('colors', new Set([...someKrea, 'krea.beads', 'krea.blocks'])), false)
  assert.equal(showsNewDoor('math', none), true, 'Professorterning still unopened')
  assert.equal(showsNewDoor('math', new Set(['math.cube'])), false)
  assert.equal(showsNewDoor('natur', none), true)
  // Natur PRD-02: the door keeps sparkling until EVERY built Natur game has been opened.
  assert.equal(showsNewDoor('natur', new Set(['natur.dyr'])), true, 'Sorter affaldet still unopened')
  assert.equal(showsNewDoor('natur', new Set(['natur.dyr', 'natur.affald'])), true, 'Årstidstræet still unopened')
  assert.equal(showsNewDoor('natur', new Set(['natur.dyr', 'natur.affald', 'natur.aarstid'])), true, 'Fra æg til frø still unopened')
  assert.equal(showsNewDoor('natur', new Set(['natur.dyr', 'natur.affald', 'natur.aarstid', 'natur.livet'])), true, 'Synker eller flyder? still unopened')
  assert.equal(showsNewDoor('natur', new Set(['natur.dyr', 'natur.affald', 'natur.aarstid', 'natur.livet', 'natur.flyder'])), true, 'Let eller tung still unopened')
  assert.equal(showsNewDoor('natur', new Set(['natur.dyr', 'natur.affald', 'natur.aarstid', 'natur.livet', 'natur.flyder', 'natur.vaegt'])), false)
  assert.equal(showsNewDoor('letters', none), false)
})
