import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CubeAsks, HERE_MS, type Asked } from './cubeAsks.ts'
import { FACES } from '../../../config/cube/cubeColors.ts'
import { ALL_TURNS, NORMAL, SOLVED, scrambleTurns, turnAll, type Turn } from './cubeModel.ts'
import { facingOf } from './cubeArrow.ts'
import { poseOf } from './cubeHold.ts'
import { turnedAbout } from './drawnChild.ts'
import { sidesThatTell } from './scan/cubeBelief.ts'
import type { CubeGuide } from './scan/cubeGuide.ts'
import { turnBy, type Pose } from './scan/cubePose.ts'
import { poseAt } from './scan/fakeCube.ts'
import { seededRng } from './seededRng.ts'

/** Held so that a turn of the right side is a row that is plainly seen. */
const GOOD = poseAt(20, 30, 0, [0, 0, 10.5])
/** The turning side straight to the camera, and straight away from it. */
const [FRONT, HIDDEN] = [-90, 90].map((deg) => poseAt(0, deg, 0, [0, 0, 10.5])).sort((a, b) => facingOf(b, 'R') - facingOf(a, 'R'))

/** A guide that asks for one turn, and a cube that is seen or not, every tenth of a second. */
function scene(turn: Turn = 'R') {
  const guide = { cube: turnAll(SOLVED, ['F', 'U', "R'"] as Turn[]), rest: [turn], doubt: false, belief: { tracked: null as { pose: Pose } | null, telling: () => true } }
  const asks = new CubeAsks(guide as unknown as CubeGuide)
  const s = {
    guide, asks, now: 1000, told: true, last: null as Asked | null,
    /** For so many ms: held like this, or out of sight. */
    see(pose: Pose | null, ms = 100): Asked | null {
      for (let t = 0; t < ms; t += 100) { s.now += 100; guide.belief.tracked = pose && { pose }; s.last = asks.look(s.now, s.told) }
      return s.last
    },
  }
  return s
}

test('a row gets its arrow; when the turning side is in front or behind, the whole cube is brought round first, and then the arrow is there', () => {
  const s = scene()
  assert.deepEqual(s.see(GOOD), { what: 'turn' })
  assert.equal(s.asks.at(s.now)?.fade, 1)
  assert.deepEqual(s.see(poseAt(0, 0, 0, [0, 0, 10.5]), 1500), { what: 'turn' })
  for (const pose of [FRONT, HIDDEN]) {
    assert.equal(s.see(pose, 1500)?.what, 'bring')
    assert.equal(s.asks.side, null)
    assert.deepEqual(s.see(GOOD, 1500), { what: 'turn' })
  }
})

test('the arrow never lies on a row that looks the same after the turn: a side that tells is brought round (every turn there was seen late)', () => {
  const s = scene()
  // Whole but for the back: a turn of the right side changes the front, the top and the bottom, in three places each.
  s.guide.cube = turnAll(SOLVED, ['L'] as Turn[])
  for (const turn of ['R', 'U', 'F'] as Turn[]) for (const f of sidesThatTell(s.guide.cube, turn)) {
    const k = FACES.indexOf(f) * 9, after = turnAll(s.guide.cube, [turn])
    assert.ok([0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => after[k + i] !== s.guide.cube[k + i]).length > 1, `${turn} on ${f}`)
  }
  // Turned L and L' the other way about, the front and back rows are alike: made on purpose, one side that does not tell.
  const alike = turnAll(SOLVED, ['F2', 'U2', 'F2', 'U2', 'F2', 'U2'] as Turn[])
  let blind = 0
  for (const cube of [alike, turnAll(SOLVED, ['R2', 'L2', 'U2', 'D2'] as Turn[]), turnAll(SOLVED, ['F', 'B', 'R', 'L2', 'U', 'D2'] as Turn[])]) for (const turn of ALL_TURNS) {
    const tell = sidesThatTell(cube, turn), dumb = (['U', 'D', 'L', 'R', 'F', 'B'] as const).filter((f) => f !== turn[0] && !tell.includes(f) && facingOf(GOOD, f) > 0.45)
    if (!tell.length || !dumb.length) continue
    const one = scene(turn)
    one.guide.cube = cube
    one.see(GOOD, 600)
    if (one.asks.side) assert.ok(tell.includes(one.asks.side), `${turn}: on ${one.asks.side}`)
    else assert.ok(tell.includes(one.asks.bring!), `${turn}: brings ${one.asks.bring}`)
    blind++
  }
  assert.ok(blind > 5, `${blind}`)
})

