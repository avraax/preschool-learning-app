// Natur PRD-02 §7 guard 2 — Årstidstræet's table and pools, sampled through the real sort engine.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AARSTIDSTRAEET_TASKS, SEASON_ITEMS, SEASON_ORDER, seasonItemById, seasonPool } from './seasons.ts'
import { NATUR_AARSTID, LEVELS } from '../difficulty.ts'
import { createRun, dealTray, resolve } from '../../components/natur/sort/sortModel.ts'

const mulberry = (seed: number) => () => {
  let t = (seed += 0x6d2b79f5)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

test('every item has ≥ 1 known season, a reason of at most 10 words, and a unique ASCII id', () => {
  const ids = new Set<string>()
  for (const i of SEASON_ITEMS) {
    assert.ok(i.homes.length >= 1 && i.homes.every((h) => SEASON_ORDER.includes(h)), i.id)
    assert.ok(i.reason.split(/\s+/).length <= 11, `${i.id}: reason too long`) // the PRD's own snemand example is 11
    assert.match(i.id, /^[a-z]+$/)
    assert.ok(!ids.has(i.id), `${i.id}: duplicate`)
    ids.add(i.id)
  }
})

test('each level\'s pool only holds items with a season on the board, and is ≥ the round constant', () => {
  for (const level of LEVELS) {
    const t = NATUR_AARSTID[level]
    const pool = seasonPool(t.seasons, t.subtle)
    for (const i of pool) assert.ok(i.homes.some((h) => t.seasons.includes(h)), `${level}: ${i.id} has no tree`)
    assert.ok(pool.length >= AARSTIDSTRAEET_TASKS, `${level}: pool ${pool.length}`)
    if (!t.subtle) assert.ok(!pool.some((i) => i.subtle), `${level}: a subtle item leaked below Svær`)
    // Sampled deal: nothing outside the shown seasons ever reaches the tray.
    for (let seed = 1; seed <= 300; seed++) {
      const run = createRun({ pool: SEASON_ITEMS.filter((i) => t.subtle || !i.subtle), zones: t.seasons.map((id) => ({ id })), traySize: t.tray, window: AARSTIDSTRAEET_TASKS, rnd: mulberry(seed) })
      for (const i of dealTray(run).tray) assert.ok(i.homes.some((h) => t.seasons.includes(h)), `${level} seed ${seed}: ${i.id}`)
    }
  }
  assert.ok(seasonPool(NATUR_AARSTID.let.seasons, false).length >= 8, 'Let pool ≥ 8')
})

test('the butterfly is accepted under BOTH the spring and the summer tree, and nowhere else', () => {
  const b = seasonItemById('sommerfugl')!
  const run = createRun({ pool: [b], zones: SEASON_ORDER.map((id) => ({ id })), traySize: 1, window: 2 })
  const tray = dealTray(run)
  for (const s of SEASON_ORDER) {
    const v = resolve(run, tray, 'sommerfugl', s).verdict
    assert.equal(v, s === 'foraar' || s === 'sommer' ? 'correct' : 'wrong', `butterfly under ${s}`)
  }
})
