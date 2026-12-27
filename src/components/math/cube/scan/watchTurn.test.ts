import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Face } from '../../../../config/cube/cubeColors.ts'
import { ALL_HOLDS, SOLVED, heldFaces, invertTurn, scrambleTurns, turnAll, turnCube, turnQuarters, type CubeState, type Hold, type Turn } from '../cubeModel.ts'
import { seededRng } from '../seededRng.ts'
import { shortSolve } from '../shortSolve.ts'
import { sideWithUp } from './assemble.ts'
import { DAYLIGHT, WARM_LAMP, fakePhoto, type Lighting } from './fakePhoto.ts'
import { TurnWatcher, sideToWatch, type WatchEvent } from './watchTurn.ts'

const hold: Hold = { up: 'U', front: 'F' }
function watch(cube: CubeState, turn: Turn, real: CubeState, light: Lighting, rng: () => number, ms = 900, h = hold, side?: Face): WatchEvent {
  const w = new TurnWatcher({ cube, turn, hold: h })
  const s = side ?? sideToWatch({ cube, turn, hold: h })!.side
  let said: WatchEvent = 'none'
  for (let now = 0; now < ms && said === 'none'; now += 120) said = w.feed(fakePhoto(sideWithUp(real, s, h.up), light, rng), now)
  return said
}

test('a turn is seen, the same turn the other way is told apart, and nothing is said before', () => {
  for (const light of [DAYLIGHT, WARM_LAMP]) {
    let done = 0, wrong = 0, tries = 0
    for (let seed = 1; seed <= 6; seed++) {
      const rng = seededRng(seed)
      const cube = turnAll(SOLVED, scrambleTurns(25, rng))
      for (const turn of ['R', "U'", 'L', 'D2', "B'"] as Turn[]) {
        if (!sideToWatch({ cube, turn, hold })?.back) continue
        tries++
        assert.equal(watch(cube, turn, cube, light, rng), 'none', `${turn} was not made yet`)
        const yes = watch(cube, turn, turnCube(cube, turn), light, rng)
        assert.ok(yes === 'done' || yes === 'none', `${seed} ${turn}: ${JSON.stringify(yes)}`)
        if (yes === 'done') done++
        if (turnQuarters(turn) === 2) continue
        const no = watch(cube, turn, turnCube(cube, invertTurn(turn)), light, rng)
        assert.notEqual(no, 'done', `${turn} the wrong way counted as right`)
        if (typeof no === 'object') { wrong++; assert.equal(no.wrong, invertTurn(turn)) }
      }
    }
    assert.ok(done > tries * 0.85, `seen ${done} of ${tries}`)
    assert.ok(wrong > tries * 0.5, `told apart ${wrong} of ${tries}`)
  }
})

test('a strange cube is "lost" after a while, never "done"; half of a half turn is only waited for', () => {
  const rng = seededRng(3)
  let lost = 0
  for (let seed = 1; seed <= 10; seed++) {
    const cube = turnAll(SOLVED, scrambleTurns(25, seededRng(seed))), other = turnAll(SOLVED, scrambleTurns(25, seededRng(seed + 100)))
    const e = watch(cube, 'R', other, DAYLIGHT, rng, 5000)
    assert.notEqual(e, 'done')
    if (e === 'lost') lost++
    assert.equal(watch(cube, 'R2', turnCube(cube, 'R'), DAYLIGHT, rng), 'none')
  }
  assert.ok(lost >= 8, `lost ${lost} of 10`)
})

test('the front is asked for, and the child still holds the cube the usual way: that is no strange cube', () => {
  let met = 0
  for (let seed = 1; seed <= 6; seed++) {
    const rng = seededRng(seed)
    const route = shortSolve(turnAll(SOLVED, scrambleTurns(25, rng)))
    let cube = turnAll(SOLVED, [...route.turns].reverse().map(invertTurn))
    for (const turn of route.turns) {
      const after = turnCube(cube, turn), target = sideToWatch({ cube, turn, hold: route.hold })
      if (target && !target.back) {
        met++
        const back = heldFaces(route.hold).B
        for (const real of [cube, after]) assert.equal(watch(cube, turn, real, DAYLIGHT, rng, 4000, route.hold, back), 'none')
        assert.equal(watch(cube, turn, after, DAYLIGHT, rng, 1500, route.hold), 'done')
      }
      cube = after
    }
  }
  assert.ok(met >= 3, `${met}`)
})

test('a turn the back cannot show asks for the front; with the chosen hold that is rare', () => {
  const cube = turnAll(SOLVED, scrambleTurns(25, seededRng(9)))
  assert.deepEqual(sideToWatch({ cube, turn: 'F', hold }), { side: 'F', back: false })
  assert.equal(sideToWatch({ cube, turn: 'R', hold })?.back, true)
  assert.equal(sideToWatch({ cube: SOLVED, turn: 'F', hold }), null, 'a plain side turned shows nothing')
  let front = 0, all = 0
  for (let seed = 1; seed <= 10; seed++) {
    let now = turnAll(SOLVED, scrambleTurns(25, seededRng(seed)))
    const route = shortSolve(now)
    for (const turn of route.turns) {
      all++
      if (!sideToWatch({ cube: now, turn, hold: route.hold })?.back) front++
      now = turnCube(now, turn)
    }
  }
  assert.ok(front < all * 0.25, `${front} of ${all} turns are out of the camera's sight`)
  assert.equal(ALL_HOLDS.length, 24)
})
