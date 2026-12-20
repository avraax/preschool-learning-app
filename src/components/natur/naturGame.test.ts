// Natur PRD-01 §7 guard 6 (the source half) + the game's wiring. `sortModel.test.ts` proves the
// engine; it cannot see whether the board and the game USE it the way the rules say. Read as source,
// comments stripped (a "why" comment naming the forbidden thing must never satisfy or break a guard).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const codeOf = (rel: string): string =>
  readFileSync(new URL(rel, import.meta.url), 'utf8')
    .replace(/\r\n/g, '\n')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')

const board = codeOf('./sort/SortBoard.tsx')
const game = codeOf('./dyr/HvorBorDyretGame.tsx')

test('tap and drag reach the SAME resolve — exactly one call site in SortBoard', () => {
  assert.equal((board.match(/\bresolve\(/g) ?? []).length, 1, 'SortBoard must call resolve( exactly once')
  // Both gestures go through move(): the drop handler and the zone's tap.
  // A drop moves the DRAGGED animal; a zone tap moves the SELECTED one (any animal can be either).
  assert.match(board, /if \(id\.startsWith\(ZONE_PREFIX\)\) move\(String\(e\.active\.id\)\.slice\(ITEM_PREFIX\.length\), id\.slice\(ZONE_PREFIX\.length\)\)/)
  assert.match(board, /if \(selectedId\) move\(selectedId, zone\.id\)\n\s*else onZoneTap\?\.\(zone\)/)
  // Owner, 2026-12-19: no "waiting" animals — every unplaced one is its own draggable.
  // PRD-03: an item may ride in a zone (the water, a seat) — it is the SAME draggable, drawn there.
  assert.match(board, /const nodeOf = \(item: I\) => \(\n\s*<DraggableItem/)
  assert.match(board, /const nodes = items\.filter\(\(item\) => where\(item\) === null\)\.map\(nodeOf\)/)
  assert.match(board, /const ridersOf = \(zoneId: string\) => items\.filter\(\(item\) => where\(item\) === zoneId\)\.map\(nodeOf\)/)
  // A step that is not a verdict (guess, test, seat) is taken BEFORE the one resolve, never instead of it.
  assert.match(board, /if \(intercept\?\.\(item, zone\)\) return\n\s*const result = resolve\(run, state, item\.id, zoneId\)/)
  assert.ok(!/\bresolve\(/.test(game), 'the game must not resolve moves itself')
})

test('kidCollision, never closestCenter; a release over nothing springs back unscored', () => {
  // The board's collision IS kidCollision, behind one tray rule (a release in the tray is no drop).
  assert.match(board, /collisionDetection=\{collision\}/)
  assert.match(board, /if \(p && tray && p\.y >= tray\.top\) return \[\]\n\s*return kidCollision\(args\)/)
  assert.ok(!board.includes('closestCenter'))
  assert.match(board, /if \(!e\.over\) return/)
  assert.match(board, /strategy: MeasuringStrategy\.Always/)
})

// The loop rules (why line only on the 2nd miss, one press one verdict, one task through the seam, the
// late-welcome skip, Hør igen, the hint fade) are the SHARED loop's now and are pinned once in
// natur02Game.test.ts for all four games. What stays here is Hvor bor dyret?'s own.

// Owner, 2026-12-19: every tap on an animal is narrated, each line fitting where the animal is.
test('a sitting animal says where it lives — through the shared placed-item tap, which never also places', () => {
  assert.match(game, /<PlacedItem key=\{a\.id\} id=\{a\.id\} justPlaced=\{justPlaced === a\.id\} reduce=\{reduce\} onSay=\{\(\) => game\.sayPlaced\(animalHomeLine\(a, zone\.id as Habitat\)\)\}>/)
  assert.match(game, /worldScaleOf\(a\.id\)/, 'placed animals keep their real-world proportions')
})

// Owner, 2026-12-19: every tap answers with a touch — on a SIBLING layer (TapBounce), never the draggable's
// own node, whose transform belongs to the drag.
test('every zone tap reaches the touch feedback first, and the bounce never sits on the draggable', () => {
  assert.match(board, /onActivate=\{\(\) => \{\n\s*onZonePress\?\.\(zone\)/, 'every zone tap must reach onZonePress first')
  assert.ok(!/<DraggableItem[^>]*TapBounce/.test(board), 'the bounce must never sit on the draggable node')
})

// The card grid is measured before the first paint (no frame of the unmeasured one-row fallback).
test('the field is measured synchronously on mount (the shared useMeasuredField)', () => {
  const m = codeOf('./sort/useMeasuredField.ts')
  assert.match(m, /useLayoutEffect\(\(\) => \{[\s\S]*?measure\(\)\n\s*if \(typeof ResizeObserver/)
  assert.match(game, /useMeasuredField\(\)/)
})
