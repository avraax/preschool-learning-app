import assert from 'node:assert/strict'
import test from 'node:test'
import { laneOf, roadMarks, ROAD_EDGE_INSET } from './roadMarks.ts'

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
  // Only the INCOMING half: heading +z (towards the main road) the driver keeps right = the -x side. So
  // the low cell whole, the middle cell's low half, nothing on the high cell (owner 2026-11-29).
  const tooth = (x: number) => roadMarks(t, x, 1).find((m) => m.teeth === 1)
  assert.deepEqual([tooth(1)?.half ?? (tooth(1) ? 'whole' : 'none'), tooth(2)?.half, tooth(3) ? 'some' : 'none'], ['whole', -1, 'none'])
  assert.ok(!roadMarks(t, 2, 0).some((m) => m.teeth), 'only the mouth row')
  // A corner: the main road stops at the side road's edge - no teeth.
  const L = grid(['..|||', '..|||', '-----', '-----', '-----'])
  assert.ok(!roadMarks(L, 3, 1).some((m) => m.teeth), 'no teeth at a corner')
  // A +: the crossing road gives way on both sides; the middle stays plain.
  const plus = grid(['.|||.', '-----', '-----', '-----', '.|||.'])
  // From above (heading +z, keep right = -x) the low cell; from below (heading -z, right = +x) the high cell.
  assert.ok(roadMarks(plus, 1, 0).some((m) => m.teeth === 1 && !m.half) && roadMarks(plus, 3, 4).some((m) => m.teeth === -1 && !m.half))
  assert.ok(!roadMarks(plus, 3, 0).some((m) => m.teeth) && !roadMarks(plus, 1, 4).some((m) => m.teeth))
  assert.deepEqual(roadMarks(plus, 2, 2), [])
})

test('a corner carries the outer edge line round the bend; a dead end and a T do not', () => {
  // A road along x ends at x=4 (rows 2-4); a road along z leaves its end upwards (x 2-4).
  const L = grid(['..|||', '..|||', '-----', '-----', '-----'])
  for (const z of [2, 3, 4]) assert.ok(roadMarks(L, 4, z).some((m) => m.end === 1), `end line at 4,${z}`)
  assert.ok(!roadMarks(L, 3, 3).some((m) => m.end), 'only the last column')
  assert.ok(!roadMarks(grid(['-----', '-----', '-----']), 4, 1).some((m) => m.end), 'a dead end stays open')
  const t = grid(['.|||.', '.|||.', '-----', '-----', '-----'])
  assert.ok(!roadMarks(t, 4, 3).some((m) => m.end), 'a T is no corner')
})

test('the centre line follows a bend (owner 2026-11-29)', () => {
  // x road rows 2-4 ends at x=4; z road leaves upwards over columns 2-4. The corner square is x 2-4.
  const L = grid(['..|||', '..|||', '-----', '-----', '-----'])
  const dashes = (x: number, z: number) => roadMarks(L, x, z).filter((m) => !m.solid && !m.teeth)
  assert.deepEqual(dashes(4, 3), [], 'nothing in the last cell')
  // The corner's middle cell: half a dash back along x, half a dash up (towards the joining road, -z).
  assert.deepEqual(dashes(3, 3), [{ alongX: true, across: 0, solid: false, along: -0.25 }, { alongX: false, across: 0, solid: false, along: -0.25 }])
  // The joining side's cell carries the line across into the z road.
  assert.deepEqual(dashes(3, 2), [{ alongX: false, across: 0, solid: false }])
  assert.deepEqual(dashes(1, 3), [{ alongX: true, across: 0, solid: false }], 'before the corner: a plain dash')
})

test('lanes: the two outer cells of a 3-wide road - on through a junction too; none in its middle', () => {
  const r = grid(['......', '------', '------', '------'])
  assert.deepEqual([1, 2, 3].map((z) => laneOf(r, 2, z)), [1, 0, -1])
  const t = grid(['.|||.', '.|||.', '-----', '-----', '-----'])
  assert.equal(laneOf(t, 2, 2), 1, 'the lane runs on past the mouth of a T')
  assert.equal(laneOf(t, 2, 3), 0)
  assert.equal(laneOf(t, 0, 2), 1)
})
