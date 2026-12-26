import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LESSON_WORDS } from '../../../config/cube/cubePhrases.ts'
import { LEVELS } from '../../../config/difficulty.ts'
import { ALL_TURNS, SOLVED, isValidCube, makeTurn, turnCube, turnFace, turnQuarters, type Turn } from './cubeModel.ts'
import { facing, slotOf } from './cubeView.ts'
import {
  LESSONS, LESSON_STEPS, deal, fadedIn, hintOf, lessonById, poseOf, take, upOrDown, type Guide,
} from './lessons.ts'
import { TRICKS, currentStage, petalCount, solveStage, stageDone } from './methodSolver.ts'
import { seededRng } from './seededRng.ts'

const SEEDS = [1, 2, 3, 4, 5, 6]
const each = (fn: (g: Guide, label: string) => void) => {
  for (const lesson of LESSONS) for (const step of LESSON_STEPS) for (const level of LEVELS) for (const seed of SEEDS) {
    if (step !== 'selv' && level !== 'let') continue // the level changes Selv only
    fn(deal(lesson, step, level, seededRng(seed * 7919)), `${lesson.id}/${step}/${level}/${seed}`)
  }
}
/** Follow the arrow to the end. A half turn is made as the child makes it: two quarters. */
const follow = (g: Guide): { g: Guide; tasks: number; turns: number } => {
  let tasks = 0, turns = 0
  while (!g.done) {
    const hint = hintOf(g)
    assert.ok(hint, 'an unfinished cube always has an arrow')
    const quarters: Turn[] = turnQuarters(hint) === 2 ? [makeTurn(turnFace(hint), 1), makeTurn(turnFace(hint), 1)] : [hint]
    for (const q of quarters) {
      const t = take(g, q)
      assert.notEqual(t.event, 'off', `following the arrow is called wrong at ${q}`)
      g = t.guide
      tasks += t.placed
      if (g.done) break
    }
    assert.ok(++turns < 400, 'the arrow goes in circles')
  }
  return { g, tasks, turns }
}

test('every lesson has its words, and the path follows the method', () => {
  assert.deepEqual(LESSONS.map((l) => l.id), Object.keys(LESSON_WORDS))
  assert.deepEqual(LESSONS.filter((l) => l.stage).map((l) => l.stage), [1, 2, 3, 4, 5, 6, 7, 8])
  assert.equal(lessonById('kors')?.stage, 2)
  assert.equal(lessonById('nope'), undefined)
})

test('every dealt cube is possible, needs its lesson, and the arrow leads there', () => {
  each((g, label) => {
    assert.ok(isValidCube(g.state), label)
    assert.equal(g.done, false, label)
    // (The last petal: with the others on, a cube can already be ready for the cross.)
    if (g.lesson.stage === 1) assert.ok(petalCount(g.state) < 4, label)
    else if (g.lesson.stage) assert.equal(currentStage(g.state), g.lesson.stage, label)
    if (g.lesson.kind === 'puzzle') assert.notEqual(g.state, SOLVED, label)
    const end = follow(g)
    if (g.lesson.stage) assert.ok(stageDone(end.g.state, g.lesson.stage), label)
    if (g.lesson.kind === 'puzzle') assert.equal(end.g.state, SOLVED, label)
    assert.ok(end.tasks >= 1 && end.tasks <= 4, `${label}: ${end.tasks} tasks`)
  })
})

test('Se shows ONE thing: the last piece, and short enough to watch', () => {
  for (const lesson of LESSONS) for (const seed of SEEDS) {
    const g = deal(lesson, 'se', 'let', seededRng(seed))
    const end = follow(g)
    if (lesson.stage !== 8) assert.equal(end.tasks, 1, `${lesson.id}: ${end.tasks} pieces`)
    assert.ok(g.plan.length <= (lesson.stage === 8 ? 32 : 24), `${lesson.id}: ${g.plan.length} turns to watch`)
    // The last lesson is long by nature; together it is still the short one.
    assert.ok(deal(lesson, 'sammen', 'let', seededRng(seed)).plan.length <= 32, `${lesson.id}: too long together`)
  }
})

test('the levels differ in Selv: when the arrow comes and how deep the puzzles are', () => {
  const depth = (level: (typeof LEVELS)[number]) => LESSONS.filter((l) => l.kind === 'puzzle').map((l) => deal(l, 'selv', level, seededRng(3)).plan.length)
  assert.deepEqual(LEVELS.map(depth), [[1, 2, 2], [1, 2, 3], [2, 3, 5]])
  for (const level of LEVELS) assert.deepEqual(['se', 'sammen'].map((s) => deal(lessonById('tre')!, s as 'se', level, seededRng(3)).plan.length), [3, 3])
})

test('a puzzle uses only the three sides in sight, and never moves the cube to show one', () => {
  for (const id of ['et', 'to', 'tre']) for (const level of LEVELS) for (const seed of SEEDS) {
    const g = deal(lessonById(id)!, 'selv', level, seededRng(seed))
    for (const p of g.plan) {
      assert.ok('UFR'.includes(turnFace(p.turn)))
      assert.notEqual(turnQuarters(p.turn), 2, '"ét drej" would take two')
    }
    assert.equal(new Set(g.plan.map((p) => `${p.view.az},${p.view.el}`)).size, 1)
  }
})

