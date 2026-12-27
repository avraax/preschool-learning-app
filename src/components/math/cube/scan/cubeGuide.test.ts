import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SOLVED, invertTurn, isSolved, turnAll, turnCube, type CubeState, type Turn } from '../cubeModel.ts'
import { seededRng } from '../seededRng.ts'
import { CubeGuide, type GuideEvent } from './cubeGuide.ts'
import { lensOf, type Pose } from './cubePose.ts'
import { fakeCube, poseAt } from './fakeCube.ts'
import { findBlobs } from './stickerBlobs.ts'

const W = 320, H = 240, lens = lensOf(W, H)
const ROUTE: Turn[] = ['R', 'L2', 'F2', "U'", 'B', 'D']
const START = turnAll(SOLVED, ROUTE.map(invertTurn).reverse())
/** Turned slowly round in the hands. */
const round = (i: number): Pose => poseAt(24 + 10 * Math.sin(i / 9), 35 + i * 6, 6, [Math.sin(i / 8), 0.3 * Math.cos(i / 5), 10.5])

/** A child with a cube before the camera. */
class Hands {
  readonly guide = new CubeGuide()
  now = 0
  i = 0
  cube: CubeState
  private readonly random: () => number
  /** In more light: a side that is all white has to be bright, or it is a keyboard. */
  bright = false
  constructor(cube: CubeState, seed = 3) { this.cube = cube; this.random = seededRng(seed) }
  look(pose: Pose): GuideEvent {
    this.now += 100
    return this.guide.follow(findBlobs(fakeCube(this.cube, pose, lens, W, H, { random: this.random, mark: true, ...(this.bright ? { lamp: [1.6, 1.55, 1.45] } : {}) })), W, H, this.now)
  }
  /** Turned round until it says something. */
  until(types: readonly GuideEvent['type'][], most = 90): GuideEvent {
    for (let n = 0; n < most; n++) { const e = this.look(round(this.i++)); if (types.includes(e.type)) return e }
    return { type: 'none' }
  }
  /** All six sides, one after the other. */
  show(): GuideEvent {
    for (const [ax, ay] of [[0, 0], [90, 0], [0, 90], [0, 180], [0, -90], [-90, 0], [0, 0], [30, 40], [30, 130], [-30, -50]]) {
      for (let n = 0; n < 9; n++) { const e = this.look(poseAt(ax + n - 4, ay + n - 4, 5, [0.3, 0, 10])); if (!['none', 'side', 'tilt', 'ask'].includes(e.type)) return e }
    }
    return { type: 'none' }
  }
  make(...turns: Turn[]): void { this.cube = turnAll(this.cube, turns) }
}
const known = (cube = START, turns = ROUTE): Hands => {
  const h = new Hands(cube)
  assert.deepEqual(h.show(), { type: 'solve', cube })
  h.guide.take(cube, turns)
  assert.equal(h.guide.phase, 'turn')
  return h
}

test('from a cube nobody knows to a whole one, a half turn in two', () => {
  const h = known()
  for (const [i, turn] of ROUTE.entries()) {
    assert.equal(h.guide.rest[0], turn)
    if (turn[1] === '2') {
      const q = turn[0] as Turn
      h.make(q)
      assert.deepEqual(h.until(['turned']), { type: 'turned', how: 'more', turn: q })
      assert.equal(h.guide.rest[0], q)
      h.make(q)
    } else h.make(turn)
    const e = h.until(['turned', 'home'])
    if (i < ROUTE.length - 1) assert.equal(e.type === 'turned' && e.how, 'done', `${turn}: ${JSON.stringify(e)}`)
    else assert.equal(e.type, 'home')
    assert.equal(h.guide.rest.length, ROUTE.length - 1 - i)
  }
  assert.ok(isSolved(h.guide.cube))
})

test('wrong turns, one after the other: the way home always begins with undoing them, and it still ends whole', () => {
  const h = known()
  h.make("U'")
  assert.deepEqual(h.until(['turned']), { type: 'turned', how: 'other', turn: "U'" })
  assert.deepEqual(h.guide.rest, ['U', ...ROUTE])
  h.make('B')
  assert.deepEqual(h.until(['turned']), { type: 'turned', how: 'other', turn: 'B' })
  assert.deepEqual(h.guide.rest, ["B'", 'U', ...ROUTE])
  // Undone out of order is only another turn, and the way home still leads home.
  h.make('U')
  h.until(['turned'])
  assert.ok(isSolved(turnAll(h.guide.cube, h.guide.rest)))
  h.make("U'")
  assert.equal((h.until(['turned']) as { how: string }).how, 'done')
  h.make("B'")
  h.until(['turned'])
  h.make('U')
  h.until(['turned'])
  assert.deepEqual(h.guide.rest, ROUTE)
  // The right side the wrong way round: then twice the right way.
  h.make("R'")
  assert.equal((h.until(['turned']) as { how: string }).how, 'other')
  assert.equal(h.guide.rest[0], 'R2')
})

test('the turn after the next one made first: opposite sides do not mind, and it counts', () => {
  const h = known()
  h.make('L2')
  assert.deepEqual(h.until(['turned']), { type: 'turned', how: 'done', turn: 'L2' })
  assert.deepEqual(h.guide.rest, ['R', ...ROUTE.slice(2)])
})

test('many turns while nobody looked: it looks at all sides again and finds a way from there', () => {
  const h = known()
  h.make('F', 'U', "L'", 'B2', 'D')
  assert.equal(h.until(['lost', 'turned'], 120).type, 'lost')
  assert.equal(h.guide.phase, 'look')
  const e = h.show()
  assert.deepEqual(e, { type: 'solve', cube: h.cube })
})

test('looked at again, and it is the cube it was, or one further on its way: the way goes on', () => {
  const h = known()
  h.guide.lookAgain()
  assert.equal(h.until(['again', 'solve', 'restart'], 120).type, 'again')
  assert.deepEqual(h.guide.rest, ROUTE)
  h.guide.lookAgain()
  h.make('R', 'L2', 'F2')
  assert.equal(h.show().type, 'again')
  assert.deepEqual(h.guide.rest, ROUTE.slice(3))
  // Solved by somebody else meanwhile.
  h.guide.lookAgain()
  h.make("U'", 'B', 'D')
  assert.equal(h.show().type, 'home')
})

test('two wrong turns can leave two sides as they were: that is not the same cube', () => {
  const h = known()
  h.guide.lookAgain()
  h.make('U', 'D2')
  for (let n = 0; n < 60; n++) assert.notEqual(h.look(poseAt((n % 2 ? 88 : -88) + (n % 7), n % 5, n * 3, [0, 0, 10])).type, 'again', `look ${n}`)
})

test('an answer for another cube is too late, and a cube that was whole all along is only that', () => {
  const h = new Hands(START)
  assert.equal(h.show().type, 'solve')
  h.guide.take(turnCube(START, 'U'), ['U'])
  assert.equal(h.guide.phase, 'wait')
  const w = new Hands(SOLVED)
  w.bright = true
  assert.equal(w.show().type, 'whole')
  assert.equal(w.guide.phase, 'look')
})
