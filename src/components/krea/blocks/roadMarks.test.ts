import assert from 'node:assert/strict'
import test from 'node:test'
import { roadMarks, ROAD_EDGE_INSET } from './roadMarks.ts'

const grid = (rows: string[]) => (x: number, z: number) => rows[z]?.[x] === '#'

test('a 1-wide road: one centre dash along its run', () => {
  const r = grid(['#####'])
  assert.deepEqual(roadMarks(r, 2, 0), [{ alongX: true, across: 0, solid: false }])
})

test('a 3-wide road (KZR8Y): edge lines on the outer cells, the dash in the middle cell', () => {
  const r = grid(['......', '######', '######', '######'])
  assert.deepEqual(roadMarks(r, 2, 1), [{ alongX: true, across: -0.5 + ROAD_EDGE_INSET, solid: true }])
  assert.deepEqual(roadMarks(r, 2, 2), [{ alongX: true, across: 0, solid: false }])
  assert.deepEqual(roadMarks(r, 2, 3), [{ alongX: true, across: 0.5 - ROAD_EDGE_INSET, solid: true }])
  // Running along z just the same.
  const v = grid(['###', '###', '###', '###', '###'])
  assert.deepEqual(roadMarks(v, 1, 2), [{ alongX: false, across: 0, solid: false }])
  assert.equal(roadMarks(v, 0, 2)[0].solid, true)
})

test('a 2-wide road: the dash sits on the seam; a plaza or a single tile stays plain', () => {
  const r = grid(['#####', '#####'])
  assert.deepEqual(roadMarks(r, 2, 0).find((m) => !m.solid), { alongX: true, across: 0.5, solid: false })
  assert.equal(roadMarks(r, 2, 1).some((m) => !m.solid), false)
  assert.deepEqual(roadMarks(grid(['###', '###', '###']), 1, 1), [])
  assert.deepEqual(roadMarks(grid(['#']), 0, 0), [])
  assert.deepEqual(roadMarks(grid(['######', '######', '######', '######', '######']), 2, 2), [])
})
