import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { CubeState } from './cubeModel.ts'
import { chooseRoute, shortRoutes } from './shortSolve.ts'
import { playWhole, type Habits, type Played } from './drawnChild.ts'

// A few of the many children `cube-many-solves.mjs` lets play. Those here went wrong once, or do a bit of everything.
// Whole games, so each is some hundred pictures; many more are played by hand before the scan or the guide is changed.

/** On a counted clock: the same way home, and so the same game, on every machine. */
const solve = (cube: CubeState) => { let t = 0; return chooseRoute(shortRoutes(cube, () => (t += 150))) }
const play = (seed: number, habits: Habits, most?: number): Played => {
  const p = playWhole(seed, habits, solve, most)
  assert.equal(p.wrongCubes, 0, p.log.join('\n'))
  assert.notEqual(p.end, 'false home', p.log.join('\n'))
  return p
}

test('from the first look to the last turn, with wrong turns, double turns and a lamp: it gets home, and says nothing that is not so', () => {
  for (const seed of [1, 7]) {
    const p = play(seed, { rough: 0.7, glare: 0.25, every: 200, deep: 5 })
    assert.equal(p.end, 'home', p.log.join('\n'))
    assert.equal(p.lost, 0)
  }
})

test('yellow was once taken for white, because each look missed one of the two stickers that differ: the sixth side is found', () => {
  let seen = false
  const p = playWhole(2, { rough: 0.7, glare: 0.25, every: 200, deep: 5 }, (c) => { seen = true; return solve(c) }, 30_000, () => !seen)
  assert.ok(seen && p.wrongCubes === 0, `${p.seconds} s`)
})

test('mixed out of sight by a clumsy child: no stranger is followed step by step, all sides are looked at again', () => {
  // It once went from cube to cube, each one turn from the last and each fitting the two sides in sight, for minutes.
  const p = play(142, { rough: 1, glare: 0.25 }, 56_000)
  assert.match(p.log.join('\n'), /MIXED OUT OF SIGHT[\s\S]*LOST[\s\S]*knows it/)
})

test('"find en hvid kant": the cube goes round, over and on its side in the hands, and nothing of that is taken for a turn (owner\'s iPad, N9WRT, 2027-01-01)', () => {
  // 33 turns nobody made in 48 searches, and then a flower "with four white petals" that was nowhere on the cube.
  let searched = 0, untrue = 0
  for (const seed of [3, 4]) { const p = play(seed, { rough: 0.4, glare: 0.25, learns: 0.6, times: 4, searches: 0.6 }, 40_000); searched += p.log.filter((l) => l.includes('searches')).length; untrue += p.untrue }
  assert.ok(searched >= 4, `${searched}`)
  assert.equal(untrue, 0)
})
