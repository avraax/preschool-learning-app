import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FACES, OPPOSITE, type Face } from '../../../config/cube/cubeColors.ts'
import { facingOf } from './cubeArrow.ts'
import { HoldAsk, firstSide, offBy, poseOf } from './cubeHold.ts'

const sides = (up: Face) => FACES.filter((f) => f !== up && f !== OPPOSITE[up])

test('held as Lær asks: the top and the front are both plainly in sight, and it is that front', () => {
  for (const up of FACES) for (const front of sides(up)) {
    const p = poseOf({ up, front })
    assert.ok(facingOf(p, up) > 0.55 && facingOf(p, front) > 0.55, `${up}${front}: ${facingOf(p, up)}, ${facingOf(p, front)}`)
    for (const f of FACES) if (f !== up && f !== front) assert.ok(facingOf(p, f) < 0.3, `${f} at ${up}${front}`)
    // A turned cube, not a mirrored one.
    const [a, b, c, d, e, f, g, h, i] = p.r
    assert.ok(Math.abs(a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g) - 1) < 1e-9)
    assert.ok(offBy(p, { up, front }) < 0.01 && offBy(p, { up }) < 0.01)
    assert.ok(offBy(p, { up: OPPOSITE[up] }) > 85)
  }
})

test('the top is brought first, then the front', () => {
  for (const front of sides('D')) {
    assert.equal(firstSide(poseOf({ up: 'U', front }), { up: 'D', front }), 'D')
    for (const other of sides('D')) if (other !== front) assert.equal(firstSide(poseOf({ up: 'D', front: other }), { up: 'D', front }), front)
    assert.equal(firstSide(poseOf({ up: 'D', front }), { up: 'D' }), 'D')
  }
})

test('asked until it is held so, and then not again for a small hand that is not exact, nor while hands are at it', () => {
  const h = new HoldAsk(), want = { up: 'D', front: 'F' } as const
  const good = poseOf(want), tipped = (more: number) => poseOf(want, 45 + more)
  assert.equal(h.look(poseOf({ up: 'D', front: 'R' }), want, 0, true), true)
  assert.equal(h.look(tipped(30), want, 100, true), false)
  for (let t = 200; t < 9000; t += 100) assert.equal(h.look(tipped(t % 200 ? 40 : -40), want, t, true), false)
  const far = poseOf({ up: 'D', front: 'R' })
  for (let t = 9000; t < 15_000; t += 100) assert.equal(h.look(far, want, t, false), false, 'not known just now')
  // Far off for a moment only.
  for (let t = 15_000; t < 16_300; t += 100) assert.equal(h.look(far, want, t, true), false)
  assert.equal(h.look(good, want, 16_300, true), false)
  let at = 0
  for (let t = 17_000; t < 20_000 && !at; t += 100) if (h.look(far, want, t, true)) at = t
  assert.ok(at >= 18_400 && at <= 18_700, String(at))
})

test('any front will do now: nothing is asked when the top is where it was; another front is', () => {
  const h = new HoldAsk(), p = poseOf({ up: 'D', front: 'F' })
  assert.equal(h.look(p, { up: 'D', front: 'F' }, 0, true), false)
  assert.equal(h.look(poseOf({ up: 'D', front: 'L' }), { up: 'D' }, 100, true), false)
  assert.equal(h.look(p, { up: 'D', front: 'R' }, 200, true), true)
  assert.equal(h.look(p, null, 300, true), false)
  assert.equal(h.look(p, { up: 'U' }, 400, true), true)
})

test('one who cannot hold it so is not asked for ever: after a while it goes on as it is, until it is held so or another way is wanted', () => {
  const h = new HoldAsk(), want = { up: 'D', front: 'F' } as const, other = poseOf({ up: 'D', front: 'R' })
  let t = 0
  const asked = (pose: ReturnType<typeof poseOf> | null, w: { up: Face; front?: Face } = want) => h.look(pose, w, (t += 100), true)
  while (asked(other)) assert.ok(t < 25_000)
  assert.ok(t > 15_000, `given up already after ${t} ms`)
  for (let i = 0; i < 400; i++) assert.equal(asked(other), false)
  // Out of sight is no reason to ask again, and another front is something new.
  assert.equal(asked(null), false)
  assert.equal(asked(other, { up: 'D', front: 'B' }), true)
  assert.equal(asked(other), true)
  // The time does not run while nobody looks.
  t += 600_000
  assert.equal(asked(other), true)
  // Held so after all: from then on it is asked for as before.
  while (asked(other));
  assert.equal(asked(poseOf(want)), false)
  let n = 0
  while (!asked(other)) assert.ok(++n < 30)
})
