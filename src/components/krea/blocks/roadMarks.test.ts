import assert from 'node:assert/strict'
import test from 'node:test'
import { roadMarks, ROAD_EDGE_INSET } from './roadMarks.ts'

// '-' a road cell running along x, '|' one running along z.
const grid = (rows: string[]) => (x: number, z: number) => {
  const c = rows[z]?.[x]
  return c === '-' ? 'x' : c === '|' ? 'z' : null
}

test('a 1-wide road: one centre dash along its run', () => {
  assert.deepEqual(roadMarks(grid(['-----']), 2, 0), [{ alongX: true, across: 0, solid: false }])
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

test('a 2-wide road: the dash on the seam; a crossing or a plaza stays plain', () => {
  const r = grid(['-----', '-----'])
  assert.deepEqual(roadMarks(r, 2, 0).find((m) => !m.solid), { alongX: true, across: 0.5, solid: false })
  assert.equal(roadMarks(r, 2, 1).some((m) => !m.solid), false)
  // Where a side road joins (a T): the main road's cells there are more than 4 across - no lines.
  const t = grid(['.|||.', '.|||.', '-----', '-----', '-----'])
  for (const z of [2, 3, 4]) assert.deepEqual(roadMarks(t, 2, z), [], `junction cell 2,${z}`)
  assert.deepEqual(roadMarks(t, 0, 3), [{ alongX: true, across: 0, solid: false }])
})
