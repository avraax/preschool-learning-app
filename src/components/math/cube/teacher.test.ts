import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HARD_IN_A_ROW, LEARN_HELP } from '../../../config/cube/cubeHelp.ts'
import type { CubeAsks, Lesson } from './cubeAsks.ts'
import { SOLVED, scrambleTurns, turnAll, turnCube } from './cubeModel.ts'
import { seededRng } from './seededRng.ts'
import { Teacher } from './teacher.ts'

const cubeOf = (seed: number) => turnAll(SOLVED, scrambleTurns(25, seededRng(seed + 4000)))

/** A whole cube with a child who has done every step so often; `each` for every turn, once the arrow is there. */
function lesson(times: number, seed: number, each: (l: Lesson[], t: Teacher) => void): Teacher {
  const asks = { lesson: null as Lesson | null, tips: false }, t = new Teacher(asks as unknown as CubeAsks, () => times)
  let cube = cubeOf(seed), now = 0
  t.begin(cube)
  while (t.next) {
    const all: Lesson[] = []
    for (let n = 0; n < 400; n++) { t.look((now += 100), true); all.push(asks.lesson!); if (asks.lesson!.arrow) break }
    each(all, t)
    const { turn } = t.next
    cube = turnCube(cube, turn)
    t.moved(cube, [turn])
  }
  t.look(now + 100, true)
  assert.equal(asks.lesson, null, 'whole: nothing more is asked')
  assert.equal(cube, SOLVED)
  return t
}

test('the front is only asked for with a trick, or it would give the answer away; yellow is on top through steps 1 to 7', () => {
  for (const times of [0, 4]) lesson(times, 2, (all, t) => {
    const next = t.next!
    all.forEach((l, i) => {
      if (next.stage < 8) assert.equal(l.want!.up, 'D')
      if (next.stage < 8 && !next.trick) assert.equal(l.want!.front, undefined)
      if (next.trick && l.arrow) assert.deepEqual(l.want, next.want, `${i}`)
    })
  })
})

test('the first times the arrow is there at once and nothing has to be found; later it is pointed at first', () => {
  lesson(0, 3, (all) => assert.ok(all.length === 1 && all[0].points === null))
  let pointed = 0
  lesson(LEARN_HELP[1].times, 3, (all) => { if (all.some((l) => l.points?.length)) pointed++; assert.ok(!all[all.length - 1].points) })
  // This child always waits for the arrow: after three such things all the help is back at once.
  assert.equal(pointed, HARD_IN_A_ROW)
})

test('the clock of the help stands while it has to be held another way first', () => {
  const asks = { lesson: null as Lesson | null, tips: true }, t = new Teacher(asks as unknown as CubeAsks, () => 2)
  t.begin(cubeOf(4))
  for (let now = 0; now < 60_000; now += 100) assert.equal(t.look(now, true), 'ask')
  asks.tips = false
  let at = 0
  for (let now = 60_000; !at; now += 100) if (t.look(now, true) === 'point') at = now
  assert.ok(at - 60_000 <= LEARN_HELP[1].point + 200)
})
