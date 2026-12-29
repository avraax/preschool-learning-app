import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Place } from './scan/closeLook.ts'
import { ViewZoom, ZoomGlide } from './viewZoom.ts'

const SHAPE = { width: 320, height: 240 }
const at = (size: number, x = 160, y = 120): Place => ({ x, y, size })
/** How often it moved. */
const run = (z: ViewZoom, place: (t: number) => Place | null, from: number, to: number): number => { let n = 0; for (let t = from; t < to; t += 33) if (z.look(place(t), SHAPE, t)) n++; return n }

test('far away the picture comes nearer, once, and only after a while; near by it stands still', () => {
  const z = new ViewZoom()
  assert.equal(run(z, () => at(28), 0, 5000), 0)
  assert.equal(z.scale, 1)
  assert.equal(run(z, () => at(10), 5000, 5600), 0, 'too hasty')
  assert.equal(run(z, () => at(10), 5600, 12_000), 1)
  assert.ok(z.scale > 2 && z.scale <= 2.5)
})

test('once it is nearer it stands still while the cube is turned, moved about, held nearer and further away, and lost (owner, 2026-12-29)', () => {
  const z = new ViewZoom()
  run(z, () => at(11), 0, 3000)
  const was = [z.scale, z.x, z.y]
  // In and out between 8 and 15 as a sticker's width was in that game, to and fro, and out of sight for up to seven seconds.
  const moves = run(z, (t) => (t % 20_000 > 13_000 ? null : at(11.5 + 3.5 * Math.sin(t / 2300), 160 + 22 * Math.sin(t / 1700), 120 + 12 * Math.cos(t / 1100))), 3000, 180_000)
  assert.equal(moves, 0)
  assert.deepEqual([z.scale, z.x, z.y], was)
})

test('out of the picture it goes after the cube, as near as before, and it does not creep in a corner', () => {
  const z = new ViewZoom()
  run(z, () => at(10), 0, 3000)
  const { scale } = z
  assert.equal(run(z, () => at(10, 250, 170), 3000, 4000), 0, 'too hasty')
  assert.equal(run(z, () => at(10, 250, 170), 4000, 9000), 1)
  assert.equal(z.scale, scale)
  const half = 0.5 / z.scale
  assert.ok(Math.abs(250 / 320 - z.x) < half && Math.abs(170 / 240 - z.y) < half)
  assert.ok(run(z, () => at(10, 312, 232), 9000, 13_000) <= 1)
  for (const v of [z.x, z.y]) assert.ok(v - half > -1e-9 && v + half < 1 + 1e-9, `${v}`)
  assert.equal(run(z, () => at(10, 312, 232), 13_000, 30_000), 0)
})

test('a cube that comes so near that it has no room is shown whole, and with nobody there all of the picture comes back, not before eight seconds', () => {
  const z = new ViewZoom()
  run(z, () => at(10), 0, 3000)
  run(z, () => at(30), 3000, 7000)
  assert.equal(z.scale, 1)
  run(z, () => at(10), 7000, 12_000)
  assert.ok(z.scale > 1.5)
  assert.equal(run(z, () => null, 12_000, 19_800), 0)
  assert.equal(run(z, () => null, 19_800, 21_000), 1)
  assert.equal(z.scale, 1)
})

test('it gets there softly, also when it is sent somewhere else on its way, and never shows the edge of the picture', () => {
  const g = new ZoomGlide(), to = { x: 0.5, y: 0.5, scale: 2.4 }, all: number[] = []
  let t = 0
  const go = (ms: number) => { for (const end = t + ms; t < end; t += 16) { g.step(to, t); all.push(g.scale); const half = 0.5 / g.scale; for (const v of [g.x, g.y]) assert.ok(v - half > -1e-9 && v + half < 1 + 1e-9) } }
  go(500)
  Object.assign(to, { x: 0.75, y: 0.3, scale: 1.6 })
  go(300)
  to.scale = 2.2
  go(5000)
  const speed = all.slice(1).map((v, i) => v - all[i]), jerk = Math.max(...speed.slice(1).map((v, i) => Math.abs(v - speed[i])))
  assert.ok(jerk < 0.012, `${jerk}`)
  assert.ok(Math.max(...all) < 2.4, 'it swung over')
  assert.deepEqual([g.x, g.y, g.scale], [0.75, 0.3, 2.2])
  assert.equal(g.step(to, t), false, 'there, and still at it')
  // Sent back while it is still on its way out to a corner.
  for (const ms of [150, 300, 450]) { Object.assign(to, { x: 0.2, y: 0.8, scale: 2.5 }); go(5000); Object.assign(to, { x: 0.8, y: 0.2 }); go(ms + 150); Object.assign(to, { x: 0.6, y: 0.4, scale: 1.25 }); go(5000) }
  Object.assign(to, { x: 0.5, y: 0.5, scale: 1 })
  go(4000)
  assert.equal(g.css, 'none')
})
