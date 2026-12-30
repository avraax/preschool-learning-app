import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FACES, OPPOSITE, type Face } from '../../../config/cube/cubeColors.ts'
import { arrowOn, facingOf } from './cubeArrow.ts'
import { NORMAL, type Vec } from './cubeModel.ts'
import { HoldAsk, heldSo, offBy, poseOf, wayTo, type Way } from './cubeHold.ts'
import { turnedAbout } from './drawnChild.ts'
import { lensOf, turnBy, type Pose } from './scan/cubePose.ts'
import { poseAt } from './scan/fakeCube.ts'
import { seededRng } from './seededRng.ts'

const sides = (up: Face) => FACES.filter((f) => f !== up && f !== OPPOSITE[up])

test('held as Lær asks: the top and the front are both plainly in sight, and it is that front', () => {
  for (const up of FACES) for (const front of sides(up)) {
    const p = poseOf({ up, front })
    assert.ok(facingOf(p, up) > 0.55 && facingOf(p, front) > 0.55, `${up}${front}: ${facingOf(p, up)}, ${facingOf(p, front)}`)
    for (const f of FACES) if (f !== up && f !== front) assert.ok(facingOf(p, f) < 0.3, `${f} at ${up}${front}`)
    // A turned cube, not a mirrored one.
    const [a, b, c, d, e, f, g, h, i] = p.r
    assert.ok(Math.abs(a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g) - 1) < 1e-9)
    const off = offBy(p, { up, front })
    assert.ok(off.top < 0.01 && Math.abs(off.round) < 0.01 && heldSo(p, { up, front }))
    assert.ok(offBy(p, { up: OPPOSITE[up] }).top > 85 && !heldSo(p, { up, front: OPPOSITE[front] }))
  }
})

test('the top is brought first, then the front', () => {
  for (const front of sides('D')) {
    assert.equal(wayTo(poseOf({ up: 'U', front }), { up: 'D', front }).side, 'D')
    for (const other of sides('D')) if (other !== front) {
      const way = wayTo(poseOf({ up: 'D', front: other }), { up: 'D', front })
      // Round the top, like a carousel, so the top stays where it is.
      assert.equal(way.side, front)
      assert.ok(Math.abs(turnBy(poseOf({ up: 'D', front: other }).r, NORMAL.D).reduce((n, v, i) => n + v * way.axis[i], 0)) > 0.999)
    }
    assert.equal(wayTo(poseOf({ up: 'D', front }), { up: 'D' }).side, 'D')
  }
})

test('whoever only does what the ring shows gets there from anywhere, in some seconds, and it never turns back on the way (owner\'s iPad, 2026-12-30: "flies around")', () => {
  for (let seed = 0; seed < 300; seed++) {
    const r = seededRng(seed * 13 + 3), want = { up: 'D', front: sides('D')[Math.floor(r() * 4)] } as const, h = new HoldAsk()
    let p = poseAt(-90 + 180 * r(), 360 * r(), 60 * (r() - 0.5), [0, 0, 10.5]), t = 0, axis: Vec = [0, 0, 0], was: Way | null = null, turned = 0
    for (; h.look(p, want, t, true); t += 50) {
      assert.ok(t < 8000, `${seed}: never held as asked`)
      const way = h.way!
      if (was && way.of === was.of && way.axis.reduce((n, v, i) => n + v * was!.axis[i], 0) < 0) turned++
      if (was?.of === 'round' && way.of === 'top') turned++
      was = way
      // The eye follows a moment late, and the hands are not exact.
      if (t % 300 === 0) axis = way.axis.map((v) => v + (r() - 0.5) * 0.35) as unknown as Vec
      p = turnedAbout(p, axis, 70 * 0.05)
    }
    assert.ok(heldSo(p, want))
    assert.equal(turned, 0, `${seed}: it turned back`)
  }
})

