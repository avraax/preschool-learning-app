// Natur PRD-03 §7 guard 1 (the component half) — the experiments run the SHARED loop on the SHARED screen,
// take only their non-verdict steps (guess, test, seat) themselves, and reach the ONE resolve for every
// placement, tapped or dragged. Read as source, comments stripped. `experimentModel.test.ts` proves the
// rules; this proves the games USE them the way the PRD says (a data test can't see the wiring).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const codeOf = (rel: string): string =>
  readFileSync(new URL(rel, import.meta.url), 'utf8')
    .replace(/\r\n/g, '\n')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')

const loop = codeOf('./sort/useSortGame.ts')
const flyder = codeOf('./flyder/SynkerFlyderGame.tsx')
const tub = codeOf('./flyder/WaterTub.tsx')

test('the shared loop: an experiment step is taken BEFORE the one resolve, never while a hit advances', () => {
  assert.match(loop, /intercept: spec\.intercept\n\s*\? \(item: T, zone: SortZone\) => \{\n\s*if \(isAdvancing\.current\) return true/)
  assert.match(loop, /if \(spec\.itemTap\?\.\(item\)\) return\n\s*setSelectedId\(item\.id\)/, 'an item tap the game takes must not also select')
  assert.match(loop, /const trayDone = spec\.done \? spec\.done\(result\.state\) : result\.state\.trayDone/)
  assert.match(loop, /moveTo: \(itemId: string, zoneId: string\) => moveRef\.current\?\.\(itemId, zoneId\)/, 'a game-made placement goes through the board\'s own move')
})

test('Synker eller flyder?: the shared loop and screen, and no loop of its own', () => {
  assert.match(flyder, /useSortGame<FlyderItem>\(\{\n\s*gameId: 'natur\.flyder',\n\s*tasks: FLYDER_TASKS,/)
  assert.match(flyder, /<NaturSortScreen<FlyderItem>/)
  for (const [what, re] of [
    ['a resolve', /\bresolve\(/],
    ['its own task run', /useTaskRun\(/],
    ['a continuation', /thenContinue\(/],
    ['a welcome', /playGameWelcome\(/],
    ['its own hint state', /useNeverFailHint/],
    ['its own board/shell', /<SortBoard|<GameShell|<NaturRepeatButton/],
    ['a raw timer', /setTimeout\(/],
    ['its own miss cue', /spring-back/],
  ] as const) assert.ok(!re.test(flyder), `SynkerFlyderGame has ${what} — it belongs in the shared sort/ files`)
  assert.match(flyder, /hint: naturFlyderHintLine,/)
  assert.match(flyder, /hit: \(i\) => \(\{ cue: 'correct', say: flyderHomeLine\(i\) \}\),/)
})

test('Synker eller flyder?: guess and test are steps; the placement after the test is the one resolve', () => {
  const ic = flyder.slice(flyder.indexOf('intercept: (i, zone) => {'), flyder.indexOf('const { reduce } = game'))
  assert.ok(ic.length > 400, 'intercept not found')
  assert.match(ic, /if \(testing\) return true/, 'a drop during the test is ignored (§4.3)')
  assert.match(ic, /if \(zone\.id === KAR\) \{\n\s*if \(e\.phase === 'test'\) runTest\(i\)/, 'the tub tests only in the test phase')
  assert.match(ic, /if \(e\.phase === 'guess' \|\| \(e\.phase === 'test' && e\.guess !== null\)\) \{\n\s*const r = guess\(e, zone\.id\)/)
  assert.match(ic, /return false\n\s*\},\n\s*\}\)/, 'after the test a shelf falls through to the resolve')
  // The confirm of a right guess is placed by the game through the SAME resolve.
  assert.match(flyder, /confirming\.current = shelfOf\(i\)\n\s*game\.later\(\(\) => game\.moveTo\(i\.id, shelfOf\(i\)\), 40\)/)
})

test('Synker eller flyder?: a wrong guess is the surprise SOUND and attempt 1 — no narration (§2.1)', () => {
  const branch = flyder.slice(flyder.indexOf("r.verdict === 'surprise'"), flyder.indexOf("r.verdict === 'correct'"))
  assert.match(branch, /game\.sfxPlay\('natur-forsoeg-hov'\)\n\s*game\.markMiss\(i\.id\)/)
  assert.ok(!/say\(/.test(branch), 'the reveal of a wrong guess must say nothing')
  // The test's own sound is the press's sound (one press = one sound).
  assert.match(flyder, /game\.sfxPlay\(i\.floats \? 'natur-flyder-plop' : 'natur-flyder-bobler'\)/)
})

test('Synker eller flyder?: nothing gives the guess away (§4.2), and the test runs under the lock (§4.3)', () => {
  // The object only rides in the water AFTER the test, and its pose comes from the REVEALED result.
  assert.match(flyder, /riders=\{where === KAR \? items : \[\]\}/)
  assert.match(flyder, /riderFloats=\{exp\.revealed \? item\.floats : null\}/)
  assert.match(tub, /\{riders\.length > 0 && riderFloats !== null && \(/)
  // A marker never shows the active object: the shelf draws a plain shape when nothing stands on it.
  assert.match(tub, /data-shelf-marker/)
  assert.ok(!/src=\{/.test(tub.slice(tub.indexOf('data-shelf-marker') - 300, tub.indexOf('data-shelf-marker') + 300)), 'the marker must not be a picture')
  assert.match(flyder, /enabled=\{!testing\}/)
  // The fall is a SIBLING picture; the draggable is hidden under it and never transformed.
  assert.match(tub, /visibility: test \? 'hidden' : 'visible'/)
  assert.ok(!/animation[^\n]*\n?[^\n]*\{riders\}/.test(tub), 'no animation on the riders\' box')
})

test('Synker eller flyder?: the water is STILL at rest (perf.mjs: a looping shimmer cost 25–72 ms/s)', () => {
  const loops = tub.match(/infinite/g) ?? []
  assert.equal(loops.length, 0, 'no infinite animation in the tub')
})
