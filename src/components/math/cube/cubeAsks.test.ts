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
/** The turning side straight to the camera: a wheel, not a row. */
const WHEEL = poseAt(0, -90, 0, [0, 0, 10.5])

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

test('a row that is seen gets its arrow; a side seen like a wheel is brought round first, and then the arrow is there', () => {
  const s = scene()
  assert.deepEqual(s.see(GOOD), { what: 'turn' })
  assert.equal(s.asks.arrow?.fade, 1)
  // Of the sides beside the right one, the front one is square to the camera: the arrow lies there.
  assert.deepEqual(s.see(poseAt(0, 0, 0, [0, 0, 10.5]), 1500), { what: 'turn' })
  const wheel = s.see(facingOf(WHEEL, 'R') > 0.9 ? WHEEL : poseAt(0, 90, 0, [0, 0, 10.5]), 1500)
  assert.equal(wheel?.what, 'bring')
  assert.deepEqual(s.see(GOOD, 1500), { what: 'turn' })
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
  assert.equal(s.asks.arrow?.fade, 1)
  s.see(null, 200)
  assert.ok(s.asks.arrow!.fade > 0 && s.asks.arrow!.fade < 1)
  s.see(null, 400)
  assert.equal(s.asks.arrow, null)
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

test('a reading that flips the cube over does not throw the arrow about, unless it goes on saying so', () => {
  const s = scene()
  s.see(GOOD, 500)
  const was = s.asks.arrow!.pose, over = poseAt(20, 30, 90, [0, 0, 10.5])
  s.see(over, 200)
  assert.equal(s.asks.arrow!.pose, was)
  s.see(GOOD, 100)
  s.see(over, 900)
  assert.notEqual(s.asks.arrow!.pose, was)
})

test('all sides were looked at again meanwhile: it does not say "hold it up" about the time before that', () => {
  const s = scene()
  s.see(GOOD, 500)
  s.now += 12_000
  assert.equal(s.see(null, 300), null)
  assert.ok(s.asks.away < HERE_MS)
  assert.deepEqual(s.see(GOOD), { what: 'turn' })
})

/** Like a wheel, and by itself each would ask for another side: the front one, the back one. */
const WHEEL_F = poseAt(-15, -75, 0, [0, 0, 10.5]), WHEEL_B = poseAt(-15, -120, 0, [0, 0, 10.5])

test('the side that was asked for a moment ago stays the one: never two sides named after each other', () => {
  const alone = scene()
  assert.deepEqual(alone.see(WHEEL_B), { what: 'bring', side: 'B' })
  const s = scene()
  assert.deepEqual(s.see(WHEEL_F, 300), { what: 'bring', side: 'F' })
  assert.deepEqual(s.see(GOOD, 1000), { what: 'turn' })
  assert.deepEqual(s.see(WHEEL_B, 1000), { what: 'bring', side: 'F' })
})

test('first the arrow has to be seen; whether the turn is made is asked after that, not in between', () => {
  const s = scene()
  s.guide.doubt = true
  s.see(null, 300)
  for (let i = 0; i < 80; i++) assert.deepEqual(s.see(WHEEL_F), { what: 'bring', side: 'F' })
  s.see(GOOD, 1000)
  assert.equal(s.see(GOOD, 1500)?.what, 'bring', 'now it is asked')
})
