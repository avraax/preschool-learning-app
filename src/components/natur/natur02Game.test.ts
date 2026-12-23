// The Natur sort games' wiring, read as source (comments stripped, so a "why" comment naming the
// forbidden thing can never satisfy or break a guard). The engine is proven in sort/*.test.ts.
//
// ONE RED LINE (owner, 2026-12-20): all four games run the SAME loop (`sort/useSortGame.ts`) on the SAME
// screen (`sort/NaturSortScreen.tsx`) with the SAME feedback (`sort/zoneFeedback.ts`, `sort/ZoneHint.tsx`).
// So the rules are pinned ONCE on the shared files, and each game is pinned to (a) use them, (b) keep no
// loop of its own — the copies are what drifted (the bins' hint was invisible while the cards' was not) —
// and (c) pass its own lines, sounds and constants.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { FRACTIONS, FRACTION_ORDER } from '../../config/natur/affald.ts'

const codeOf = (rel: string): string =>
  readFileSync(new URL(rel, import.meta.url), 'utf8')
    .replace(/\r\n/g, '\n')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')

const loop = codeOf('./sort/useSortGame.ts')
const screen = codeOf('./sort/NaturSortScreen.tsx')
const handler = loop.slice(loop.indexOf('const onResolved'), loop.indexOf('const boardProps'))
const missBranch = handler.slice(0, handler.indexOf('isAdvancing.current = true'))
const hitBranch = handler.slice(handler.indexOf('isAdvancing.current = true'))

interface Spec {
  file: string
  gameId: string
  tasks: string
  welcome: string
  intro: string
  question: string
  hint: RegExp
  place: RegExp
  hit: RegExp
}

const GAMES: Spec[] = [
  {
    file: './dyr/HvorBorDyretGame.tsx',
    gameId: 'natur.dyr',
    tasks: 'HVOR_BOR_DYRET_TASKS',
    welcome: 'naturdyr',
    intro: 'HVOR_BOR_DYRET_INTRO',
    question: 'animalQuestionLine',
    hint: /hint: naturDyrHintLine,/,
    place: /place: \(h\) => habitatNameLine\(h as Habitat\),/,
    hit: /hit: \(a, h\) => \(\{ cue: `natur-\$\{soundCueOf\(a\)\}`, say: habitatNameLine\(h as Habitat\) \}\),/,
  },
  {
    file: './affald/SorterAffaldetGame.tsx',
    gameId: 'natur.affald',
    tasks: 'SORTER_AFFALDET_TASKS',
    welcome: 'naturaffald',
    intro: 'SORTER_AFFALDET_INTRO',
    question: 'wasteQuestionLine',
    hint: /hint: naturAffaldHintLine,/,
    place: /place: \(f\) => fractionNameLine\(f as Fraction\),/,
    hit: /hit: \(i, f\) => \(\{ cue: `natur-\$\{affaldCueOf\(i\.homes\[0\]\)\}`, say: fractionNameLine\(f as Fraction\) \}\),/,
  },
  {
    file: './aarstid/AarstidstraeetGame.tsx',
    gameId: 'natur.aarstid',
    tasks: 'AARSTIDSTRAEET_TASKS',
    welcome: 'naturaarstid',
    intro: 'AARSTIDSTRAEET_INTRO',
    question: 'seasonQuestionLine',
    hint: /hint: naturAarstidHintLine,/,
    place: /place: \(s\) => seasonNameLine\(s as Season\),/,
    hit: /hit: \(_i, s\) => \(\{ cue: `natur-\$\{aarstidCueOf\(s as Season\)\}`, say: seasonNameLine\(s as Season\) \}\),/,
  },
  {
    file: './livet/FraAegTilFroeGame.tsx',
    gameId: 'natur.livet',
    tasks: 'FRA_AEG_TIL_FROE_TASKS',
    welcome: 'naturlivet',
    intro: 'FRA_AEG_TIL_FROE_INTRO',
    question: 'stageQuestionLine',
    hint: /hint: \(s\) => naturLivetHintLine\(board\.cycle, board\.list, s\.index, tuning\.shape\),/,
    place: /place: \(z\) => \(\{ number: slotIndexOf\(z\) \+ 1 \}\),/,
    hit: /hit: \(s\) => \(\{ cue: 'correct', say: stageNameLine\(s\) \}\),/,
  },
]

// ── The shared loop: every rule, pinned once ──────────────────────────────────────────────────────────

