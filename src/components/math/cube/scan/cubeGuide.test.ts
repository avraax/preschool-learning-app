import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SOLVED, invertTurn, isSolved, turnAll, turnCube, type CubeState, type Turn } from '../cubeModel.ts'
import { seededRng } from '../seededRng.ts'
import { LearnGuide } from '../learnGuide.ts'
import { CubeGuide, turnsBetween, type GuideEvent } from './cubeGuide.ts'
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

/** What the way home looks like, arrow by arrow. */
const ARROWS: Turn[] = ['R', 'L', 'L', 'F', 'F', "U'", 'B', 'D']

test('from a cube nobody knows to a whole one: one arrow is one turn, and each one made is one less', () => {
  const h = known()
  assert.deepEqual(h.guide.rest, ARROWS)
  for (const [i, turn] of ARROWS.entries()) {
    h.make(turn)
    const e = h.until(['turned', 'home', 'lost'])
    if (i < ARROWS.length - 1) assert.deepEqual(e, { type: 'turned', how: 'done', turns: [turn] })
    else assert.equal(e.type, 'home')
    assert.deepEqual(h.guide.rest, ARROWS.slice(i + 1))
  }
  assert.ok(isSolved(h.guide.cube))
})

test('whole is said once and ends the game: not at the first picture that looks like it', () => {
  // A wrong turn was taken for the last one, half a second after it was made.
  const h = known(turnAll(SOLVED, ["R'", "D'"]), ['D', 'R'])
  h.make('D'); assert.equal(h.until(['turned']).type, 'turned')
  h.make('R')
  let looks = 0, e: GuideEvent = { type: 'none' }
  for (let n = 0; n < 60 && e.type !== 'home'; n++) { e = h.look(round(h.i++)); const { best } = h.guide.belief!; if (isSolved(best.cube) && best.ahead >= 1.5) looks++ }
  assert.equal(e.type, 'home')
  assert.ok(looks >= 4, `after ${looks} looks`)
})

test('nor while another cube fits the picture better, however far ahead the whole one is', () => {
  // Fingers over the row that was turned the wrong way: from one side it looked whole, and the next picture said otherwise.
  const h = known(turnAll(SOLVED, ["R'"]), ['R'])
  let looked = 0, outdone = 0
  h.guide.belief = { follow() { looked += 100 }, keep() {}, get looked() { return looked }, get outdone() { return outdone }, best: { cube: SOLVED, ahead: 5, fit: 0.8 }, simplest: () => ({ cube: SOLVED, ahead: 5, fit: 0.8 }), lately: 0.75 } as unknown as CubeGuide['belief']
  const says = [0, 0, 0.8, 0, 0, 0, 0.3, 0, 0, 0, 0, 0].map((o) => { outdone = o; return h.guide.follow([], W, H, 0).type })
  assert.deepEqual(says.map((s, i) => (s === 'home' ? i : -1)).filter((i) => i >= 0), [11])
})

test('the whole one was asked for, and another that looks the same from here is ahead of it: it is home (owner, 2026-12-29)', () => {
  const h = known(turnAll(SOLVED, ["R'"]), ['R'])
  let looked = 0
  const says: [CubeState, CubeState | undefined][] = []
  h.guide.belief = { follow() { looked += 100 }, keep() {}, get looked() { return looked }, outdone: 0, best: { cube: turnCube(SOLVED, 'F'), ahead: 5, fit: 0.8 }, simplest(was: CubeState, asked?: CubeState) { says.push([was, asked]); return { cube: SOLVED, ahead: 5, fit: 0.8 } }, lately: 0.75 } as unknown as CubeGuide['belief']
  let n = 0
  while (n < 20 && h.guide.follow([], W, H, 0).type !== 'home') n++
  assert.ok(n < 20)
  assert.deepEqual(says[0], [turnAll(SOLVED, ["R'"]), SOLVED])
})

