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
  // Re-break found these unpinned: the loop must READ a game's first-try and hint-zone overrides.
  assert.match(loop, /const wasFirstTry = spec\.firstTry \? spec\.firstTry\(result\.state, item\.id\) : firstTry\(result\.state, item\.id\)/)
  assert.match(loop, /placeOf: spec\.placeOf,/)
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
  // UI/UX research 2026-12-20: a hit names the result AND its cause (Callaghan & Reich 2019).
  assert.match(flyder, /hit: \(i\) => \(\{ cue: 'correct', say: flyderWhyLine\(i\) \}\),/)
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

test('Synker eller flyder?: a wrong guess is a curious "Hov!" + attempt 1 — never the why line (§2.1, research)', () => {
  const branch = flyder.slice(flyder.indexOf("r.verdict === 'surprise'"), flyder.indexOf("r.verdict === 'correct'"))
  assert.match(branch, /game\.sfxPlay\('natur-forsoeg-hov'\)\n\s*game\.say\(FLYDER_SURPRISE_LINE\)\n\s*cueOn\(\['flyder', 'synker'\]\)\n\s*game\.markMiss\(i\.id\)/)
  assert.ok(!/WhyLine|HomeLine/.test(branch), 'the reveal of a wrong guess must not explain — that is attempt 2\'s')
  // Every step is spoken AND shown: after the guess, "Prøv den i vandet." + the tub's cue.
  assert.match(flyder, /game\.say\(flyderTryLine\(i\)\)\n\s*cueOn\(\[KAR\]\)/)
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

// ── Let eller tung ─────────────────────────────────────────────────────────────────────────────────────
const vaegt = codeOf('./vaegt/LetTungGame.tsx')
const seesaw = codeOf('./vaegt/Seesaw.tsx')

test('Let eller tung: the shared loop and screen, and no loop of its own', () => {
  assert.match(vaegt, /useSortGame<VaegtItem>\(\{\n\s*gameId: 'natur\.vaegt',\n\s*tasks: VAEGT_TASKS,/)
  assert.match(vaegt, /<NaturSortScreen<VaegtItem>/)
  for (const [what, re] of [
    ['a resolve', /\bresolve\(/],
    ['its own task run', /useTaskRun\(/],
    ['a continuation', /thenContinue\(/],
    ['a welcome', /playGameWelcome\(/],
    ['its own hint state', /useNeverFailHint/],
    ['its own board/shell', /<SortBoard|<GameShell|<NaturRepeatButton/],
    ['a raw timer', /setTimeout\(/],
    ['its own miss cue', /spring-back/],
  ] as const) assert.ok(!re.test(vaegt), `LetTungGame has ${what} — it belongs in the shared sort/ files`)
})

test('Let eller tung: a pair is ONE task, and a miss on either object costs its first try', () => {
  assert.match(vaegt, /done: trio \? undefined : \(st: SortState<VaegtItem>\) => st\.placed\.length >= 1,/)
  assert.match(vaegt, /firstTry: trio \? undefined : \(st: SortState<VaegtItem>\) => Object\.values\(st\.misses\)\.every\(\(n\) => n === 0\),/)
  assert.match(vaegt, /hintZones: trio \? undefined : \(\) => \[TUNG\],/, 'the pick\'s hint lights the tung plinth whichever object missed')
  assert.match(vaegt, /dealAll: true,/, 'a pair\'s light object has no home and must still be dealt')
  // The pick is the one resolve: the tung plinth accepts exactly the heavy one; step k the k-th lightest.
  assert.match(vaegt, /accepts: trio \? \(i, z\) => slotOf\(z\.id\) === set\.indexOf\(i\) : \(i, z\) => z\.id === TUNG && i\.id === set\[set\.length - 1\]\.id,/)
})

test('Let eller tung: guess, seat and compare are steps; the pick and the order are the one resolve', () => {
  const ic = vaegt.slice(vaegt.indexOf('intercept: (i, zone) => {'), vaegt.indexOf('const { reduce } = game'))
  assert.match(ic, /if \(tiltingRef\.current\) return true/, 'nothing moves while the seesaw tips (§4.3)')
  assert.match(ic, /if \(zone\.id === VIPPE\) \{ seatCompare\(i\); return true \}\n\s*return false/, 'Svær: the seesaw compares, a step resolves')
  assert.match(ic, /if \(guessFirst && e\.phase === 'guess'\) \{ doGuess\(i\); return true \}\n\s*if \(e\.phase === 'place'\) return false/)
  // A tap on an object after the test sends it through the SAME resolve.
  assert.match(vaegt, /if \(e\.phase === 'place'\) \{ game\.moveTo\(i\.id, TUNG\); return true \}/)
  assert.match(vaegt, /confirming\.current = TUNG\n\s*game\.later\(\(\) => game\.moveTo\(heavy\.id, TUNG\), 40\)/)
})

test('Let eller tung: a wrong guess is a curious "Hov!" + attempt 1; comparing is FREE (§4.2)', () => {
  const branch = vaegt.slice(vaegt.indexOf("if (r.verdict === 'surprise')"), vaegt.indexOf("} else if (r.verdict === 'correct')"))
  assert.match(branch, /game\.sfxPlay\('natur-forsoeg-hov'\)\n\s*game\.say\(VAEGT_SURPRISE_LINE\)\n\s*cueOn\(\[TUNG\]\)\n\s*game\.markMiss\(i\.id\)/)
  assert.ok(!/PairLine|SlotLine/.test(branch), 'the reveal of a wrong guess must not explain — that is attempt 2\'s')
  // Let: the tilt is read aloud before the pick (children don't read it unaided).
  assert.match(vaegt, /tilt\(\(\) => \{ game\.say\(VAEGT_PICK_LINE\); cueOn\(\[TUNG\]\) \}\)/)
  const cmp = vaegt.slice(vaegt.indexOf('const seatCompare = '), vaegt.indexOf('const unseat = '))
  assert.ok(cmp.length > 300, 'seatCompare not found')
  assert.ok(!/markMiss|moveTo|completeTask/.test(cmp), 'comparing must never score or cost')
  assert.match(cmp, /setOrder\(\(o\) => compare\(o\)\)/)
})

test('Let eller tung: the seesaw agrees with the data, tilts the ART only, and is empty until the guess', () => {
  assert.match(vaegt, /useState<Seats>\(\{ left: null, right: null \}\)/, 'Normal: empty and level until the guess')
  // The transform sits on the plank IMAGE; riders follow computed seat points by left/top, never a transform.
  assert.match(seesaw, /data-plank[\s\S]{0,400}transform: `rotate\(\$\{deg\}deg\)`/)
  const rider = seesaw.slice(seesaw.indexOf('data-rider='), seesaw.indexOf('{r.node}'))
  // It rests ON the seat by its measured ink (film review: a flat stone hovered over its pad).
  assert.match(rider, /left: `\$\{p\.x - size \/ 2\}px`,\n\s*top: `\$\{p\.y - size \* r\.inkBottom\}px`/)
  // It LANDS (margin-top, never a transform), and the plank tips only after it has landed.
  assert.match(rider, /animation: reduce \? 'none' : `riderLand \$\{LAND_MS\}ms linear both`/)
  assert.match(vaegt, /const deg = seesawTilt\(grams\(tiltSeats\.left\), grams\(tiltSeats\.right\)\)/)
  assert.match(vaegt, /if \(t !== tiltToken\.current\) return\n\s*setTiltSeats\(seatsRef\.current\)\n\s*game\.sfxPlay\('natur-vaegt-knirk'\)/)
  // Only a test / a comparison holds the board — a single seat never swallows the child's next tap.
  assert.match(vaegt, /\} else tilt\(undefined, false\)/)
  assert.match(vaegt, /\}, !!pair\)/)
  assert.ok(!/transform/.test(rider), 'a rider\'s box must never carry a transform (WebKit drift)')
  assert.equal((seesaw.match(/infinite/g) ?? []).length, 0, 'nothing loops at rest')
})

// ── Motion review (2026-12-20, filmed frame by frame in WebKit) ────────────────────────────────────────
const board = codeOf('./sort/SortBoard.tsx')
const screen = codeOf('./sort/NaturSortScreen.tsx')
const hint = codeOf('./sort/ZoneHint.tsx')
const tubCode = codeOf('./flyder/WaterTub.tsx')

test('a placed object FLIES from where it was — it never pops into its zone', () => {
  assert.match(board, /if \(result\.verdict === 'correct'\) recordItemRect\(item\.id\)\n\s*onResolved\(result, item, zone\)/)
  assert.match(screen, /const flies = justPlaced && !reduce && hasItemRect\(id\)/)
  assert.match(screen, /const from = takeItemRect\(id\)/)
  assert.match(screen, /el\.animate\(/, 'the flight is a one-shot WAAPI on the placed (non-draggable) box')
  assert.match(screen, /justPlaced && !flies \? \(reduce \? 'naturFadeIn/, 'the CSS settle stands down for a flight (two animations would fight)')
})

test('the step cue is ONE-SHOT (three pulses), never a loop — a looping cue at rest costs ~40 ms/s', () => {
  const cueCode = hint.slice(hint.indexOf('export const StepCue'))
  assert.match(cueCode, /animation: reduce \? 'none' : `naturStepCue \$\{CUE_PULSE_MS\}ms ease-in-out 3`/)
  assert.ok(!/infinite/.test(cueCode))
})

test('objects REST on things by their measured ink, and delayed one-shots start invisible', () => {
  assert.match(codeOf('./flyder/waterGeometry.ts'), /h \* \(1 - TUB_SAND\) - s \* ink\.bottom/)
  assert.match(tubCode, /top: `\$\{poseTop\(riderFloats, h, s, riderInk\)\}px`/)
  assert.match(tubCode, /top: `\$\{ledgeTop - s \* inkBottom \+ 2\}px`/)
  // Fill 'both' shows the 0% frame during a delay: bubbles/drops/rings must be invisible at 0%.
  for (const kf of ['tubRipple', 'tubDrop', 'tubBubble']) {
    const at = tubCode.indexOf(`'@keyframes ${kf}'`)
    assert.ok(at > 0, kf)
    assert.match(tubCode.slice(at, at + 220), /'0%': \{ transform: [^}]*opacity: 0 \}/, `${kf} must start invisible`)
  }
})
