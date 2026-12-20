// The objects REST on things (a seat, the sand, a ledge, a plinth) by their measured ink, not their square.
// Re-derived from the committed WebPs, so a re-keyed picture can't silently start hovering again.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { INK } from './inkBox.ts'
import { FLYDER_ITEMS } from '../../../config/natur/flyder.ts'
import { VAEGT_ITEMS } from '../../../config/natur/vaegt.ts'

test('the ink table matches the committed pictures', async () => {
  // @ts-expect-error — a plain .mjs build script, imported for its measuring function
  const { measureAll } = await import('../../../../scripts/measure-natur-ink.mjs')
  assert.deepEqual(await measureAll(), INK, 'run node scripts/measure-natur-ink.mjs')
})

test('every object of both experiments has its ink measured', () => {
  for (const i of FLYDER_ITEMS) assert.ok(INK[`flyder/${i.id}`], `flyder/${i.id}`)
  for (const i of VAEGT_ITEMS) assert.ok(INK[`vaegt/${i.id}`], `vaegt/${i.id}`)
})