test('wrong turns, one after the other: the way home always begins with undoing them, and it still ends whole', () => {
  const h = known()
  h.make("U'")
  assert.deepEqual(h.until(['turned']), { type: 'turned', how: 'other', turns: ["U'"] })
  assert.deepEqual(h.guide.rest, ['U', ...ARROWS])
  h.make('B')
  assert.deepEqual(h.until(['turned']), { type: 'turned', how: 'other', turns: ['B'] })
  assert.deepEqual(h.guide.rest, ["B'", 'U', ...ARROWS])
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
  assert.deepEqual(h.guide.rest, ARROWS)
  // The right side the wrong way round: then twice the right way.
  h.make("R'")
  assert.equal((h.until(['turned']) as { how: string }).how, 'other')
  assert.deepEqual(h.guide.rest, ['R', 'R', ...ARROWS.slice(1)])
})

test('turned the wrong way when back was asked for: the arrow stays as it was, and never goes on in the wrong one', () => {
  const h = known()
  h.make('B')
  assert.deepEqual(h.until(['turned']), { type: 'turned', how: 'other', turns: ['B'] })
  assert.equal(h.guide.rest[0], "B'")
  h.make('B')
  assert.deepEqual(h.until(['turned']), { type: 'turned', how: 'other', turns: ['B'] })
  assert.deepEqual(h.guide.rest, ["B'", "B'", ...ARROWS])
  h.make("B'")
  assert.equal((h.until(['turned']) as { how: string }).how, 'done')
  assert.deepEqual(h.guide.rest, ["B'", ...ARROWS])
  // On with it all the same: the shorter way is taken.
  h.make("B'", "B'")
  h.until(['turned'])
  assert.ok(isSolved(turnAll(h.cube, h.guide.rest)))
})

test('the turn after the next one made first: opposite sides do not mind, and it counts', () => {
  const h = known()
  h.make('L2')
  assert.deepEqual(h.until(['turned']), { type: 'turned', how: 'done', turns: ['L2'] })
  assert.deepEqual(h.guide.rest, ['R', ...ARROWS.slice(3)])
})

test('several turns of the way in one go, and two quick wrong ones: it is there at once, and knows the way back', () => {
  const h = known()
  h.make('R', 'L')
  h.until(['turned'])
  if (h.guide.cube !== h.cube) h.until(['turned'])
  assert.deepEqual(h.guide.rest, ARROWS.slice(2))
  h.make("F'", 'U')
  for (let n = 0; n < 3 && h.guide.cube !== h.cube; n++) h.until(['turned'])
  assert.equal(h.guide.cube, h.cube)
  assert.ok(isSolved(turnAll(h.cube, h.guide.rest)))
})

test('one and the same side four times over, as when no one says it was seen: every turn is counted, and it never gets lost', () => {
  const h = known()
  for (let k = 0; k < 4; k++) { h.make('B'); assert.equal(h.until(['turned', 'lost']).type, 'turned', `turn ${k + 1}`); assert.equal(h.guide.cube, h.cube) }
  assert.deepEqual(h.guide.rest, ARROWS)
})

test('the fewest turns between two cubes', () => {
  assert.deepEqual(turnsBetween(START, turnCube(START, 'R2')), ['R2'])
  assert.equal(turnsBetween(START, turnAll(START, ['R', 'U', "F'"]))?.length, 3)
  assert.equal(turnsBetween(START, turnAll(START, ['R', 'U', "F'", 'L', 'D2', 'B'])), null)
})

test('many turns while nobody looked: it looks at all sides again and finds a way from there', () => {
  const h = known()
  h.make('F', 'U', "L'", 'B2', 'D', "R'", 'U2')
  assert.equal(h.until(['lost', 'turned'], 150).type, 'lost')
  assert.equal(h.guide.phase, 'look')
  const e = h.show()
  assert.deepEqual(e, { type: 'solve', cube: h.cube })
})

test('five turns out of sight: no cube that only nearly looks like it is believed, however long that is held up', () => {
  const h = known()
  for (let n = 0; n < 45; n++) assert.equal(h.look(round(h.i++)).type, 'none')
  h.make('F', 'U', "L'", 'B2', 'D')
  for (let n = 0; n < 110; n++) {
    const e = h.look(round(h.i++))
    if (e.type === 'lost') return
    assert.ok(e.type === 'none' || h.guide.cube === h.cube, `picture ${n}: ${JSON.stringify(e)}`)
    if (h.guide.cube === h.cube) return
  }
  assert.fail('it was not noticed')
})

