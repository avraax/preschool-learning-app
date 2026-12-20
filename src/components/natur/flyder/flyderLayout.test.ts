// Synker eller flyder?'s layout over the device matrix: everything fits the measured field, the stage is
// the biggest zone, the buttons are big targets, and on the stage nothing touches: the hanging object
// clears every floater, every floater clears every sinker, lanes clear each other, all for the WORST ink
// (a subject filling its whole square).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { flyderLayout } from './flyderLayout.ts'
import { INK } from '../experiment/inkBox.ts'
import { IMPACT_AT, LANES, hangPose, jawY, SPLASH_SFX_MS, SUNK_MAX, SUNK_MIN, TEST_MS, nextLane, poseTop, stageGeometry } from './waterGeometry.ts'
import { spawnSync } from 'node:child_process'
import ffmpeg from 'ffmpeg-static'

// Zone fields (content box under the header, above the Hør igen band) for the matrix sizes.
const FIELDS: Array<[string, number, number]> = [
  ['iPad Pro 12.9 landscape', 1326, 820],
  ['iPad landscape 1024×768', 984, 590],
  ['iPad split view', 638, 820],
  ['iPad portrait', 728, 880],
  ['phone landscape 844×390', 804, 290],
  ['phone landscape 667×375', 627, 275],
  ['phone portrait 375×667', 335, 520],
  ['desktop 1440×900', 1400, 750],
]
const FULL = { top: 0, bottom: 1 }

for (const [name, w, h] of FIELDS) {
  test(`${name}: fits, stage biggest, buttons ≥ 88 px, objects ≥ 44 px, nothing on the stage touches`, () => {
    const L = flyderLayout(w, h)
    const cols = L.columns.split(' ').map((c) => parseFloat(c))
    const rows = L.rows.split(' ').map((r) => parseFloat(r))
    const width = cols.reduce((a, b) => a + b, 0) + (cols.length - 1) * L.gap
    const height = rows.reduce((a, b) => a + b, 0) + (rows.length - 1) * L.gap
    assert.ok(width <= w + 0.5, `width ${width} > ${w}`)
    assert.ok(height <= h + 0.5, `height ${height} > ${h}`)
    assert.ok(L.stage.w <= w && L.stage.h <= h, 'the stage fits')
    assert.ok(L.stage.w * L.stage.h > L.button * L.button, 'the stage is the biggest zone')
    assert.ok(L.button >= 88, `button ${L.button}`)
    // A button fits its grid cell.
    assert.ok(L.wide ? L.button <= cols[0] && L.button <= rows[0] : L.button <= cols[0] && L.button <= rows[1], 'the button fits its cell')

    const g = stageGeometry(L.stage.w, L.stage.h)
    assert.ok(g.s >= 44, `object ${g.s}`)
    // The worst floaters: the least sunk reaches highest, the most sunk lowest.
    const floaterTop = poseTop(true, g, FULL, SUNK_MIN)
    const floaterBottom = poseTop(true, g, FULL, SUNK_MAX) + g.s
    const sinkerTop = poseTop(false, g, FULL)
    assert.ok(g.hangTop + g.s <= floaterTop + 0.5, 'the hanging object must clear a floater in its lane')
    // Every real picture, hung by its grip: the grip point is IN the peg's jaws, under the peg, and its ink
    // stays inside the hanging band (so the clearance above holds for the pictures, not just the square).
    for (const [key, ink] of Object.entries(INK)) {
      if (!key.startsWith('flyder/')) continue
      const p = hangPose(g, ink)
      assert.ok(Math.abs(p.top + g.s * ink.gripY - jawY(g)) < 0.01, `${key}: grip in the jaws`)
      assert.ok(Math.abs(g.lanes[1] - g.s / 2 + p.dx + g.s * ink.gripX - g.lanes[1]) < 0.01, `${key}: grip under the peg`)
      assert.ok(p.top + g.s * ink.bottom <= g.hangTop + g.s + 0.5, `${key}: hangs too low`)
      assert.ok(p.top + g.s * ink.top >= g.lineY - g.pegH, `${key}: pokes far above the line`)
    }
    assert.ok(floaterBottom <= sinkerTop + 0.5, 'a floater must clear a sinker in its lane')
    assert.ok(sinkerTop > g.surface, 'a sinker rests fully under the surface')
    assert.ok(sinkerTop + g.s <= g.sandTop + 0.5, 'a sinker rests ON the sand')
    for (const k of [SUNK_MIN, SUNK_MAX]) { const t = poseTop(true, g, FULL, k); assert.ok(t < g.surface && t + g.s > g.surface, 'a floater sits IN the surface') }
    // Density shows: a heavier floater (ice) rides lower than a light one (cork).
    assert.ok(poseTop(true, g, FULL, 0.8) > poseTop(true, g, FULL, 0.3))
    assert.ok(g.hangTop > g.lineY, 'the object hangs below the line')
    assert.ok(g.glassTop >= g.hangTop + g.s, 'the hanging object is above the tub')
    assert.equal(g.lanes.length, LANES)
    for (let k = 1; k < LANES; k++) assert.ok(g.lanes[k] - g.lanes[k - 1] >= g.s, 'lanes clear each other')
    assert.ok(g.lanes[0] - g.s / 2 >= 0 && g.lanes[LANES - 1] + g.s / 2 <= g.w, 'lanes stay inside the stage')
  })
}

// Owner 2026-12-20: "first the plop, then flyder". The result line is spoken when the fall ends, so the
// splash (its length MEASURED from the shipped file, so a swapped sound can't drift) must be over by then.
test('the splash is over before the voice: plop first, then the word', () => {
  const r = spawnSync(ffmpeg as unknown as string, ['-i', new URL('../../../../public/sounds/ui/natur-flyder-plop.mp3', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), '-f', 'null', '-'], { encoding: 'utf8' })
  const [, mm, ss] = r.stderr.match(/Duration: \d+:(\d+):([\d.]+)/) ?? []
  const ms = (Number(mm) * 60 + Number(ss)) * 1000
  assert.ok(ms > 0, 'the plop was measured')
  assert.ok(ms <= SPLASH_SFX_MS + 20, `the plop is ${ms} ms, longer than SPLASH_SFX_MS`)
  assert.ok(TEST_MS * IMPACT_AT + SPLASH_SFX_MS <= TEST_MS, 'the voice (at the fall\'s end) must come after the plop ends')
})

test('a new object hangs over the lane used longest ago — the centre first, never the one just used', () => {
  assert.equal(nextLane([]), 1)
  assert.equal(nextLane([1]), 0)
  assert.equal(nextLane([1, 0]), 2)
  assert.equal(nextLane([1, 0, 2]), 1)
  assert.equal(nextLane([1, 0, 2, 1]), 0)
  for (let n = 0; n < 30; n++) {
    const used: number[] = []
    for (let k = 0; k < n; k++) used.push(nextLane(used))
    if (used.length) assert.notEqual(nextLane(used), used[used.length - 1])
  }
})
