// Natur PRD-03 §7 guard 1 (the component half) — the experiments run the SHARED loop on the SHARED screen,
// take only their non-verdict steps (guess, test, seat) themselves, and reach the ONE resolve for every
// placement. Read as source, comments stripped. Since the one-tap rebuilds (2026-12-20) each game's answer
// is its own step and the GAME places the true answer through the one resolve; this proves the wiring.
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
  assert.match(flyder, /rate: NATUR_EXPERIMENT_RATE,/, 'every line at the game\'s own slower rate (owner 2026-12-23)')
  // A hit names the result AND its cause (Callaghan & Reich 2019) — under the marimba for a right guess,
  // under the curious "Hov!" when the water surprised (a wrong guess is never an error).
  assert.match(flyder, /hit: \(i\) => \(\{ cue: missed\.current \? 'natur-forsoeg-hov' : 'correct', say: flyderWhyLine\(i\) \}\),/)
})

// The one-tap flow (owner, 2026-12-20: "fewer clicks, phases").
const answerFn = flyder.slice(flyder.indexOf('const answer = (i: FlyderItem, guess: Shelf) => {'), flyder.indexOf('const { ref: zonesRef'))
const answerTap = answerFn.slice(0, answerFn.indexOf('const release = '))

test('Synker eller flyder?: ONE tap answers; the stage only asks; only the game\'s own placement reaches the resolve', () => {
  const ic = flyder.slice(flyder.indexOf('intercept: (i, zone) => {'), flyder.indexOf('const { reduce } = game'))
  assert.ok(ic.length > 200, 'intercept not found')
  assert.match(ic, /if \(confirming\.current\) \{\n\s*if \(zone\.id !== confirming\.current\) return true\n\s*confirming\.current = null\n\s*return false\n\s*\}/)
  assert.match(ic, /if \(falling \|\| choice\) return true/, 'one answer per object; nothing during the fall')
  assert.match(ic, /if \(!isShelf\(zone\.id\)\) \{ game\.say\(flyderQuestionLine\(i\)\); return true \}/)
  assert.match(ic, /answer\(i, zone\.id\)\n\s*return true/)
  assert.equal((ic.match(/return false/g) ?? []).length, 1, 'the confirm is the only way into the resolve')
  assert.match(flyder, /enabled=\{!falling\}/)
  // Nothing waits in a tray and nothing is dragged: the band is Hør igen alone, the stage ignores riders.
  assert.match(flyder, /trayItems=\{false\}/)
  assert.match(flyder, /placeOf: \(\) => KAR,/)
  assert.match(flyder, /renderZone=\{\(zone, \{ over, shake \}\) => \{/)
})

test('Synker eller flyder?: the peg lets go on ANY answer, and the TRUE answer is placed through the one resolve', () => {
  assert.ok(answerFn.length > 400, 'answer() not found')
  // The fall is not gated on the guess being right (a wrong guess that did nothing would make it a quiz).
  const fallAt = answerFn.indexOf("p.key === cur.key ? { ...p, state: 'fell' }")
  assert.ok(fallAt > 0, 'the current piece falls')
  assert.ok(!/if \(right\)|if \(!right\) return|right &&/.test(answerFn.slice(0, fallAt)), 'nothing may gate the fall on the guess')
  // First the plop, then the voice (owner): the tap drops it at once and says nothing itself — the
  // result line is the hit's, after the fall.
  assert.match(answerTap, /release\(i, cur, right, reduce \? TEST_MS_REDUCED : TEST_MS\)/)
  assert.ok(!/game\.say\(|later\(/.test(answerTap), 'nothing spoken or delayed on the tap itself')
  // The water's own sound at the moment it meets the water.
  assert.match(answerFn, /game\.later\(\(\) => game\.sfxPlay\(i\.floats \? 'natur-flyder-plop' : 'natur-flyder-bobler'\), reduce \? 0 : fall \* IMPACT_AT\)/)
  // A wrong guess: attempt 1, the true answer glows; then the game places the TRUE answer (never the guess).
  assert.match(answerFn, /if \(!right\) \{\n\s*missed\.current = true\n\s*game\.markMiss\(i\.id\)\n\s*setReveal\(shelfOf\(i\)\)\n\s*\}/)
  assert.match(answerFn, /confirming\.current = shelfOf\(i\)\n\s*game\.later\(\(\) => game\.moveTo\(i\.id, shelfOf\(i\)\), 40\)/)
  assert.ok(!/moveTo\(i\.id, guess\)/.test(answerFn))
})

test('Synker eller flyder?: nothing gives the answer away while it hangs', () => {
  // The hanging pose is the same for both answers; the result is drawn only once it has fallen.
  assert.match(tub, /const hang = hangPose\(g, p\.ink\)\n\s*const hangTop = hang\.top\n\s*const top = p\.state === 'hang' \? hangTop : restTop/)
  // The peg HOLDS it: hanging, the measured grip point sits under the peg (owner 2026-12-20).
  assert.match(tub, /const left = cx - s \/ 2 \+ \(p\.state === 'hang' \? hang\.dx : 0\)/)
  assert.match(tub, /data-piece-result=\{p\.state === 'hang' \? undefined : p\.floats \? 'flyder' : 'synker'\}/)
  assert.match(tub, /p\.state === 'hang'\n\s*\? 'none'/, 'a hanging object plays no float/sink motion')
  // The answer buttons are concept pictures, never the active object.
  const btn = tub.slice(tub.indexOf('export const AnswerButton'))
  assert.ok(btn.length > 500 && !/src=\{/.test(btn), 'an answer button must not show a picture of the object')
  // Calm by design (owner, 2026-12-20: as few elements calling for attention as possible): no pulse on the
  // buttons; the only glow is the true answer after a wrong guess.
  assert.ok(!/StepCue|cue=\{/.test(flyder + btn), 'no step cue on the answer buttons')
  assert.match(flyder, /glowing=\{reveal === a\}/)
})

test('Synker eller flyder?: the tub keeps the result — it lands in its lane, the one under it in the same layer makes room', () => {
  assert.match(answerFn, /p\.state === 'fell' && p\.lane === cur\.lane && p\.floats === cur\.floats \? \{ \.\.\.p, state: 'gone' \}/)
  assert.match(flyder, /lane: nextLane\(kept\.map\(\(p\) => p\.lane\)\), state: 'hang'/)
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

test('Let eller tung: a pair is ONE task, a miss on either object costs it, only the game reaches the resolve', () => {
  assert.match(vaegt, /done: \(st: SortState<VaegtItem>\) => st\.placed\.length >= 1,/)
  assert.match(vaegt, /firstTry: \(st: SortState<VaegtItem>\) => Object\.values\(st\.misses\)\.every\(\(n\) => n === 0\),/)
  assert.match(vaegt, /intercept: \(_i, zone\) => \{\n\s*if \(confirming\.current && zone\.id === confirming\.current\) \{ confirming\.current = null; return false \}\n\s*return true\n\s*\},/)
  assert.match(vaegt, /hit: \(\) => \(\{ cue: missed\.current \? 'natur-forsoeg-hov' : 'correct', say: vaegtPairLine\(heavy, light\) \}\),/)
  assert.match(vaegt, /trayItems=\{false\}/)
  assert.match(vaegt, /rate: NATUR_EXPERIMENT_RATE,/, 'every line at the experiments\' slower rate (owner 2026-12-23)')
})

const vAnswer = vaegt.slice(vaegt.indexOf('const answer = (side: -1 | 1) => {'), vaegt.indexOf('const { ref: zonesRef'))

test('Let eller tung: ONE tap — the seesaw tips on ANY answer, heavy end down; nothing is said on the tap', () => {
  assert.ok(vAnswer.length > 300, 'answer() not found')
  const tipAt = vAnswer.indexOf('setTipped(')
  assert.ok(tipAt > 0)
  assert.ok(!/if \(right\)|if \(!right\) return|right &&/.test(vAnswer.slice(0, tipAt)), 'nothing may gate the tip on the guess')
  assert.match(vAnswer, /setTipped\(tiltSide\(leftItem\.grams, rightItem\.grams\) \|\| pair\.heavySide\)/)
  assert.match(vAnswer, /game\.act\(\)/, 'the tap stops the question and counts as acting')
  assert.ok(!/game\.say\(/.test(vAnswer), 'nothing spoken on the tap: first the sounds, then the voice')
  // The experiment's sounds at their moments, then the result through the one resolve.
  assert.match(vAnswer, /game\.sfxPlay\('natur-vaegt-knirk'\), reduce \? 0 : TIP_DELAY_MS\)/)
  assert.match(vAnswer, /game\.sfxPlay\('natur-vaegt-dunk'\), reduce \? 120 : TIP_DELAY_MS \+ TIP_MS \* CONTACT_AT\)/)
  assert.match(vAnswer, /if \(!right\) \{\n\s*missed\.current = true\n\s*game\.markMiss\(light\.id\)\n\s*setGlow\(heavy\.id\)\n\s*\}/)
  assert.match(vAnswer, /\}, reduce \? 600 : RESOLVE_MS\)/)
  assert.match(vAnswer, /confirming\.current = VIPPE\n[\s\S]*game\.later\(\(\) => game\.moveTo\(heavy\.id, VIPPE\), 40\)/)
})

test('Let eller tung: the stage — two half-stage targets, guarded; the tip to the CONTACT angle; drawn at size; still at rest', () => {
  assert.match(seesaw, /const deg = tipped \* g\.contactDeg/)
  assert.match(seesaw, /onPointerDown=\{\(e\) => e\.stopPropagation\(\)\}\n\s*onClick=\{\(e\) => \{ e\.stopPropagation\(\); if \(canPick\) onPick\(side\) \}\}/)
  assert.match(seesaw, /width: '50%'/, 'each side is half the stage (a feather is as easy to pick as a melon)')
  assert.match(vaegt, /canPick=\{!tipped && game\.gameReady && !game\.leaving\}/)
  assert.match(seesaw, /const size = g\.base \* sizeScale\(o\.rank\)/, 'objects at their SIZE: big ≠ heavy must be seen')
  assert.equal((seesaw.match(/infinite/g) ?? []).length, 0, 'nothing loops at rest')
  // The landing waits for the plank to level, and starts invisible.
  assert.match(seesaw, /'0%': \{ transform: `translateY\(\$\{-size \* 0\.45\}px\)`, opacity: 0,/)
  assert.match(seesaw, /riderLand \$\{LAND_MS\}ms linear \$\{RESET_MS\}ms both/)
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
  assert.match(codeOf('./flyder/waterGeometry.ts'), /: g\.sandTop - g\.s \* ink\.bottom/)
  assert.match(tubCode, /const restTop = poseTop\(p\.floats, g, p\.ink, p\.sunk\)/)
  // Fill 'both' shows the 0% frame during a delay: bubbles/drops/rings must be invisible at 0%.
  for (const kf of ['tubRipple', 'tubDrop', 'tubBubble']) {
    const at = tubCode.indexOf(`'@keyframes ${kf}'`)
    assert.ok(at > 0, kf)
    assert.match(tubCode.slice(at, at + 220), /'0%': \{ transform: [^}]*opacity: 0 \}/, `${kf} must start invisible`)
  }
})