test('the ring is drawn the way the cube is to be turned, as it is seen in the mirror', () => {
  const lens = lensOf(320, 240)
  for (const other of ['R', 'L'] as const) {
    const p = poseOf({ up: 'D', front: other }), way = wayTo(p, { up: 'D', front: 'F' })
    const xs = (age: number) => [...arrowOn({ pose: p, lens, turn: 'U', side: null, bring: way.side, about: way.axis, age }).match(/data-cube-real-arrow="" d="([^"]*)"/)![1].matchAll(/[ML](-?[\d.]+) /g)].map((m) => +m[1])
    // Where the near side goes when it is turned so; and the arrow grows from its tail to its tip.
    const go = Math.sign(-way.axis[1]), tail = xs(0), all = xs(2000)
    const grown = Math.max(...all) - Math.max(...tail) > Math.min(...tail) - Math.min(...all) ? 1 : -1
    assert.equal(grown, go, other)
  }
})

test('asked until it is held so, and then not again for a small hand that is not exact, nor while hands are at it', () => {
  const h = new HoldAsk(), want = { up: 'D', front: 'F' } as const
  const good = poseOf(want), tipped = (more: number) => poseOf(want, 45 + more)
  assert.equal(h.look(poseOf({ up: 'D', front: 'R' }), want, 0, true), true)
  assert.equal(h.look(tipped(25), want, 100, true), false)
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

test('a corner goes between two middles: whoever holds it as the ring shows sees them both ("there was no orange there"; owner\'s iPad, WJ47S)', () => {
  let missed = 0
  for (const front of sides('D')) for (const aside of sides('D').filter((f) => f !== front && f !== OPPOSITE[front])) {
    const want = { up: 'D', front, aside } as const, seen = (p: Pose) => [front, aside].every((f) => facingOf(p, f) > 0.02)
    assert.ok(seen(poseOf(want)) && facingOf(poseOf(want), aside) > 0.2 && heldSo(poseOf(want), want))
    for (let seed = 0; seed < 25; seed++) {
      const r = seededRng(seed * 7 + 1), h = new HoldAsk()
      let p = poseAt(-90 + 180 * r(), 360 * r(), 40 * (r() - 0.5), [0, 0, 10.5]), t = 0
      for (; h.look(p, want, t, true); t += 50) { assert.ok(t < 8000, 'never held as asked'); p = turnedAbout(p, h.way!.axis, 3) }
      if (!seen(p)) missed++
    }
  }
  // Held lopsided, as far as is let go: now and then. Straight to the front it was every other time.
  assert.ok(missed <= 14, `${missed} of 200`)
})

test('yellow is on top already: it goes on with the front, and never begins to say the top (cut short after half a second; 2026-12-30)', () => {
  for (const front of sides('D').filter((f) => f !== 'F')) for (const more of [-32, -20, 0, 20]) {
    const h = new HoldAsk(), want = { up: 'D', front } as const
    assert.equal(h.look(poseOf({ up: 'D', front: 'F' }, 45 + more), want, 0, true), true)
    assert.equal(h.way!.of, 'round')
  }
})

test('a wrong turn is made good, and then it goes on: it is not asked to be held as it is held already', () => {
  const h = new HoldAsk(), want = { up: 'D', front: 'F' } as const
  h.look(poseOf(want), want, 0, true)
  // A little off, as hands are after two turns: more than is let go when it is asked for, less than is asked for by itself.
  const p = poseOf(want, 45 - 40)
  for (let t = 100; t < 3000; t += 100) assert.equal(h.look(p, { up: 'D' }, t, true), false)
  for (let t = 3000; t < 6000; t += 100) assert.equal(h.look(p, want, t, true), false)
  assert.equal(h.look(p, { up: 'D', front: 'R' }, 6100, true), true, 'another front is asked for')
  // Between the two: that is not held with the other one in front.
  const other = new HoldAsk(), between = turnedAbout(poseOf(want), turnBy(poseOf(want).r, NORMAL.D), 45)
  other.look(poseOf(want), want, 0, true)
  for (const front of ['R', 'L'] as const) assert.equal(other.look(between, { up: 'D', front }, 100, true), true, front)
})
