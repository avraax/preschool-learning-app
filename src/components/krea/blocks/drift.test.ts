import assert from 'node:assert/strict'
import test from 'node:test'
import { DRIFTERS, driftAt, NEAR_EDGE, settleAt } from './drift.ts'

const open = () => true
const shut = () => false

test('a floater wanders, but never further than its reach - and only over open water', () => {
  for (const kind of ['duck', 'boat', 'fish'] as const) {
    const reach = DRIFTERS[kind]!.reach
    let moved = 0
    for (let t = 0; t < 120; t += 0.37) {
      const d = driftAt(kind, 3, 4, t, open)
      assert.ok(Math.abs(d.dx) <= reach + 1e-9 && Math.abs(d.dz) <= reach + 1e-9, `${kind} out of reach at ${t}`)
      moved = Math.max(moved, Math.hypot(d.dx, d.dz))
      // Hemmed in (the bank, or another floater, on every side): it stays inside its own cell's middle.
      const h = driftAt(kind, 3, 4, t, shut)
      assert.ok(Math.abs(h.dx) <= NEAR_EDGE + 1e-9 && Math.abs(h.dz) <= NEAR_EDGE + 1e-9, `${kind} over the bank at ${t}`)
    }
    assert.ok(moved > reach * 0.6, `${kind} hardly moves`)
  }
})

test('only the open side is reached over: land to the east keeps it west of its cell edge', () => {
  const noEast = (dx: number) => dx <= 0
  for (let t = 0; t < 120; t += 0.29) assert.ok(driftAt('duck', 0, 0, t, noEast).dx <= NEAR_EDGE + 1e-9)
})

test('slow, smooth and settled: tiny steps per frame, nothing before it settles, others never drift', () => {
  for (let t = 0; t < 60; t += 0.05) {
    const a = driftAt('boat', 2, 2, t, open), b = driftAt('boat', 2, 2, t + 0.05, open)
    assert.ok(Math.hypot(b.dx - a.dx, b.dz - a.dz) < 0.01, 'a jump between two 20 fps frames')
  }
  assert.deepEqual(driftAt('duck', 1, 1, 5, open, 0), { dx: 0, dz: 0, dy: 0, yaw: 0, roll: 0 })
  assert.deepEqual(driftAt('cow', 1, 1, 5, open), { dx: 0, dz: 0, dy: 0, yaw: 0, roll: 0 })
  assert.equal(settleAt(0), 0)
  assert.equal(settleAt(5000), 1)
  assert.ok(settleAt(1000) > 0.4 && settleAt(1000) < 0.6)
})
