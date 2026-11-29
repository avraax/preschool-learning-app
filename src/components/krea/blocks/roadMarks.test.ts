import assert from 'node:assert/strict'
import test from 'node:test'
import { roadMarks, ROAD_EDGE_INSET } from './roadMarks.ts'

// '-' a road cell running along x, '|' one running along z.
const grid = (rows: string[]) => (x: number, z: number) => {
  const c = rows[z]?.[x]
  return c === '-' ? 'x' : c === '|' ? 'z' : null
}

test('a leftover 1-wide strip (after the eraser) stays plain', () => {
  assert.deepEqual(roadMarks(grid(['-----']), 2, 0), [])
})

test('a 3-wide road (KZR8Y): edge lines on the outer cells, the dash in the middle cell', () => {
  const r = grid(['......', '------', '------', '------'])
  assert.deepEqual(roadMarks(r, 2, 1), [{ alongX: true, across: -0.5 + ROAD_EDGE_INSET, solid: true }])
  assert.deepEqual(roadMarks(r, 2, 2), [{ alongX: true, across: 0, solid: false }])
  assert.deepEqual(roadMarks(r, 2, 3), [{ alongX: true, across: 0.5 - ROAD_EDGE_INSET, solid: true }])
  // A LONE piece (three cells, one deep) still reads as a road running along z - its facing says so.
  const lone = grid(['|||'])
  assert.deepEqual(roadMarks(lone, 1, 0), [{ alongX: false, across: 0, solid: false }])
  assert.equal(roadMarks(lone, 0, 0)[0].solid, true)
})

test('a 2-wide strip: edges only; a junction keeps the far edge; a plaza stays plain', () => {
  const r = grid(['-----', '-----'])
  assert.deepEqual([roadMarks(r, 2, 0), roadMarks(r, 2, 1)].map((ms) => ms.map((m) => (m.solid ? 'E' : 'D')).join('')), ['E', 'E'], 'a 2-wide strip: edges, no dash')
  // Where a side road joins (a T): the main road's cells there are more than 4 across - no lines.
  const t = grid(['.|||.', '.|||.', '-----', '-----', '-----'])
  // At a T the mouth side has no edge line; the main road's DASH carries on; the far side keeps its edge
  // line (owner 2026-11-29: "why don't the stripes continue?" - as in Denmark).
  assert.deepEqual(roadMarks(t, 2, 2), [])
  assert.deepEqual(roadMarks(t, 2, 3), [{ alongX: true, across: 0, solid: false }])
  assert.deepEqual(roadMarks(t, 2, 4), [{ alongX: true, across: 0.5 - ROAD_EDGE_INSET, solid: true }])
  // A plaza of same-way cells wider than 4 stays plain.
  assert.deepEqual(roadMarks(grid(['-----', '-----', '-----', '-----', '-----']), 2, 2), [])
  // Two roads side by side (6 wide) are two roads: each its dash and both edge lines.
  const two = grid(['-----', '-----', '-----', '-----', '-----', '-----'])
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((z) => roadMarks(two, 2, z).map((m) => (m.solid ? 'E' : 'D')).join('')), ['E', 'D', 'E', 'E', 'D', 'E'])
  assert.deepEqual(roadMarks(t, 0, 3), [{ alongX: true, across: 0, solid: false }], 'the main road keeps its dash away from the T')
})

test('hajtænder: the side road gives way at a T and a +, not at a plain corner', () => {
  // Side road (|) meets the main road (-) from above: its last row gets teeth pointing at the main road (+z).
  const t = grid(['.|||.', '.|||.', '-----', '-----', '-----'])
  for (const x of [1, 2, 3]) assert.ok(roadMarks(t, x, 1).some((m) => m.teeth === 1), `teeth at ${x},1`)
  assert.ok(!roadMarks(t, 2, 0).some((m) => m.teeth), 'only the mouth row')
  // A corner: the main road stops at the side road's edge - no teeth.
  const L = grid(['..|||', '..|||', '-----', '-----', '-----'])
  assert.ok(!roadMarks(L, 3, 1).some((m) => m.teeth), 'no teeth at a corner')
  // A +: the crossing road gives way on both sides; the middle stays plain.
  const plus = grid(['.|||.', '-----', '-----', '-----', '.|||.'])
  assert.ok(roadMarks(plus, 2, 0).some((m) => m.teeth === 1) && roadMarks(plus, 2, 4).some((m) => m.teeth === -1))
  assert.deepEqual(roadMarks(plus, 2, 2), [])
})