test('the loop never resolves a move itself, and never awaits in its handler', () => {
  assert.ok(handler.length > 600, 'could not find onResolved in useSortGame')
  assert.ok(!/\bresolve\(/.test(loop), 'the board\'s one resolve decides; the loop only reacts')
  assert.ok(!/await\s/.test(handler), 'onResolved must never await (narration or anything else)')
})

test('a miss: spring-back, shake, the place said — and the 2nd miss says WHY and lights the right zone(s) instead', () => {
  assert.match(missBranch, /sfx\.play\('spring-back'\)/)
  assert.match(missBranch, /setShakeZone\(zone\.id\)/)
  const hint = missBranch.slice(missBranch.indexOf('if (result.hintNow) {'), missBranch.indexOf('} else {'))
  // PRD-03: a game may name the zones itself (a seesaw pair's light object has no home); otherwise the ACCEPTING ones.
  assert.match(hint, /setLitZones\(spec\.hintZones\?\.\(item\) \?\? acceptingZones\(board, result\.state, item\.id\)/, 'the hint must light the ACCEPTING zones (the computed ring slot)')
  assert.match(hint, /say\(spec\.hint\(item\)\)/)
  assert.match(missBranch.slice(missBranch.indexOf('} else {')), /say\(spec\.place\(zone\.id\)\)/, 'a first miss must name the place pressed')
  assert.equal((loop.match(/spec\.hint\(/g) ?? []).length, 1, 'the why line has exactly one speaker')
})

test('a hit: one verdict cue, the line said, the come-alive dwell, the speech hold, ONE task through the seam', () => {
  assert.match(hitBranch, /sfx\.play\(h\.cue\)\n\s*say\(h\.say\)/)
  assert.match(hitBranch, /later\(\(\) => advance\(false\), DWELL_CORRECT\(\)\)/)
  assert.match(hitBranch, /speechHoldMs\(audio\)/)
  assert.match(loop, /useTaskRun\(\{ tasksInRound: spec\.tasks, gameId: spec\.gameId \}\)/)
  assert.equal((loop.match(/run\.completeTask\(/g) ?? []).length, 1)
  assert.equal((loop.match(/run\.thenContinue\(/g) ?? []).length, 1)
  assert.ok(!/celebrateTier\('micro'\)/.test(loop), 'the micro tier is a second sound beside the verdict')
})

test('what is pressed is always SAID: a tray tap asks, a bare zone tap names the place, Hør igen says the intro', () => {
  assert.match(loop, /onItemTap: \(item: T\) => \{[\s\S]*?say\(spec\.question\(item\)\)/)
  assert.match(loop, /onZoneTap: \(z: SortZone\) => \{ touch\(\); say\(spec\.place\(z\.id\)\) \}/)
  assert.match(screen, /<NaturRepeatButton onClick=\{\(\) => game\.sayIntro\(intro\)\}/)
  // A number (a Livet slot) is spoken through speakNumber, a sentence through speak — both prebaked.
  // (A game's own rate — Synker eller flyder?'s slower voice — reaches every line, the welcome too.)
  assert.match(loop, /if \(typeof line === 'string'\) void \(spec\.rate \? audio\.speak\(line, 'primary', true, spec\.rate\) : audio\.speak\(line\)\)[\s\S]*?else void audio\.speakNumber\(line\.number\)/)
  assert.match(loop, /audio\.playGameWelcome\(spec\.welcome, 'primary', spec\.rate\)/)
})

// The ring probe, 2026-12-20: audio unlocks on the first gesture, so a late welcome after a correct
// first drop held the advance for the whole intro and swallowed the next drops.
test('once the child has acted, the late welcome is skipped; the hint fade is the shared hook\'s', () => {
  assert.match(loop, /welcomeDone\.current = true\n\s*if \(interacted\.current\) return/)
  assert.match(handler, /if \(isAdvancing\.current\) return\n\s*touch\(\)/)
  assert.match(loop, /useNeverFailHint<string\[\]>\(\)/)
  assert.ok(!/HINT_GLOW_MS|HINT_FADE_MS/.test(loop))
})

test('the screen: one board, the themed world under a wash, a placed item\'s tap is consumed, one tray item frame', () => {
  assert.equal((screen.match(/<SortBoard</g) ?? []).length, 1)
  assert.ok(!/useOccludeWorld\(\)/.test(screen), 'the board shows the themed world')
  assert.match(screen, /onPointerDown=\{\(e\) => e\.stopPropagation\(\)\}\n\s*onClick=\{\(e\) => \{\n\s*e\.stopPropagation\(\)/, 'a tap on a placed item would reach the zone and place')
  // PRD-03: only in the tray — an object riding in the water / on a seat keeps no spotlight (film review).
  assert.match(screen, /'&::before': selected && !riding \? PICKED_HALO : undefined/)
  assert.match(screen, /<TapBounce pulse=\{pulseOf\(`zone:\$\{zone\.id\}`\)\} kind="press"/)
  assert.match(screen, /<TapBounce pulse=\{pulseOf\(`item:\$\{item\.id\}`\)\} kind="boing"/)
})

// ── Each game: uses the shared line, keeps none of its own, passes its own content ────────────────────

for (const g of GAMES) {
  const code = codeOf(g.file)

  test(`${g.gameId}: runs the shared loop on the shared screen`, () => {
    assert.match(code, /useSortGame</)
    assert.match(code, /<NaturSortScreen</)
    assert.match(code, new RegExp(`gameId: '${g.gameId.replace('.', '\\.')}',\\n\\s*tasks: ${g.tasks},\\n\\s*welcome: '${g.welcome}',`))
    assert.match(code, new RegExp(`intro=\\{${g.intro}\\}`))
    assert.match(code, new RegExp(`question: ${g.question},`))
    assert.match(code, g.hint)
    assert.match(code, g.place)
    assert.match(code, g.hit)
  })

  test(`${g.gameId}: keeps NO loop of its own (the copies are what drifted)`, () => {
    for (const [what, re] of [
      ['a resolve', /\bresolve\(/],
      ['an onResolved', /const onResolved/],
      ['its own task run', /useTaskRun\(/],
      ['a continuation', /thenContinue\(|celebrateIfOwed\(/],
      ['a welcome', /playGameWelcome\(/],
      ['its own hint state', /useNeverFailHint/],
      ['its own board/shell/tray', /<SortBoard|<GameShell|<NaturRepeatButton/],
      ['a raw timer', /setTimeout\(/],
      ['its own miss cue', /spring-back/],
      ['its own glow/shake keyframes', /@keyframes (naturGlow|naturShake|binGlow|binShake|slotGlow|slotShake)/],
      ['its own field measuring', /zonesRef\.current|useRef<HTMLDivElement \| null>\(null\)\n\s*const \[field/],
    ] as const) assert.ok(!re.test(code), `${g.file} has ${what} — it belongs in the shared sort/ files`)
  })
}

test('natur.affald: every fraction motif has a drawing, the pictogram is PRINTED on the plate, every bin is named', () => {
  const pict = codeOf('./affald/AffaldPictogram.tsx')
  for (const f of FRACTION_ORDER) assert.match(pict, new RegExp(`\\n  ${FRACTIONS[f].motif}: \\(`), `${f}: no drawing for ${FRACTIONS[f].motif}`)
  const game = codeOf('./affald/SorterAffaldetGame.tsx')
  // Printed ON the plate in perspective (owner, 2026-12-20), not laid flat on top of the bin.
  assert.match(game, /transform: plateTransform\(BIN_PLATES\[fraction\], side\)/)
  assert.match(game, /<AffaldPictogram fraction=\{fraction\} \/>/)
  assert.match(game, /<BinPlate fraction=\{f\} \/>/)
  // The hint is the shared one, in the bin's silhouette — the old gradient sat BEHIND the bin, invisible.
  assert.match(game, /<ZoneHintSilhouette glowing=\{glowing\} over=\{over\} reduce=\{reduce\} src=\{binArt\} \/>/)
  // The bin's NAME printed on its front under the pictogram, INSIDE the plate's mapped box (same plane).
  const plate = game.slice(game.indexOf('data-plate={fraction}'), game.indexOf('const SorterAffaldetGame'))
  assert.match(plate, /data-bin-name=\{fraction\}[\s\S]*?nameLines\(name\)/, 'the name must ride the plate\'s perspective map')
})

test('the hint looks the same everywhere: framed zones take <ZoneHint>, a bin its silhouette — no game draws its own', () => {
  assert.match(codeOf('./dyr/HabitatCard.tsx'), /<ZoneHint glowing=\{glowing\} reduce=\{reduce\} radius="22px" \/>/)
  assert.match(codeOf('./livet/FraAegTilFroeGame.tsx'), /<ZoneHint glowing=\{opts\.glowing\} reduce=\{reduce\} radius="50%" \/>/)
  for (const f of ['./dyr/HabitatCard.tsx', './livet/FraAegTilFroeGame.tsx', './affald/SorterAffaldetGame.tsx', './aarstid/AarstidstraeetGame.tsx']) {
    assert.ok(!/rgba\(255, ?200, ?40/.test(codeOf(f)), `${f} paints its own hint gold — use zoneFeedback`)
  }
})