test('from ANY wandering the arrow finds the way: his own turns are undone, and nothing gets stuck', () => {
  for (const lesson of LESSONS) for (const seed of SEEDS) {
    const rng = seededRng(seed * 31)
    let g = deal(lesson, 'selv', 'normal', rng)
    for (let i = 0; i < 7 && !g.done; i++) g = take(g, ALL_TURNS[Math.floor(rng() * ALL_TURNS.length)]).guide
    if (!g.done) follow(g)
  }
})

test('a wrong turn is "off", and its arrow is exactly the way back', () => {
  const g = deal(lessonById('to')!, 'sammen', 'let', seededRng(9))
  const right = g.plan[0].turn
  const other = 'LDB'.split('')[0] as Turn
  const off = take(g, other)
  assert.equal(off.event, 'off')
  assert.equal(off.sameSide, false)
  assert.equal(hintOf(off.guide), `${other}'`)
  const back = take(off.guide, `${other}'` as Turn)
  assert.equal(back.event, 'part')
  assert.equal(back.guide.at, 0)
  assert.equal(hintOf(back.guide), right)
})

test('the other way round is told apart from a half turn begun', () => {
  const make = (turn: Turn): Guide => ({ ...deal(lessonById('et')!, 'sammen', 'let', seededRng(1)), state: turnCube(SOLVED, turn === 'R2' ? 'R2' : "R'"), plan: [{ turn, hold: { up: 'U', front: 'F' }, view: { az: 36, el: 28 } }] })
  const wrong = take(make('R'), "R'")
  assert.deepEqual([wrong.event, wrong.sameSide], ['off', true])
  for (const q of ['R', "R'"] as Turn[]) {
    const half = take(make('R2'), q)
    assert.equal(half.event, 'part', `R2 begun with ${q}`)
    assert.ok(take(half.guide, q).guide.done)
  }
})

test('reaching the goal another way is reaching the goal', () => {
  let g = deal(lessonById('to')!, 'sammen', 'let', seededRng(4))
  // Three quarters the other way round is the same place.
  const [a, b] = g.plan.map((p) => p.turn)
  const longWay = (t: Turn): Turn[] => (turnQuarters(t) === 2 ? [makeTurn(turnFace(t), 3), makeTurn(turnFace(t), 3)] : Array(3).fill(makeTurn(turnFace(t), turnQuarters(t) === 1 ? 3 : 1)))
  for (const t of [...longWay(a), ...longWay(b)]) g = take(g, t).guide
  assert.ok(g.done)
})

test('a piece the child puts in alone is counted once and never undone', () => {
  // Put in the corner the plan did NOT choose, by the method itself.
  for (const seed of SEEDS) {
    const g = deal(lessonById('hjoerner')!, 'selv', 'let', seededRng(seed))
    let run = g, tasks = 0
    for (const turn of solveStage(g.state, 3).flatMap((s) => s.turns)) {
      const t = take(run, turn)
      run = t.guide
      tasks += t.placed
    }
    assert.ok(run.done)
    assert.equal(tasks, 4 - g.best)
  }
})

test('the taught side is on screen for every turn of every plan', () => {
  each((g, label) => {
    for (const p of g.plan) assert.ok(facing(p.view, slotOf(p.hold, turnFace(p.turn))) >= 0.3, `${label}: ${p.turn} is hidden`)
    assert.ok(poseOf(g).hold, label)
  })
})

test('a finished white side is shown, though it lies underneath', () => {
  for (const id of ['kors', 'hjoerner']) {
    const { g } = follow(deal(lessonById(id)!, 'sammen', 'let', seededRng(5)))
    const pose = poseOf(g)
    assert.ok(facing(pose.view, slotOf(pose.hold, 'U')) >= 0.3, id)
  }
})

test('the rhyme follows the hands: "op" is up and "ned" is down on the side that is turned', () => {
  for (const seed of SEEDS) for (const id of ['hjoerner', 'gulkors', 'gulkanter', 'sidste']) {
    for (const p of deal(lessonById(id)!, 'selv', 'let', seededRng(seed)).plan) {
      if (!p.word) continue
      const way = upOrDown(p.turn, p.hold)
      if (/^op$/i.test(p.word)) assert.equal(way, 'op')
      if (p.word === 'ned') assert.equal(way, 'ned')
    }
  }
  assert.equal(upOrDown(TRICKS.elevator[0], { up: 'U', front: 'F' }), 'op')
  assert.equal(upOrDown('L', { up: 'U', front: 'F' }), 'ned')
  assert.equal(upOrDown('U', { up: 'U', front: 'F' }), null)
})

test('what fades back: centres never, and by the end nothing', () => {
  const g = deal(lessonById('blomst')!, 'selv', 'let', seededRng(2))
  const faded = fadedIn(g.state, 1)!
  for (const c of [4, 13, 22, 31, 40, 49]) assert.ok(!faded.has(c))
  const lit = [...g.state].filter((_, i) => !faded.has(i))
  assert.equal(lit.length, 6 + 4, 'six centres and four white edge stickers')
  const sizes = ([1, 2, 3, 4, 5, 6] as const).map((s) => fadedIn(SOLVED, s)!.size)
  for (let i = 1; i < sizes.length; i++) assert.ok(sizes[i] < sizes[i - 1], `stage ${i + 1} shows no more than stage ${i}`)
  assert.equal(fadedIn(SOLVED, 7), null)
})
