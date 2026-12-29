import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CubeCoach } from './cubeCoach.ts'

/** What is said while these keys come in, one every 100 ms. */
const heard = (c: CubeCoach, from: number, until: number, key: (now: number) => string, seen: (now: number) => boolean = () => true) => {
  const out: [string, number][] = []
  for (let now = from; now < until; now += 100) if (c.hears(key(now), now, seen(now))) out.push([key(now), now])
  return out
}

test('a new step is said at once, twice more while nothing happens, and then never again', () => {
  const c = new CubeCoach(), all = heard(c, 1000, 1_000_000, () => 'turn')
  assert.deepEqual(all.map(([, now]) => now), [1000, 15000, 29000])
  c.fresh()
  assert.equal(c.hears('turn', 1_000_000, true), true)
})

test('somebody who was away and comes back is told again; an empty room is not talked to', () => {
  const c = new CubeCoach(), back = 300_000
  assert.equal(heard(c, 0, back, () => 'scan', () => false).length, 3)
  assert.equal(heard(c, back, back + 60_000, () => 'scan').length, 2)
})

test('a shaking hand does not make it talk: something else to do has to stay, and is not said twice in a row', () => {
  const c = new CubeCoach()
  assert.equal(c.hears('turn', 0, true), true)
  assert.deepEqual(heard(c, 100, 8000, (now) => (Math.floor(now / 200) % 2 ? 'bringR' : 'turn')), [])
  c.fresh()
  c.hears('turn', 10_000, true)
  const all = heard(c, 10_100, 14_000, (now) => (now < 11_000 || now > 12_500 ? 'turn' : 'bringR'))
  assert.deepEqual(all, [['bringR', 11_500]], 'back to the turn: the arrow is enough')
})

test('what was said in other words is only said after its own time', () => {
  const c = new CubeCoach()
  c.mark('wantR', 0, 6000)
  assert.deepEqual(heard(c, 100, 30_000, () => 'wantR').map(([, now]) => now), [6000, 20000])
})

test('a shelf that looks like a cube for a blink now and then is nobody coming back (owner\'s iPad, 2026-12-28: every 14 s, without end)', () => {
  const c = new CubeCoach(), all = heard(c, 0, 600_000, () => 'scan', (now) => now % 8000 < 300)
  assert.equal(all.length, 3)
  assert.equal(heard(c, 610_000, 640_000, () => 'scan').length, 2, 'but a cube held up is')
})

test('what the picture shows too is said three times in a game, and then only to one who is stuck (owner, 2026-12-29)', () => {
  const c = new CubeCoach(), said: number[] = []
  // Ten turns of six seconds each.
  for (let i = 0; i < 10; i++) { c.fresh(); for (let t = 0; t < 6000; t += 100) if (c.hears('turn', i * 6000 + t, true, true)) said.push(i) }
  assert.deepEqual(said, [0, 1, 2])
  c.fresh()
  const stuck: number[] = []
  for (let t = 60_000; t < 160_000; t += 100) if (c.hears('turn', t, true, true)) stuck.push(t)
  assert.equal(stuck.length, 2)
  assert.equal(stuck[0], 69_000)
  // Another thing is not learnt with it, and what no picture shows is always said.
  c.fresh()
  assert.equal(c.hears('bring', 200_000, true, true), true)
  for (let i = 0; i < 6; i++) { c.fresh(); assert.equal(c.hears('more', 210_000 + i * 6000, true), true) }
})
