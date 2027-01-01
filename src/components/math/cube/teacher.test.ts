import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HARD_IN_A_ROW, LEARN_HELP } from '../../../config/cube/cubeHelp.ts'
import type { LearnAsks, Lesson } from './learnAsks.ts'
import { outOfSight, planOf } from './learnGuide.ts'
import { SOLVED, scrambleTurns, turnAll, turnCube } from './cubeModel.ts'
import { seededRng } from './seededRng.ts'
import { Teacher } from './teacher.ts'

const cubeOf = (seed: number) => turnAll(SOLVED, scrambleTurns(25, seededRng(seed + 4000)))

/** A whole cube with a child who has done every step so often; `each` for every turn, once the arrow is there. */
function lesson(times: number, seed: number, each: (l: Lesson[], t: Teacher) => void): Teacher {
  const asks = { lesson: null as Lesson | null, tips: false }, t = new Teacher(asks as unknown as LearnAsks, () => times)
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

test('in steps 2 to 4 the middle that is spoken of is in front from the beginning; after them only with a trick, or it would give the answer away; yellow is on top through steps 1 to 7', () => {
  for (const times of [0, 4]) lesson(times, 2, (all, t) => {
    const next = t.next!
    all.forEach((l, i) => {
      if (next.stage < 8) assert.equal(l.want!.up, 'D')
      if (next.stage > 4 && next.stage < 8 && !next.trick) assert.equal(l.want!.front, undefined)
      if (next.stage > 1 && next.stage < 5 && !next.undo) assert.equal(l.want!.front, next.want.front ?? 'none', `step ${next.stage}, ${i}`)
      if (next.trick && l.arrow) assert.deepEqual(l.want, next.want, `${i}`)
    })
  })
  // While the child still looks for which trick it is, the front that belongs to it is kept back. Fresh for each step: after three
  // that needed the arrow all the help is back, and nothing is kept back any more.
  const kept = new Set<number>()
  for (const stage of [5, 6, 7]) for (const seed of [2, 3, 4, 5]) {
    const asks = { lesson: null as Lesson | null, tips: false }, t = new Teacher(asks as unknown as LearnAsks, () => 4)
    let cube = cubeOf(seed)
    for (const p of planOf(cube)) { if (p.stage >= stage) break; cube = turnCube(cube, p.turn) }
    t.begin(cube)
    if (t.next?.stage !== stage || !t.next.trick) continue
    assert.equal(t.look(100, true), 'ask')
    assert.deepEqual(asks.lesson!.want, { up: 'D' }, `step ${stage}`)
    kept.add(stage)
  }
  assert.ok(kept.has(5) && kept.size > 1, [...kept].join())
})

test('the first times the arrow is there at once and nothing has to be found; later it is pointed at first', () => {
  lesson(0, 3, (all) => assert.ok(all.length === 1 && all[0].points === null))
  let pointed = 0
  lesson(LEARN_HELP[1].times, 3, (all) => { if (all.some((l) => l.points?.length)) pointed++; assert.ok(!all[all.length - 1].points) })
  // This child always waits for the arrow: after three such things all the help is back at once.
  assert.equal(pointed, HARD_IN_A_ROW)
})

test('the clock of the help stands while it has to be held another way first', () => {
  const asks = { lesson: null as Lesson | null, tips: true }, t = new Teacher(asks as unknown as LearnAsks, () => 2)
  t.begin(cubeOf(4))
  for (let now = 0; now < 60_000; now += 100) assert.equal(t.look(now, true), 'ask')
  asks.tips = false
  let at = 0
  for (let now = 60_000; !at; now += 100) if (t.look(now, true) === 'point') at = now
  assert.ok(at - 60_000 <= LEARN_HELP[1].point + 200)
})

test('the clock of the help stands while the cube is turned over to look for it, and it is told that one is looking (owner\'s iPad, N9WRT, 2027-01-01)', () => {
  const asks = { lesson: null as Lesson | null, tips: false, afoot: true }, t = new Teacher(asks as unknown as LearnAsks, () => 2)
  t.begin(cubeOf(1))
  for (let now = 0; now < 60_000; now += 100) assert.equal(t.look(now, true), 'ask')
  assert.equal(asks.lesson?.searching, true)
  assert.deepEqual(asks.lesson?.want, { up: 'D' }, '"find en hvid kant": any side in front will do')
  asks.afoot = false
  let now = 60_000
  while (t.look(now, true) === 'ask') now += 100
  assert.ok(asks.lesson?.want?.front, 'pointed at, its white is to be in front')
  while (t.look(now, true) !== 'arrow') now += 100
  assert.equal(asks.lesson?.searching, false)
})

test('no dot lies on a piece that is said to be on the other side (2027-01-01)', () => {
  let hidden = 0, shown = 0
  for (let seed = 1; seed <= 3; seed++) lesson(0, seed, (_, t) => {
    if (!t.next?.task.piece) return
    const away = outOfSight(t.next, t.learn.cube)
    assert.equal(t.points.piece.length === 0, away)
    if (away) hidden++; else shown++
  })
  assert.ok(hidden && shown, `${hidden} hidden, ${shown} shown`)
})

test('"Hør igen" is the next help at once, never over the rhyme, and it never comes later for having asked', () => {
  const asks = { lesson: null as Lesson | null, tips: false }, t = new Teacher(asks as unknown as LearnAsks, () => 4), row = LEARN_HELP[2]
  t.speaks = true
  t.begin(cubeOf(2))
  let now = 0
  const look = (silent = true) => t.look((now += 100), true, silent)
  assert.equal(look(), 'ask')
  t.up()
  assert.equal(look(), 'point')
  const from = now
  while (look() !== 'arrow') assert.ok(now < 60_000)
  assert.ok(now - from <= row.arrow - row.point + 200, 'as if it had been pointed at by itself')
  const u = new Teacher(asks as unknown as LearnAsks, () => 4)
  u.speaks = true
  let cube = cubeOf(2)
  for (const p of planOf(cube)) { if (p.stage >= 5) break; cube = turnCube(cube, p.turn) }
  u.begin(cube)
  u.look((now += 100), true)
  u.up(); u.up()
  assert.equal(u.look((now += 100), true, true), 'arrow')
  assert.deepEqual([!!u.due, asks.lesson!.arrow], [true, false], 'a child who sees an arrow turns, and hears no rhyme')
  u.told()
  u.look((now += 100), true, false)
  assert.equal(asks.lesson!.arrow, false, 'it is being said')
  u.look((now += 100), true, true)
  assert.equal(asks.lesson!.arrow, true)
  // Another cube: nothing of it is held against the child.
  assert.equal(u.ladder.arrows, 1)
  u.ladder.anew()
  assert.equal(u.ladder.arrows, 0)
})

test('a child who does nothing gets help also when it cannot be seen whether the turn is made (owner\'s iPad, 2026-12-30: 24 seconds with nothing on the cube)', () => {
  const asks = { lesson: null as Lesson | null, tips: false }, t = new Teacher(asks as unknown as LearnAsks, () => 0)
  t.begin(cubeOf(4))
  let at = -1
  for (let now = 0; now < 30_000 && at < 0; now += 100) { t.look(now, true, true, true); if (asks.lesson!.arrow) at = now }
  // Not at once: mostly it is a hand, in the middle of the turn.
  assert.ok(at >= 1000 && at <= 2000, String(at))
})

test('the arrow stays while the word of its turn is said ("Op" took it away; owner\'s iPad, 2026-12-30)', () => {
  const asks = { lesson: null as Lesson | null, tips: false }, t = new Teacher(asks as unknown as LearnAsks, () => 0)
  t.speaks = true
  let cube = cubeOf(2)
  for (const p of planOf(cube)) { if (p.stage >= 5) break; cube = turnCube(cube, p.turn) }
  t.begin(cube)
  let now = 0
  while (!t.next!.trick) { cube = turnCube(cube, t.next!.turn); t.moved(cube, [t.next!.turn]) }
  t.look((now += 100), true, true)
  t.look((now += 100), true, true)
  if (t.due) t.told()
  t.look((now += 100), true, false)
  assert.equal(asks.lesson!.arrow, false, 'the rhyme is being said')
  t.look((now += 100), true, true)
  assert.equal(asks.lesson!.arrow, true)
  for (let i = 0; i < 10; i++) { t.look((now += 100), true, false); assert.equal(asks.lesson!.arrow, true, 'its word is being said') }
})

test('it is not held as the words go, and was asked for in vain: the arrow alone, without a rhyme or anything to look for, and it stays for this turn (2026-12-31)', () => {
  const asks = { lesson: null as Lesson | null, tips: false, gaveUp: true }, t = new Teacher(asks as unknown as LearnAsks, () => 4)
  t.speaks = true
  let cube = cubeOf(2)
  for (const p of planOf(cube)) { if (p.stage >= 5) break; cube = turnCube(cube, p.turn) }
  t.begin(cube)
  assert.ok(t.next!.trick)
  assert.equal(t.look(100, true), 'arrow')
  assert.deepEqual([t.due, asks.lesson!.arrow], [null, true])
  t.up(); t.up(); t.up()
  t.look(150, true)
  assert.deepEqual([t.due, asks.lesson!.arrow], [null, true], 'no rhyme, however much help there is by now')
  const held = new Teacher({ lesson: null, tips: false, gaveUp: false } as unknown as LearnAsks, () => 4)
  held.speaks = true
  held.begin(cube)
  held.look(100, true)
  held.up(); held.up(); held.up()
  held.look(150, true)
  assert.ok(held.due, 'held right, the same help begins with the rhyme')
  asks.gaveUp = false
  assert.equal(t.look(200, true), 'arrow', 'held right after all: it is not taken away again')
  const { turn } = t.next!
  t.moved(turnCube(cube, turn), [turn])
  assert.equal(t.look(300, true), 'ask', 'the next one is asked as always')
})
