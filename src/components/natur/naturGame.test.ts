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
  assert.match(board, /const nodes = items\.map\(\(item\) => \(\n\s*<DraggableItem/)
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

test('the 2nd-miss why line is spoken from INSIDE the hint branch, never on every wrong move', () => {
  const at = game.indexOf('if (result.hintNow) {')
  assert.ok(at > 0, 'could not find the hint branch — re-point this guard')
  const branch = game.slice(at, game.indexOf('\n      }', at))
  assert.match(branch, /void audio\.speak\(naturDyrHintLine\(item\)\)/)
  assert.match(branch, /setLitZones\(acceptingZones\(/)
  assert.equal((game.match(/naturDyrHintLine\(/g) ?? []).length, 1, 'the why line has exactly one speaker')
})

test('a correct move sounds the ANIMAL (one press, one sound) and never awaits narration', () => {
  assert.match(game, /sfx\.play\(`natur-\$\{soundCueOf\(item\)\}`\)/)
  assert.ok(!/celebrateTier\('micro'\)/.test(game), "the micro tier plays `correct` — a second sound beside the animal's")
  const handler = game.slice(game.indexOf('const onResolved'), game.indexOf('const animalImg'))
  assert.ok(handler.length > 200, 'could not find onResolved')
  assert.ok(!/await\s/.test(handler), 'onResolved must never await (narration or anything else)')
  assert.match(handler, /later\(\(\) => advance\(false\), DWELL_CORRECT\(\)\)/)
  assert.match(handler, /speechHoldMs\(audio\)/)
})

test('one animal = one task through the seam, at the round constant, identical at every level', () => {
  assert.match(game, /useTaskRun\(\{ tasksInRound: HVOR_BOR_DYRET_TASKS, gameId: 'natur\.dyr' \}\)/)
  assert.match(game, /window: HVOR_BOR_DYRET_TASKS/)
  assert.equal((game.match(/run\.thenContinue\(/g) ?? []).length, 1)
  // The cards stand on the skin's own world under a calm wash of its background colour (owner,
  // 2026-12-19): never occlude the world, never a fixed picture behind the cards.
  assert.ok(!/useOccludeWorld\(\)/.test(game), 'the board must show the themed world, not occlude it')
  assert.match(game, /const wash = muiTheme\.palette\.background\.default/)
  assert.match(game, /background: `linear-gradient\(180deg, \$\{alpha\(wash, 0\.86\)\} 0%, \$\{alpha\(wash, 0\.94\)\} 100%\)`/)
})

// Owner, 2026-12-19: every tap on an animal is narrated, each line fitting where the animal is.
test('a tray animal asks "Hvor bor …?"; a sitting animal says where it lives — and never also places', () => {
  assert.match(game, /void audio\.speak\(animalQuestionLine\(a\)\)/)
  const placed = game.slice(game.indexOf('data-placed={a.id}'), game.indexOf('cursor: \'pointer\''))
  assert.match(placed, /onPointerDown=\{\(e\) => e\.stopPropagation\(\)\}/, 'a tap on a sitting animal would reach the zone and place')
  assert.match(placed, /e\.stopPropagation\(\)\n\s*playTapBounce\([^)]*\)[^\n]*\n\s*interacted\.current = true/)
  assert.match(placed, /animalHomeLine\(a, zone\.id as Habitat\)/)
  assert.match(game, /onItemTap=\{\(a\) => \{ interacted\.current = true; pulse\(`item:\$\{a\.id\}`\); setSelectedId\(a\.id\); speakQuestion\(a\) \}\}/)
})

// Owner, 2026-12-19: every tap answers with a touch — an animal boings, a card presses in. Both on a
// SIBLING layer (TapBounce), never the draggable's own node, whose transform belongs to the drag.
test('a tap on an animal or a card gives touch feedback, on a layer the drag does not own', () => {
  assert.match(board, /onActivate=\{\(\) => \{\n\s*onZonePress\?\.\(zone\)/, 'every zone tap must reach onZonePress first')
  assert.match(game, /onZonePress=\{\(z\) => pulse\(`zone:\$\{z\.id\}`\)\}/)
  assert.match(game, /<TapBounce pulse=\{pulseOf\(`zone:\$\{zone\.id\}`\)\} kind="press"/)
  assert.match(game, /<TapBounce pulse=\{pulseOf\(`item:\$\{a\.id\}`\)\} kind="boing"/)
  assert.ok(!/<DraggableItem[^>]*TapBounce/.test(board), 'the bounce must never sit on the draggable node')
})

// Owner, 2026-12-19: Hør igen always repeats the game's own question; and the card grid is measured
// before the first paint (no frame of the unmeasured one-row fallback).
test('Hør igen says the game intro; the grid is measured synchronously on mount', () => {
  const btn = game.slice(game.indexOf('<NaturRepeatButton'), game.indexOf('/>', game.indexOf('<NaturRepeatButton')))
  assert.match(btn, /void audio\.speak\(HVOR_BOR_DYRET_INTRO\)/)
  assert.ok(!/speakQuestion/.test(btn), 'Hør igen must not ask about the active animal')
  assert.match(game, /useLayoutEffect\(\(\) => \{[\s\S]*?measure\(\)\n\s*if \(typeof ResizeObserver/)
})

// Owner, 2026-12-19: the hint glow fades by itself; a card tapped with nothing selected names its place.
test('the hint glow times out, and a bare card tap says the place name', () => {
  // The fade is the shared hook's (app-wide) — no game keeps its own glow timer.
  assert.ok(!/HINT_GLOW_MS|HINT_FADE_MS/.test(game), 'the game must not run its own hint-fade timer')
  assert.match(game, /onZoneTap=\{\(z\) => \{[\s\S]*?void audio\.speak\(habitatNameLine\(z\.id as Habitat\)\)/)
})
