import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HARD_IN_A_ROW, LEARN_HELP, helpRow } from '../../../config/cube/cubeHelp.ts'
import { SOLVED, scrambleTurns, turnAll, turnCube, type Turn } from './cubeModel.ts'
import { HelpLadder, type Rung } from './helpLadder.ts'
import { LearnGuide } from './learnGuide.ts'
import type { Stage } from './methodSolver.ts'
import { seededRng } from './seededRng.ts'

const cubeOf = (seed: number) => turnAll(SOLVED, scrambleTurns(25, seededRng(seed + 4000)))
const [NEW, SOME, OFTEN] = LEARN_HELP

/** A child before the ladder: time goes by, turns are made. */
class Child {
  readonly guide = new LearnGuide()
  readonly ladder: HelpLadder
  readonly forgot: Stage[] = []
  now = 0
  cube: string
  constructor(times: number | ((s: Stage) => number), cube = cubeOf(1)) {
    this.cube = cube
    this.guide.begin(cube)
    this.ladder = new HelpLadder(typeof times === 'number' ? () => times : times, (s) => this.forgot.push(s))
  }
  /** Looks for so long; the rungs there were, each once. */
  wait(ms: number, clear = true): Rung[] {
    const seen: Rung[] = []
    for (let t = 0; t <= ms && this.guide.now; t += 100) { const r = this.ladder.look(this.guide.now, (this.now += 100), clear, this.guide.mends); if (seen[seen.length - 1] !== r) seen.push(r) }
    return seen
  }
  make(t: Turn = this.guide.now!.turn): void { this.cube = turnCube(this.cube, t); this.ladder.turned(this.guide.moved(this.cube, [t])) }
  to(stage: Stage, trick = false): this { while (this.guide.now && !(this.guide.now.stage === stage && (!trick || this.guide.now.first))) { this.wait(200); this.make() } return this }
}

test('ask, dot, arrow, in that order, each after its time; and how often a step was done says how long that is', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 9].map(helpRow), [0, 0, 1, 1, 2, 2])
  for (const [times, row] of [[2, SOME], [4, OFTEN]] as const) {
    const c = new Child(times)
    assert.deepEqual(c.wait(row.point - 300), ['ask'])
    assert.deepEqual(c.wait(400), ['ask', 'point'])
    assert.deepEqual(c.wait(row.arrow - row.point - 900), ['point'])
    assert.deepEqual(c.wait(900), ['point', 'arrow'])
  }
  assert.deepEqual(new Child(0).wait(100), ['arrow'], 'the first times all of it comes at once')
  LEARN_HELP.forEach((r, i) => i && assert.ok(r.point > LEARN_HELP[i - 1].point && r.arrow > r.point && r.trick > LEARN_HELP[i - 1].trick && r.times > LEARN_HELP[i - 1].times))
})

test('the clock stands while hands, voice or a sheet are in the way, and while nobody looks at all', () => {
  const c = new Child(2)
  assert.deepEqual(c.wait(60_000, false), ['ask'])
  c.now += 60_000 // another app
  assert.deepEqual(c.wait(SOME.point - 300), ['ask'])
  assert.deepEqual(c.wait(600), ['ask', 'point'])
})

test('nobody is left without an arrow for longer than the table says, in any step, on or off the way', () => {
  for (const times of [0, 2, 4]) for (let seed = 0; seed < 4; seed++) {
    const c = new Child(times, cubeOf(seed)), r = seededRng(seed), row = LEARN_HELP[helpRow(times)]
    for (let n = 0; c.guide.now && n < 400; n++) {
      let waited = 0
      while (c.ladder.look(c.guide.now, (c.now += 100), true, c.guide.mends) !== 'arrow') { waited += 100; assert.ok(waited <= row.arrow + 100, `${c.guide.now.stage}, ${waited} ms`) }
      if (c.ladder.inTrick) assert.ok(waited <= Math.max(row.trick, 0) + 100, `in a trick, ${waited} ms`)
      c.make(r() < 0.08 ? (['F', "R'", 'D', "B'"] as Turn[])[Math.floor(r() * 4)] : undefined)
    }
  }
})

