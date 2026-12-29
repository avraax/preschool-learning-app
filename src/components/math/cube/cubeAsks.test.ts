import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CubeAsks, HERE_MS, type Asked } from './cubeAsks.ts'
import { SOLVED, turnAll, type Turn } from './cubeModel.ts'
import { facingOf } from './cubeArrow.ts'
import type { CubeGuide } from './scan/cubeGuide.ts'
import type { Pose } from './scan/cubePose.ts'
import { poseAt } from './scan/fakeCube.ts'

/** Held so that a turn of the right side is a row that is plainly seen. */
const GOOD = poseAt(20, 30, 0, [0, 0, 10.5])
/** The turning side straight to the camera, and straight away from it. */
const [WHEEL, HIDDEN] = [-90, 90].map((deg) => poseAt(0, deg, 0, [0, 0, 10.5])).sort((a, b) => facingOf(b, 'R') - facingOf(a, 'R'))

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

test('a row gets its arrow, a side seen like a wheel a round one; one that is on the far side is brought round first, and then the arrow is there', () => {
  const s = scene()
  assert.deepEqual(s.see(GOOD), { what: 'turn' })
  assert.equal(s.asks.at(s.now)?.fade, 1)
  assert.deepEqual(s.see(poseAt(0, 0, 0, [0, 0, 10.5]), 1500), { what: 'turn' })
  assert.equal(s.asks.way?.how, 'row')
  assert.deepEqual(s.see(WHEEL, 1500), { what: 'turn' })
  assert.deepEqual(s.asks.way, { how: 'wheel', side: 'R' })
  assert.equal(s.see(HIDDEN, 1500)?.what, 'bring')
  assert.deepEqual(s.see(GOOD, 1500), { what: 'turn' })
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

test('a side that turns like a wheel looks like a cube held on its side: nothing is asked until the hands have been at it', () => {
  const s = scene()
  s.guide.belief.telling = () => false
  s.guide.doubt = true
  s.see(WHEEL, 500)
  assert.deepEqual(s.see(WHEEL, 9000), { what: 'turn' })
  s.see(null, 300)
  assert.deepEqual(s.see(WHEEL, 8500), { what: 'turn' }, 'a blink of the camera took the arrow away')
  assert.equal(s.see(WHEEL, 1000)?.what, 'bring')
  // Held on its side already when that side came round: nothing was turned.
  const quarter: Pose = { r: [0, 1, 2].map((k) => -WHEEL.r[3 + k]).concat(WHEEL.r.slice(0, 3), WHEEL.r.slice(6)), t: WHEEL.t }
  s.asks.fresh()
  s.see(GOOD, 500)
  assert.deepEqual(s.see(quarter, 4000), { what: 'turn' })
  assert.equal(s.asks.way?.how, 'wheel')
  // A quarter round it can only be the turn, or the whole cube: a side that tells is asked for at once.
  s.see(null, 700)
  s.asks.fresh()
  assert.deepEqual(s.see(WHEEL, 1500), { what: 'turn' })
  assert.equal(s.see(quarter, 1300)?.what, 'bring')
  // Seen, and the next turn is of the same side: from here on that is how it is held.
  s.asks.fresh()
  assert.deepEqual(s.see(quarter, 4000), { what: 'turn' })
})

test('the arrow stands while the child thinks: another side is asked for only when the hands have been at it, or after a long while', () => {
  // The turn may be made, and what is in sight does not say.
  const still = scene()
  still.see(GOOD)
  still.guide.doubt = true
  assert.deepEqual(still.see(GOOD, 4500), { what: 'turn' }, 'nothing was done yet: the arrow must not go away')
  assert.equal(still.see(GOOD, 1500)?.what, 'bring')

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

test('out of sight the arrow stands for a blink, fades and is gone; after a while a drawing, and only then the voice', () => {
  const s = scene()
  s.see(GOOD, 500)
  assert.equal(s.see(null, 100), null)
  assert.equal(s.asks.at(s.now)?.fade, 1)
  s.see(null, 200)
  assert.ok(s.asks.at(s.now)!.fade > 0 && s.asks.at(s.now)!.fade < 1)
  s.see(null, 400)
  assert.equal(s.asks.at(s.now), null)
  assert.ok(s.asks.away < HERE_MS)
  s.see(null, 1000)
  assert.ok(s.asks.away > HERE_MS, 'a drawing shows where the cube belongs')
  assert.equal(s.see(null, 1500), null, 'hands may be over it')
  assert.deepEqual(s.see(null, 1200), { what: 'gone', quiet: true }, 'written, as there is no arrow to follow; not said yet')
  assert.deepEqual(s.see(null, 2300), { what: 'gone', quiet: true })
  assert.deepEqual(s.see(null, 3000), { what: 'gone' })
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
  const [a, b] = [awayFrom(-12), awayFrom(12)], alone = [a, b].map((p) => { const s = scene(); return s.see(p, 300) as { what: 'bring'; side: string } })
  assert.equal(alone[0].what, 'bring')
  assert.notEqual(alone[0].side, alone[1].side)
  const s = scene()
  assert.deepEqual(s.see(a, 300), alone[0])
  assert.deepEqual(s.see(FAR_A, 1500), { what: 'turn' })
  assert.deepEqual(s.see(b, 1500), alone[0])
})

test('first the arrow has to be seen; whether the turn is made is asked after that, not in between', () => {
  const s = scene(), far = awayFrom(12)
  s.guide.doubt = true
  s.see(null, 300)
  const first = s.see(far)
  assert.equal(first?.what, 'bring')
  for (let i = 0; i < 80; i++) assert.deepEqual(s.see(far), first)
  s.see(GOOD, 1000)
  assert.equal(s.see(GOOD, 1700)?.what, 'bring', 'now it is asked')
})