test('known again and lost once more soon after: what was believed is thrown away, or it comes back with the same wrong cube', () => {
  const lost = (h: Hands) => { h.make('F', 'U', "L'", 'B2', 'D', "R'", 'U2'); assert.equal(h.until(['lost'], 200).type, 'lost'); return h.guide.belief }
  assert.notEqual(lost(known()), null, 'the first time it may well be the lamp')
  const again = known()
  again.guide.lookAgain()
  assert.equal(again.until(['again'], 120).type, 'again')
  assert.equal(lost(again), null)
  assert.deepEqual(again.show(), { type: 'solve', cube: again.cube })
})

test('looked at again, and it is the cube it was, or one further on its way: the way goes on', () => {
  const h = known()
  h.guide.lookAgain()
  assert.equal(h.until(['again', 'solve', 'restart'], 120).type, 'again')
  assert.deepEqual(h.guide.rest, ARROWS)
  h.guide.lookAgain()
  h.make('R', 'L2', 'F2')
  assert.equal(h.show().type, 'again')
  if (h.guide.cube !== h.cube) h.until(['turned'])
  assert.deepEqual(h.guide.rest, ARROWS.slice(5))
  // Solved by somebody else meanwhile.
  h.guide.lookAgain()
  h.make("U'", 'B', 'D')
  if (h.show().type !== 'home') assert.equal(h.until(['home']).type, 'home')
})

test('the last turn, made and seen on a cube held straight: it is home at once, though the front may be turned as well (owner, 2026-12-29)', () => {
  for (const [last, ax, ay] of [['U', 0, 0], ["R'", 0, 0], ['F', 90, 0], ['D', 0, 90], ['B', 0, 90]] as [Turn, number, number][]) {
    const h = known(turnAll(SOLVED, [invertTurn(last)]), [last]), straight = (i: number) => poseAt(ax + 3 * Math.sin(i), ay + 3 * Math.cos(i), 2, [0.2, 0, 10])
    for (let i = 0; i < 12; i++) assert.equal(h.look(straight(i)).type, 'none', `${last}: said too early`)
    h.make(last)
    let n = 0
    while (n < 60 && h.look(straight(n)).type !== 'home') n++
    assert.ok(n < 25, `${last}: ${n / 10} s`)
  }
})

test('a turn that may be made and one that is not: only then is another side asked for', () => {
  const h = known()
  for (let i = 0; i < 12; i++) h.look(round(h.i++))
  assert.equal(h.guide.doubt, false, 'it is plain that nothing was turned')
  // The right side to the camera and nothing else: turned or not, that is the same nine colours, only rolled round.
  h.guide.belief!.suits = () => 3
  assert.equal(h.guide.doubt, true, 'the next cube looks as good as this one')
  // Another cube is believed, only not surely yet: the arrow must not go on asking as if nothing had happened.
  h.guide.belief!.suits = () => 0
  h.guide.belief!.behind = () => 9
  assert.equal(h.guide.doubt, true, 'it says the same for both')
  const next = turnCube(START, 'L')
  Object.defineProperty(h.guide.belief!, 'best', { value: { cube: next, ahead: 0.4, fit: 0.8 } })
  h.guide.belief!.suits = (c) => (c === START ? 3 : 0)
  assert.equal(h.guide.doubt, true, 'another one is the likeliest')
})

test('turn after turn that nobody asked for, and none made good: it stops explaining and looks at all sides again', () => {
  const h = known()
  const wild: Turn[] = ["F'", 'U', "R'", 'U', "F'", 'U', "R'"]
  let e: GuideEvent = { type: 'none' }, made = 0
  for (const t of wild) { h.make(t); made++; e = h.until(['turned', 'lost'], 60); if (e.type === 'lost') break }
  assert.equal(e.type, 'lost')
  assert.ok(made >= 5, `a few wrong turns are only undone: ${made}`)
  assert.ok(h.guide.belief === null, 'nothing it believed is taken along')
  assert.equal(h.show().type, 'solve')
  assert.equal(h.guide.cube, h.cube)
})