test('in every trick each arrow comes when the table says, also for one who has only just come to it', () => {
  let tricks = 0
  // Three things that needed the arrow, and all the help is back: so each step is met by a child who comes fresh to it.
  for (const times of [2, 4]) for (const stage of [3, 4, 5, 6, 7, 8] as Stage[]) {
    const row = LEARN_HELP[helpRow(times)], c = new Child(times).to(stage), k = new Child(times, c.cube)
    for (let n = 0; k.guide.now && n < 14; n++) {
      let waited = 0
      const within = () => k.ladder.inTrick && k.ladder.row(stage) === row
      while (k.ladder.look(k.guide.now, (k.now += 100), true) !== 'arrow') { waited += 100; if (within()) assert.ok(waited <= row.trick + 100, `step ${stage}, ${waited} ms`) }
      if (within()) { tricks++; assert.ok(waited >= row.trick - 200, `step ${stage}, already after ${waited} ms`) }
      k.make()
    }
  }
  assert.ok(tricks > 40, String(tricks))
})

test('a turn that does not help brings the next help at once, two in a row the arrow; a broken part is shown the way back at once', () => {
  const c = new Child(4)
  c.wait(500)
  // Turns in the flower that break nothing, and only are no nearer.
  const off = (): Turn => (['D', "D'", 'F', "F'", 'R', "R'", 'L', "L'", 'B', "B'", 'U', "U'"] as Turn[]).find((t) => {
    const g = c.guide as unknown as { best: Map<Stage, number>; over: Set<Stage> }, copy = Object.assign(Object.create(LearnGuide.prototype) as object, g, { best: new Map(g.best), over: new Set(g.over) }) as unknown as LearnGuide
    return !copy.moved(turnCube(c.cube, t), [t]).helps
  })!
  c.make(off())
  assert.deepEqual(c.wait(100), ['point'])
  c.make(off())
  assert.deepEqual(c.wait(100), ['arrow'])
  const b = new Child(4).to(5, true)
  b.wait(300)
  b.make('U')
  assert.ok(b.guide.mends)
  assert.deepEqual(b.wait(100), ['arrow'])
})

test('in a trick each turn is tried alone first, also the first one once the piece is over its place', () => {
  const c = new Child(2).to(3, true)
  if (!c.ladder.inTrick) c.make()
  for (let k = 0; k < 3; k++) {
    assert.deepEqual(c.wait(SOME.trick - 300), ['ask'], `turn ${k}`)
    assert.ok(c.ladder.inTrick)
    assert.deepEqual(c.wait(500), ['ask', 'arrow'])
    if (c.guide.now?.trick) c.make()
  }
})

test('three things in a row that needed the arrow: more help for the rest of this cube, and it is remembered; not for one who has it all already', () => {
  const c = new Child(4)
  for (let n = 0; n < HARD_IN_A_ROW; n++) { const { task } = c.guide.now!; while (c.guide.now?.task === task) { c.wait(OFTEN.arrow + 200); c.make() } }
  c.wait(100)
  assert.equal(c.forgot.length, 1)
  assert.equal(c.ladder.row(7), SOME)
  const n = new Child(0)
  while (n.guide.now) { n.wait(200); n.make() }
  assert.deepEqual(n.forgot, [])
  assert.equal(n.ladder.row(1), NEW)
})

test('"Hør igen" is the next help now; and one who never needed an arrow is known', () => {
  const c = new Child(4)
  assert.deepEqual(c.wait(200), ['ask'])
  c.ladder.up()
  assert.deepEqual(c.wait(200), ['point'])
  assert.equal(c.ladder.arrows, 0)
  c.ladder.up()
  c.ladder.up()
  assert.deepEqual(c.wait(200), ['arrow'])
  assert.equal(c.ladder.arrows, 1)
  const alone = new Child(9)
  while (alone.guide.now) { alone.wait(1000); alone.make() }
  assert.equal(alone.ladder.arrows, 0)
})