test('arrow and ring do not change places for a shaking picture (owner, 2026-12-29: five times in one second)', () => {
  const s = scene()
  s.see(GOOD, 500)
  const kinds = new Set<string>()
  for (let i = 0; i < 30; i++) kinds.add(s.see(i % 3 ? GOOD : HIDDEN)!.what)
  assert.deepEqual([...kinds], ['turn'])
  assert.equal(s.see(HIDDEN, 1200)?.what, 'bring', 'held like that it does change')
  // From one to the next, the new drawing begins when it changed.
  assert.ok(s.now - s.asks.since < 700)
  s.asks.fresh()
  s.see(HIDDEN)
  assert.equal(s.asks.since, s.now, 'another turn: a new drawing at once')
})

test('the side that was asked for is here: no arrow until it is plain that the turn is not made (owner, 2026-12-29: a whole cube was turned on)', () => {
  const s = scene()
  s.see(GOOD, 500)
  s.guide.doubt = true
  s.see(null, 300)
  const ring = s.see(GOOD, 1600) as { what: string; side: 'U' }
  assert.equal(ring.what, 'bring')
  const straight = (['x', 'y'] as const).flatMap((axis) => [0, 90, 180, 270].map((d) => (axis === 'x' ? poseAt(d, 0, 0, [0, 0, 10.5]) : poseAt(0, d, 0, [0, 0, 10.5])))).reduce((a, b) => (facingOf(b, ring.side) > facingOf(a, ring.side) ? b : a))
  // It may be made: as soon as that side is here, nothing is asked and nothing is drawn.
  s.see(straight, 400)
  for (let i = 0; i < 12; i++) { assert.equal(s.see(straight), null); assert.equal(s.asks.at(s.now), null) }
  // It is plain that it is not: the arrow, after a moment.
  s.guide.doubt = false
  assert.equal(s.see(straight, 300), null)
  assert.deepEqual(s.see(straight, 500), { what: 'turn' })
  assert.equal(s.asks.at(s.now)?.fade, 1)
})

test('a side that did not say it is not asked for again, and after two the arrow stands: never a screen with nothing on it for long', () => {
  const s = scene()
  s.guide.doubt = true
  s.see(GOOD, 500)
  const asked: string[] = []
  let empty = 0, most = 0
  for (let i = 0; i < 400; i++) {
    const now = s.asks.bring, pose = now ? [poseAt(0, 0, 0, [0, 0, 10.5]), poseAt(90, 0, 0, [0, 0, 10.5]), poseAt(-90, 0, 0, [0, 0, 10.5]), poseAt(0, 180, 0, [0, 0, 10.5])].reduce((a, b) => (facingOf(b, now) > facingOf(a, now) ? b : a)) : GOOD
    if (now && asked[asked.length - 1] !== now) asked.push(now)
    empty = s.see(pose) ? 0 : empty + 1
    most = Math.max(most, empty)
  }
  assert.equal(asked.length, 2, asked.join())
  assert.equal(new Set(asked).size, 2)
  assert.ok(most <= 31, `${most / 10} s with nothing`)
  assert.deepEqual(s.last, { what: 'turn' })
})

test('the arrow stands while the child thinks: another side is asked for only when the hands have been at it, or after a long while', () => {
  // The turn may be made, and what is in sight does not say.
  const still = scene()
  still.guide.doubt = true
  still.see(GOOD)
  assert.deepEqual(still.see(GOOD, 4500), { what: 'turn' }, 'nothing was done yet: the arrow must not go away')
  assert.equal(still.see(GOOD, 1500)?.what, 'bring')

  // It was plain that it is not made, and now it is not plain any more: something was done.
  const done = scene()
  done.see(GOOD, 500)
  done.guide.doubt = true
  assert.deepEqual(done.see(GOOD, 1200), { what: 'turn' })
  assert.equal(done.see(GOOD, 400)?.what, 'bring')

  const busy = scene()
  busy.see(GOOD)
  busy.guide.doubt = true
  busy.see(null, 300)
  assert.deepEqual(busy.see(GOOD, 900), { what: 'turn' })
  assert.equal(busy.see(GOOD, 800)?.what, 'bring')

  // It is seen, so nothing is asked for; and a new turn begins with an arrow.
  busy.guide.doubt = false
  busy.asks.fresh()
  assert.deepEqual(busy.see(GOOD, 8000), { what: 'turn' })
})

