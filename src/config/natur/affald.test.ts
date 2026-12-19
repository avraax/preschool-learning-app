// Natur PRD-02 §7 guard 1 — Sorter affaldet's table. The municipality rule (§4.1) is the place a game
// that seems to work can still teach something wrong, so these pin the facts, not just the shape.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  AFFALD_SOURCE,
  DENIED_ITEM_IDS,
  FRACTIONS,
  FRACTION_ORDER,
  SORTER_AFFALDET_TASKS,
  WASTE_ITEMS,
  wastePool,
  type Fraction,
} from './affald.ts'
import { NATUR_AFFALD, LEVELS } from '../difficulty.ts'
import { createRun, dealTray } from '../../components/natur/sort/sortModel.ts'

const mulberry = (seed: number) => () => {
  let t = (seed += 0x6d2b79f5)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

test('every item maps to EXACTLY one known fraction, and ids are unique ASCII (they name art files)', () => {
  const ids = new Set<string>()
  for (const i of WASTE_ITEMS) {
    assert.equal(i.homes.length, 1, `${i.id}: belongs to ${i.homes.length} fractions`)
    assert.ok(FRACTION_ORDER.includes(i.homes[0]), `${i.id}: unknown fraction ${i.homes[0]}`)
    assert.match(i.id, /^[a-z]+$/, `${i.id}: not a plain ASCII id`)
    assert.ok(!ids.has(i.id), `${i.id}: duplicate`)
    ids.add(i.id)
    assert.ok(i.listed.length > 3, `${i.id}: no official-list wording recorded (§4.1 audit trail)`)
  }
})

test('the official pictogram colours, pinned — a colour guessed from memory fails here', () => {
  // VEJ nr 9793 af 01/07/2022 (CMYK) + affaldspiktogrammer.dk (hex). Re-read both before changing one.
  assert.deepEqual(
    Object.fromEntries(FRACTION_ORDER.map((f) => [f, [FRACTIONS[f].hex, FRACTIONS[f].cmyk]])),
    {
      mad: ['#00A04B', '80 0 90 0'],
      papir: ['#0082BE', '95 35 5 0'],
      plast: ['#961E82', '50 95 0 0'],
      glas: ['#21B685', '75 0 55 0'],
      metal: ['#5A6E78', '25 0 0 65'],
      rest: ['#141414', '20 20 20 100'],
      farligt: ['#E10F1E', '0 100 90 0'],
    },
  )
  assert.match(AFFALD_SOURCE, /^https:\/\/www\.retsinformation\.dk\//)
})

test('each level shows the PRD\'s bins, and NO item of an absent fraction is ever dealt (sampled)', () => {
  const expected: Record<string, Fraction[]> = {
    let: ['mad', 'papir', 'plast'],
    normal: ['mad', 'papir', 'plast', 'glas', 'metal'],
    svaer: ['mad', 'papir', 'plast', 'glas', 'metal', 'rest', 'farligt'],
  }
  for (const level of LEVELS) {
    const t = NATUR_AFFALD[level]
    assert.deepEqual([...t.bins], expected[level])
    for (let seed = 1; seed <= 400; seed++) {
      const run = createRun({
        pool: WASTE_ITEMS,
        zones: t.bins.map((id) => ({ id })),
        traySize: t.tray,
        window: SORTER_AFFALDET_TASKS,
        rnd: mulberry(seed),
      })
      for (let tray = 0; tray < 6; tray++) {
        for (const item of dealTray(run).tray) {
          assert.ok(t.bins.includes(item.homes[0]), `${level} seed ${seed}: dealt ${item.id} but its bin ${item.homes[0]} is hidden`)
        }
      }
    }
  }
  // Batteries/spray cans (farligt) only where that bin exists: Svær.
  assert.ok(!wastePool(NATUR_AFFALD.normal.bins).some((i) => i.homes[0] === 'farligt'))
})

test('no bin restates its own answer: a fraction\'s pictogram motif is never an item (§5)', () => {
  const itemIds = new Set(WASTE_ITEMS.map((i) => i.id))
  for (const f of FRACTION_ORDER) {
    assert.ok(!itemIds.has(FRACTIONS[f].motif), `${f}: its pictogram motif "${FRACTIONS[f].motif}" is a dealable item`)
  }
})

test('nothing pant and no battery exists in the table (§4.1)', () => {
  for (const denied of DENIED_ITEM_IDS) {
    assert.ok(!WASTE_ITEMS.some((i) => i.id === denied), `denied item ${denied} is in the table`)
  }
  for (const i of WASTE_ITEMS) {
    assert.doesNotMatch(`${i.id} ${i.name}`, /pant|sodavand|batteri/i, `${i.id} looks like a pant item or a battery`)
  }
  // The excluded fractions never come back as items under another name.
  // Letter boundaries, not `\b` (ASCII-only): "syltetøjsglas" must not read as "tøj".
  for (const i of WASTE_ITEMS) {
    assert.doesNotMatch(i.name, /(?<!\p{L})(pap|tekstil|tøj)(?!\p{L})|karton/iu, `${i.id}: an excluded fraction`)
  }
})

test('the source file cites the official vejledning (the municipality audit trail)', () => {
  const src = readFileSync(new URL('./affald.ts', import.meta.url), 'utf8')
  assert.ok(src.includes('VEJ nr 9793'), 'affald.ts no longer names its source')
})
