import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Place } from './scan/closeLook.ts'
import { ViewZoom } from './viewZoom.ts'

const SHAPE = { width: 320, height: 240 }
const at = (size: number, x = 160, y = 120): Place => ({ x, y, size })
/** How often it moved. */
const run = (z: ViewZoom, place: (t: number) => Place | null, from: number, to: number): number => { let n = 0; for (let t = from; t < to; t += 33) if (z.look(place(t), SHAPE, t)) n++; return n }

test('far away the picture comes nearer, once, and only after a while; near by it stands still', () => {
  const z = new ViewZoom()
  assert.equal(run(z, () => at(28), 0, 5000), 0)
  assert.equal(z.css, 'none')
  assert.equal(run(z, () => at(10), 5000, 5600), 0, 'too hasty')
  assert.equal(run(z, () => at(10), 5600, 12_000), 1)
  assert.ok(z.scale > 1.6 && z.scale <= 1.9)
  // A shaking hand, and a little to and fro, does not move it.
  assert.equal(run(z, (t) => at(10 + Math.sin(t / 200), 160 + 15 * Math.sin(t / 700), 120), 12_000, 20_000), 0)
})

test('the cube stays in it, the picture has no edge inside the frame, and it does not creep in a corner', () => {
  const z = new ViewZoom()
  run(z, () => at(10), 0, 3000)
  run(z, () => at(10, 290, 200), 3000, 5000)
  const half = 0.5 / z.scale
  assert.ok(Math.abs(290 / 320 - z.x) < half && Math.abs(200 / 240 - z.y) < half)
  for (const v of [z.x, z.y]) assert.ok(v - half > -1e-9 && v + half < 1 + 1e-9, `${v}`)
  assert.equal(run(z, () => at(10, 312, 232), 5000, 9000) <= 1, true)
  assert.equal(run(z, () => at(10, 312, 232), 9000, 15_000), 0)
})

test('back to all of it soon when the cube comes near, and when nobody is there; a hand over it for a moment changes nothing', () => {
  const z = new ViewZoom()
  run(z, () => at(10), 0, 3000)
  assert.equal(run(z, () => null, 3000, 4800), 0)
  assert.equal(run(z, () => null, 4800, 6000), 1)
  assert.equal(z.css, 'none')
  run(z, () => at(10), 6000, 9000)
  assert.ok(z.scale > 1.5)
  run(z, () => at(28), 9000, 10_000)
  assert.equal(z.scale, 1)
})