test('hands cover the cube while they turn it: the arrow stands, then fades, and for five seconds nothing else comes; then a drawing with its words, and only then the voice (owner, 2026-12-29)', () => {
  const s = scene()
  s.see(GOOD, 500)
  assert.equal(s.see(null, 800), null)
  assert.equal(s.asks.at(s.now)?.fade, 1)
  s.see(null, 400)
  assert.ok(s.asks.at(s.now)!.fade > 0 && s.asks.at(s.now)!.fade < 1)
  s.see(null, 400)
  assert.equal(s.asks.at(s.now), null)
  assert.equal(s.see(null, 3200), null, 'hands may be over it')
  assert.ok(s.asks.away < HERE_MS && s.asks.away > 4500)
  assert.deepEqual(s.see(null, 500), { what: 'gone', quiet: true }, 'written with the drawing; not said yet')
  assert.ok(s.asks.away > HERE_MS, 'a drawing shows where the cube belongs')
  assert.deepEqual(s.see(null, 3000), { what: 'gone', quiet: true })
  assert.deepEqual(s.see(null, 1200), { what: 'gone' })
  s.see(GOOD)
  assert.equal(s.asks.away, 0)
})

test('nothing said yet, and no cube in sight: the turn is said all the same after a moment', () => {
  const s = scene()
  s.told = false
  assert.equal(s.see(null, 1500), null)
  assert.deepEqual(s.see(null, 1000), { what: 'turn' })
})

test('all sides were looked at again meanwhile: it does not say "hold it up" about the time before that', () => {
  const s = scene()
  s.see(GOOD, 500)
  s.now += 12_000
  assert.equal(s.see(null, 300), null)
  assert.ok(s.asks.away < HERE_MS)
  assert.deepEqual(s.see(GOOD), { what: 'turn' })
})

/** The right side is on the far side in both, and by itself each would ask for another one. */
const FAR_A = poseAt(0, 0, 0, [0, 0, 10.5]), awayFrom = (more: number) => { const far = facingOf(poseAt(0, 90, 0, [0, 0, 10.5]), 'R') < 0 ? 90 : -90; return poseAt(-15, far + more, 0, [0, 0, 10.5]) }

test('the side that was asked for a moment ago stays the one: never two sides named after each other', () => {
  const [a, b] = [awayFrom(-12), awayFrom(12)], alone = [a, b].map((p) => { const s = scene(); return s.see(p, 800) as { what: 'bring'; side: string } })
  assert.equal(alone[0].what, 'bring')
  assert.notEqual(alone[0].side, alone[1].side)
  const s = scene()
  assert.deepEqual(s.see(a, 800), alone[0])
  assert.deepEqual(s.see(FAR_A, 1500), { what: 'turn' })
  assert.deepEqual(s.see(b, 1500), alone[0])
})

test('first the arrow has to be seen; whether the turn is made is asked after that, not in between', () => {
  const s = scene(), far = awayFrom(12)
  s.guide.doubt = true
  s.see(null, 300)
  const first = s.see(far, 800)
  assert.equal(first?.what, 'bring')
  for (let i = 0; i < 80; i++) assert.deepEqual(s.see(far), first)
  s.see(GOOD, 1000)
  assert.equal(s.see(GOOD, 1700)?.what, 'bring', 'now it is asked')
})

test('Lær: how it is to be held comes first, then the arrow; before the arrow nothing is drawn as a turn', () => {
  const s = scene('F'), want = { up: 'D', front: 'R' } as const
  s.asks.lesson = { want, arrow: true, points: null }
  assert.deepEqual(s.see(poseOf({ up: 'U', front: 'R' }), 800), { what: 'hold', want })
  assert.equal(s.asks.bring, 'D', 'the ring brings the top first')
  assert.deepEqual(s.see(poseOf({ up: 'D', front: 'F' }), 800), { what: 'hold', want })
  assert.equal(s.asks.bring, 'R')
  assert.notEqual(s.see(poseOf(want), 1500)?.what, 'hold')
  s.asks.lesson = { want: { up: 'D' }, arrow: false, points: null }
  assert.deepEqual(s.see(poseOf(want), 1500), { what: 'find' })
  assert.equal(s.asks.side, null)
  assert.equal(s.asks.bring, null)
  // Løs again: any way at all.
  s.asks.lesson = null
  assert.equal(s.see(GOOD, 1500)?.what === 'hold', false)
  assert.equal(s.asks.tips, false)
})

