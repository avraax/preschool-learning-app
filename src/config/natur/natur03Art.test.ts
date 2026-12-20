// Natur PRD-03 §7 guard 5 (art) — read from the DIRECTORIES (the manifests are Vite-only): every object
// of both experiments has its WebP, the seesaw/plinth parts and both icons exist, and nothing is orphaned.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync } from 'node:fs'
import { FLYDER_ITEMS } from './flyder.ts'
import { VAEGT_ITEMS } from './vaegt.ts'

const stems = (rel: string) =>
  readdirSync(new URL(rel, import.meta.url)).filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5)).sort()

test('Synker eller flyder?: one WebP per object, no orphan', () => {
  assert.deepEqual(stems('../../assets/games/natur/flyder/'), FLYDER_ITEMS.map((i) => i.id).sort())
})

test('Let eller tung: one WebP per object, no orphan', () => {
  assert.deepEqual(stems('../../assets/games/natur/vaegt/'), VAEGT_ITEMS.map((i) => i.id).sort())
})

test('the seesaw in two parts, the two plinths, and both game icons', () => {
  assert.deepEqual(stems('../../assets/games/natur/forsoeg/'), ['plinth-orden', 'plinth-tung', 'vippe-planke', 'vippe-stativ'])
  for (const id of ['natur.flyder', 'natur.vaegt']) {
    assert.ok(existsSync(new URL(`../../assets/themes/icons/games/${id}.webp`, import.meta.url)), `${id} icon`)
  }
})
