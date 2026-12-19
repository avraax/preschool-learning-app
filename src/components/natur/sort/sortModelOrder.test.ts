// Natur PRD-02 §7 guard 4 — the ORDER-AWARE accepts of Fra æg til frø (§4.3). A ring has no start, so
// any rotation is right, but only clockwise; a line has one answer per slot. Every first placement on
// every ring size is enumerated, not sampled.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  acceptingZones,
  createRun,
  dealTray,
  lineAccepts,
  resolve,
  ringAccepts,
  ringSlotPoint,
  slotId,
  slotIndexOf,
  slotZones,
  type OrderedItem,
} from './sortModel.ts'

const stages = (n: number): OrderedItem[] => Array.from({ length: n }, (_, k) => ({ id: `s${k}`, index: k }))
const indexOf = (id: string) => Number(id.slice(1))

const ringRun = (n: number) =>
  createRun<OrderedItem>({ pool: stages(n), zones: slotZones(n), traySize: n, window: n, accepts: ringAccepts(n, indexOf) })

test('slot ids round-trip, and anything else is no slot', () => {
  for (let i = 0; i < 6; i++) assert.equal(slotIndexOf(slotId(i)), i)
  assert.equal(slotIndexOf('skov'), -1)
  assert.equal(slotIndexOf('slot-'), -1)
  assert.deepEqual(slotZones(3, 1).map((z) => z.id), ['slot-1', 'slot-2'])
})

test('LINE: stage k is accepted on slot k and on no other slot', () => {
  const acc = lineAccepts<OrderedItem>()
  for (const n of [3, 4]) {
    for (const it of stages(n)) {
      for (const z of slotZones(n)) {
        assert.equal(acc(it, z, []), slotIndexOf(z.id) === it.index, `n=${n} stage ${it.index} on ${z.id}`)
      }
    }
  }
})

test('RING: with nothing placed, any slot takes any stage', () => {
  for (const n of [3, 4]) {
    const acc = ringAccepts<OrderedItem>(n, indexOf)
    for (const it of stages(n)) for (const z of slotZones(n)) assert.ok(acc(it, z, []))
  }
})

test('RING: after EVERY first placement (s0, k0), each later stage has exactly one slot: s0 + (k − k0) mod n', () => {
  for (const n of [3, 4]) {
    const acc = ringAccepts<OrderedItem>(n, indexOf)
    for (let s0 = 0; s0 < n; s0++) {
      for (let k0 = 0; k0 < n; k0++) {
        const placed = [{ itemId: `s${k0}`, zoneId: slotId(s0) }]
        for (const it of stages(n).filter((x) => x.index !== k0)) {
          const ok = slotZones(n).filter((z) => acc(it, z, placed)).map((z) => slotIndexOf(z.id))
          assert.deepEqual(ok, [(((s0 + it.index - k0) % n) + n) % n], `n=${n} first (s${s0}, k${k0}) stage ${it.index}`)
        }
      }
    }
  }
})

test('RING is CLOCKWISE only: the next stage after the first goes one slot clockwise, never one back', () => {
  for (const n of [3, 4]) {
    const acc = ringAccepts<OrderedItem>(n, indexOf)
    for (let s0 = 0; s0 < n; s0++) {
      const placed = [{ itemId: 's0', zoneId: slotId(s0) }]
      const next = stages(n)[1]
      assert.ok(acc(next, { id: slotId((s0 + 1) % n) }, placed), `n=${n} s0=${s0}: clockwise refused`)
      assert.ok(!acc(next, { id: slotId((s0 - 1 + n) % n) }, placed), `n=${n} s0=${s0}: counter-clockwise accepted`)
    }
  }
})

test('the drawn ring runs clockwise on screen: slot 0 at twelve o\'clock, each next slot turns right', () => {
  for (const n of [3, 4]) {
    const p0 = ringSlotPoint(0, n)
    assert.ok(Math.abs(p0.x) < 1e-9 && p0.y < 0, 'slot 0 is at the top')
    for (let i = 0; i < n; i++) {
      const a = ringSlotPoint(i, n)
      const b = ringSlotPoint((i + 1) % n, n)
      // Screen coordinates (y down): a positive cross product is a clockwise turn as the eye sees it.
      assert.ok(a.x * b.y - a.y * b.x > 0, `n=${n}: slot ${i} → ${i + 1} is not clockwise`)
    }
  }
})

test('RING: from every first slot, placing the rest clockwise lands every stage and fills the ring', () => {
  for (const n of [3, 4]) {
    for (let s0 = 0; s0 < n; s0++) {
      for (let k0 = 0; k0 < n; k0++) {
        const run = ringRun(n)
        let state = dealTray(run)
        for (let step = 0; step < n; step++) {
          const k = (k0 + step) % n
          const r = resolve(run, state, `s${k}`, slotId((s0 + step) % n))
          assert.equal(r.verdict, 'correct', `n=${n} (s${s0},k${k0}) step ${step}`)
          state = r.state
        }
        assert.ok(state.trayDone)
      }
    }
  }
})

test('RING: the 2nd-miss hint lights the COMPUTED slot, not slot k', () => {
  const n = 4
  const run = ringRun(n)
  let state = dealTray(run)
  // The child starts the ring with stage 2 on slot 0, so stage 3 belongs on slot 1 (not slot 3).
  state = resolve(run, state, 's2', slotId(0)).state
  let r = resolve(run, state, 's3', slotId(3))
  assert.equal(r.verdict, 'wrong')
  assert.equal(r.hintNow, false)
  r = resolve(run, r.state, 's3', slotId(2))
  assert.equal(r.hintNow, true)
  assert.deepEqual(acceptingZones(run, r.state, 's3').map((z) => z.id), [slotId(1)])
})

test('LINE at Let: slot 0 is pre-placed and is not a zone, so nothing can be dropped on it', () => {
  const run = createRun<OrderedItem>({
    pool: stages(3).slice(1),
    zones: slotZones(3, 1),
    traySize: 2,
    window: 2,
    accepts: lineAccepts(),
  })
  const state = dealTray(run)
  assert.equal(resolve(run, state, 's1', slotId(0)).verdict, 'ignored')
  assert.equal(resolve(run, state, 's1', slotId(2)).verdict, 'wrong')
  assert.equal(resolve(run, state, 's1', slotId(1)).verdict, 'correct')
})