test('Lær: what is pointed at is on the far side: that side is brought round, and not when it is in sight', () => {
  const s = scene('F'), held = poseOf({ up: 'D', front: 'F' }), back = FACES.indexOf('B') * 9 + 1, front = FACES.indexOf('F') * 9 + 1
  s.asks.lesson = { want: { up: 'D' }, arrow: false, points: [front] }
  assert.deepEqual(s.see(held, 4000), { what: 'find' })
  s.asks.lesson = { want: { up: 'D' }, arrow: false, points: [back] }
  assert.deepEqual(s.see(held, 900), { what: 'find' }, 'the child may be turning it already')
  assert.deepEqual(s.see(held, 900), { what: 'bring', side: 'B' })
  // Round, like a carousel, and yellow stays on top all the way.
  let p = held
  for (let i = 0; i < 90 && s.asks.bring; i++) { p = turnedAbout(p, s.asks.about!, 5); s.see(p); assert.ok(facingOf(p, 'D') > 0.4, 'yellow is on top all the way') }
  assert.equal(s.asks.bring, null)
  assert.deepEqual(s.see(poseOf({ up: 'D', front: 'B' }), 1500), { what: 'find' })
})

test('just after a turn the hands are still on it: no ring for the first half second, then there is one (it stood there for nothing; 2026-12-30)', () => {
  const s = scene()
  s.see(GOOD, 1000)
  s.asks.fresh()
  for (let i = 0; i < 4; i++) { assert.notEqual(s.see(FRONT)?.what, 'bring'); assert.equal(s.asks.bring, null) }
  assert.equal(s.last, null, 'and nothing is said')
  s.see(GOOD, 1000)
  assert.deepEqual(s.last, { what: 'turn' })
  s.asks.fresh()
  assert.equal(s.see(FRONT, 900)?.what, 'bring')
})

test('Lær: just after a turn nobody is asked to hold it otherwise: it is read as standing wrong for a moment, and the wrong thing was said', () => {
  const want = { up: 'D', front: 'F' } as const, s = scene('F')
  s.asks.lesson = { want, arrow: true, points: null }
  s.see(poseOf(want), 1500)
  s.asks.fresh()
  s.asks.lesson = { want: { up: 'D', front: 'R' }, arrow: true, points: null }
  for (let i = 0; i < 4; i++) { assert.equal(s.see(poseOf({ up: 'F', front: 'U' })), null); assert.equal(s.asks.bring, null) }
  assert.deepEqual(s.see(poseOf(want), 1000), { what: 'hold', want: { up: 'D', front: 'R' } })
  assert.equal(s.asks.bring, 'R')
})

test('Lær: when the arrow finds no side, it is asked to be held as it was asked for, never to bring the side below (owner: "it flies around"; 2026-12-30)', () => {
  const want = { up: 'D', front: 'F' } as const, s = scene('F')
  s.asks.lesson = { want, arrow: true, points: null }
  assert.deepEqual(s.see(poseOf(want), 1500), { what: 'turn' })
  // Tipped back, but not so far that it would be asked for by itself: the front looks straight into the camera, and it is the one that turns.
  const back = poseOf(want, 4)
  s.asks.fresh()
  for (let i = 0; i < 30; i++) { s.see(back); assert.ok(s.asks.bring === null || s.asks.bring === 'D', `${s.asks.bring}`) }
  assert.deepEqual(s.last, { what: 'bring', side: 'D' }, 'yellow is on top already: the ring says it, not the words')
  assert.ok(s.asks.about, 'tipped, not turned round')
  // As the ring shows, and then there is the arrow: they came in turns.
  let p = back
  for (let i = 0; i < 60 && s.asks.bring; i++) { p = turnedAbout(p, s.asks.about!, 6); s.see(p) }
  for (let i = 0; i < 30; i++) { s.see(p); assert.equal(s.asks.bring, null) }
  assert.deepEqual(s.last, { what: 'turn' })
})

