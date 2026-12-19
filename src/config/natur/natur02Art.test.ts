// Natur PRD-02 §7 guard 7 — art coverage for the three games, read from the DIRECTORIES (the manifests
// are Vite-only): every item, stage, bin and tree has its WebP, and nothing is orphaned.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { FRACTION_ORDER, WASTE_ITEMS } from './affald.ts'
import { SEASON_ITEMS, SEASON_ORDER } from './seasons.ts'
import { ALL_STAGES } from './lifeCycles.ts'

const stems = (rel: string) =>
  readdirSync(new URL(rel, import.meta.url)).filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5)).sort()

test('Sorter affaldet: one WebP per waste item and per bin, no orphan', () => {
  const want = [...WASTE_ITEMS.map((i) => i.id), ...FRACTION_ORDER.map((f) => `bin-${f}`)].sort()
  assert.deepEqual(stems('../../assets/games/natur/affald/'), want)
})

test('Årstidstræet: one WebP per season item and one tree card per season, no orphan', () => {
  assert.deepEqual(stems('../../assets/games/natur/aarstid/'), SEASON_ITEMS.map((i) => i.id).sort())
  assert.deepEqual(stems('../../assets/games/natur/trees/'), [...SEASON_ORDER].sort())
})

test('Fra æg til frø: one WebP per life stage, no orphan', () => {
  assert.deepEqual(stems('../../assets/games/natur/livet/'), ALL_STAGES.map((s) => s.id).sort())
})
