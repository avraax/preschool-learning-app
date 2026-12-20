import { test } from 'node:test'
import assert from 'node:assert/strict'
import { themes } from '../themes.ts'
import { homeAnchorsFor } from './helpers.ts'
import { DOORS } from '../../config/doors.ts'

// Home seats the FIVE doors (Category restructure PRD-01 + Natur PRD-01, shown everywhere since
// 2026-12-20); the legacy 5-section arc is kept for doors-off. Both are the same arc SHAPE
// (scene-and-world.md): outer pair lowest, the middle highest, so the labels read as one band — and the
// doors sit in door order, keyed by each door's primary.
const smile = (ys: number[], id: string) => {
  const mid = Math.floor((ys.length - 1) / 2)
  for (let i = 1; i <= mid; i++) assert.ok(ys[i] <= ys[i - 1], `${id}: left half must climb`)
  for (let i = ys.length - mid; i < ys.length; i++) assert.ok(ys[i] >= ys[i - 1], `${id}: right half must fall`)
}

test('every registered skin seats the 5 sections without doors, on a smile', () => {
  for (const t of themes) {
    const five = homeAnchorsFor(t.scene ?? {}, false)
    assert.equal(five.length, 5, `${t.id}: 5-object arc`)
    assert.ok(!five.some((a) => a.section === 'krea'), `${t.id}: Krea leaked into the section arc`)
    smile([...five].sort((a, b) => a.xPct - b.xPct).map((a) => a.yPct), `${t.id} five`)
  }
})

// Natur PRD-01 §7 guard 5: home seats the FIVE doors in `DOORS` order on the same smile, no bigger
// than the five sections were (D11: freed space is air, not bigger, more toy-like objects).
test('every registered skin seats the 5 doors in door order, on the same smile, no bigger', () => {
  const order = DOORS.map((d) => d.primary)
  for (const t of themes) {
    const doors = homeAnchorsFor(t.scene ?? {}, true)
    assert.equal(doors.length, 5, `${t.id}: 5-door arc`)
    const byX = [...doors].sort((a, b) => a.xPct - b.xPct)
    assert.deepEqual(byX.map((a) => a.section), order, `${t.id}: doors out of order`)
    smile(byX.map((a) => a.yPct), `${t.id} doors`)
    const maxFive = Math.max(...homeAnchorsFor(t.scene ?? {}, false).map((a) => a.scale))
    for (const a of doors) assert.ok(a.scale <= maxFive, `${t.id}: ${a.section} grew`)
    if (t.scene?.homeAnchors?.length) assert.equal(t.scene.homeAnchorsDoors5?.length, 5, `${t.id}: authored a 5-arc but no 5-door arc`)
  }
})