test('Lær: the arrow lies on the front when that is what the words go by, and the top shows the turn: nobody is asked to turn the cube away from it', () => {
  const want = { up: 'D', front: 'F' } as const
  for (const turn of ['D', "D'", 'R', 'L'] as Turn[]) for (let seed = 0; seed < 12; seed++) {
    const s = scene(turn)
    s.guide.cube = turnAll(SOLVED, scrambleTurns(20, seededRng(seed + 3)))
    s.asks.lesson = { want, arrow: true, points: null }
    assert.deepEqual(s.see(poseOf(want), 1500), { what: 'turn' }, `${turn} ${seed}`)
    assert.equal(s.asks.side, 'F')
  }
})

test('Lær: however far it is tipped, only the front it was asked for is wanted: arrow, or the hold again, never a ring to a third side (thirty seconds in turns, 2026-12-30)', () => {
  const want = { up: 'D', front: 'L' } as const
  let blind = 0
  for (let seed = 1; seed <= 400 && blind < 6; seed++) {
    const cube = turnAll(SOLVED, scrambleTurns(25, seededRng(seed)))
    // The row in front looks the same after the turn: only the top tells it.
    if (sidesThatTell(cube, "D'").includes('L')) continue
    blind++
    for (const turn of ["D'", 'L'] as Turn[]) for (const round of [-40, 0, 40]) for (let tip = 45; tip >= 0; tip--) {
      const s = scene(turn), at = poseOf(want, tip)
      s.guide.cube = cube
      s.asks.lesson = { want, arrow: true, points: null }
      s.see(poseOf(want), 1500)
      s.asks.fresh()
      s.see(turnedAbout(at, turnBy(at.r, NORMAL.D), round), 2500)
      assert.ok(s.last?.what === 'turn' ? turn === 'L' || s.asks.side === 'L' : s.last?.what === 'hold' || (s.last?.what === 'bring' && s.last.side === 'D'), `${seed} ${turn} ${tip} ${round} ${JSON.stringify(s.last)}`)
    }
  }
  assert.ok(blind >= 6, 'there are such cubes')
})

test('Lær: a piece on the far side is brought round once and looked at, and then the front is asked for once: the cube is not sent to and fro (2026-12-30)', () => {
  const want = { up: 'D', front: 'L' } as const, s = scene("D'"), far = FACES.indexOf('R') * 9 + 1
  const said: string[] = []
  let p = poseOf(want), looked = 0
  const run = (ms: number) => { for (let t = 0; t < ms; t += 100) {
    s.see(p)
    if (s.asks.about) p = turnedAbout(p, s.asks.about, 9)
    const now = s.last ? s.last.what + ('side' in s.last ? s.last.side : '') : ''
    if (now && now !== said[said.length - 1]) said.push(now)
    if (said.length === 3) looked++
  } }
  s.asks.lesson = { want, arrow: false, points: null }
  run(3000)
  s.asks.lesson = { want, arrow: false, points: [far] }
  run(14_000)
  assert.deepEqual(said, ['find', 'bringR', 'find', 'hold', 'find'])
  assert.ok(looked >= 35, `it is looked at for ${looked / 10} s`)
  assert.ok(facingOf(p, 'L') > 0.5, 'and there it is turned')
  s.asks.lesson = { want, arrow: true, points: null }
  run(4000)
  assert.deepEqual(said.slice(5), ['turn'])
})

test('Lær: held about as it was asked for there is always the arrow: a corner between two middles, tipped steeply, got a ring to the side that was in front (2026-12-30)', () => {
  const want = { up: 'D', front: 'F', aside: 'R' } as const
  for (const turn of ['D', "D'", "R'"] as Turn[]) for (let tip = 32; tip <= 56; tip += 3) for (const round of [-11, 0, 11]) {
    const s = scene(turn), at = poseOf(want, tip)
    s.guide.cube = turnAll(SOLVED, scrambleTurns(20, seededRng(5)))
    s.asks.lesson = { want, arrow: true, points: null }
    s.see(poseOf(want), 1500)
    s.asks.fresh()
    assert.deepEqual(s.see(turnedAbout(at, turnBy(at.r, NORMAL.D), round), 2500), { what: 'turn' }, `${turn} ${tip} ${round}`)
  }
})