test('two wrong turns can leave two sides as they were: from those two alone it is not known again', () => {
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

/** Mixed so well that the flower has to be made. */
const MIXED = turnAll(SOLVED, ['R', 'U', "F'", 'L2', 'D', 'B', "R'", 'U2', 'F', "L'", 'D2', 'B', 'R', "U'", 'F2'])
const taught = (cube = MIXED) => {
  const h = new Hands(cube), learn = new LearnGuide()
  assert.deepEqual(h.show(), { type: 'solve', cube })
  h.guide.change(learn)
  h.guide.take(cube, learn.begin(cube))
  assert.equal(h.guide.phase, 'turn')
  assert.deepEqual(h.guide.rest, learn.rest)
  return { h, learn }
}

test('a child who tries things in the flower is not a stranger; a cube that was swapped still is', () => {
  // Nine turns, none of them asked for: in Løs the fifth one is too many.
  const tries: Turn[] = ['D', 'F', "D'", 'R', 'D', "B'", 'D', 'L', "D'"]
  const { h, learn } = taught()
  for (const t of tries) {
    h.make(t)
    const e = h.until(['turned', 'lost'], 60)
    assert.equal(e.type, 'turned', `after ${t}`)
    assert.equal(h.guide.cube, h.cube)
    assert.deepEqual(h.guide.rest, learn.rest)
  }
  h.make('F', 'U', "L'", 'B2', 'D', "R'", 'U2')
  assert.equal(h.until(['lost', 'home'], 200).type, 'lost')
  // One that only ever gets further from the end is not followed for ever either.
  const s = taught()
  let n = 0, e: GuideEvent = { type: 'none' }
  s.learn.moved = function (cube: CubeState) { this.begin(cube); return { helps: false, on: false, placed: 0, done: null, broke: false, back: true, away: true } }
  for (const t of ['U', 'F', 'U', "R'", 'U', "F'", 'U', 'L', 'U', 'B'] as Turn[]) { s.h.make(t); n++; e = s.h.until(['turned', 'lost'], 60); if (e.type === 'lost') break }
  assert.equal(e.type, 'lost')
  assert.ok(n > 5, String(n))
})

test('with a teacher a turn nobody asked for is told of only when it stays so: one half made was blamed for half a second (2026-12-31)', () => {
  const { h } = taught(), asked = turnCube(h.cube, h.guide.rest[0]), other = turnCube(h.cube, 'F2'), best = (cube: CubeState) => () => ({ cube, ahead: 9, fit: 0.9 })
  const b = h.guide.belief!, look = () => h.look(round(h.i++)).type
  assert.notEqual(asked, other)
  b.simplest = best(other)
  let n = 1
  for (; look() !== 'turned'; n++) assert.ok(n < 40)
  assert.ok(n > 5, `told of after ${n} pictures`)
  // The one that is asked for is praised at once.
  b.simplest = best(turnCube(h.guide.cube, h.guide.rest[0]))
  assert.equal(look(), 'turned')
})

test('from Lær to Løs and back: the same cube, no new look, and another way home', () => {
  const { h, learn } = taught()
  const way = [...h.guide.rest]
  h.make(way[0]); h.until(['turned'])
  assert.equal(h.guide.change(null), true)
  assert.equal(h.guide.phase, 'wait')
  assert.equal(h.look(round(h.i++)).type, 'none')
  // What is turned while the way is being found is seen after.
  h.make('F')
  h.guide.take(h.guide.cube, way.slice(1))
  assert.equal(h.guide.phase, 'turn')
  assert.equal(h.until(['turned']).type, 'turned')
  assert.equal(h.guide.cube, h.cube)
  assert.equal(h.guide.change(learn), true)
  h.guide.take(h.guide.cube, learn.begin(h.guide.cube))
  assert.ok(isSolved(turnAll(h.cube, h.guide.rest)))
  assert.deepEqual(h.guide.rest, learn.rest)
  // While it is still being looked at there is nothing to plan.
  assert.equal(new CubeGuide().change(null), false)
})

test('taught, the number falls by one for each turn of the way, also where a trick ends as the next thing begins', () => {
  const { h } = taught()
  for (let n = h.guide.rest.length, k = 0; k < 24; k++) {
    h.make(h.guide.rest[0])
    assert.equal(h.until(['turned', 'lost']).type, 'turned')
    assert.equal(h.guide.rest.length, --n)
  }
})
