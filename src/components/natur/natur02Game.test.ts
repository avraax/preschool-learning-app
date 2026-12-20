// Natur PRD-02 — the games' wiring, read as source (comments stripped, so a "why" comment naming the
// forbidden thing can never satisfy or break a guard). The engine is proven in sort/*.test.ts; these
// prove each game USES it the way the rules say. One spec per game, the same checks for each.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { FRACTIONS, FRACTION_ORDER } from '../../config/natur/affald.ts'

const codeOf = (rel: string): string =>
  readFileSync(new URL(rel, import.meta.url), 'utf8')
    .replace(/\r\n/g, '\n')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')

interface Spec {
  file: string
  gameId: string
  tasks: string
  hint: string
  intro: string
  question: string
  zoneName: string
  cue: RegExp
}

const GAMES: Spec[] = [
  {
    file: './affald/SorterAffaldetGame.tsx',
    gameId: 'natur.affald',
    tasks: 'SORTER_AFFALDET_TASKS',
    hint: 'naturAffaldHintLine',
    intro: 'SORTER_AFFALDET_INTRO',
    question: 'wasteQuestionLine',
    zoneName: 'fractionNameLine',
    cue: /sfx\.play\(`natur-\$\{affaldCueOf\(item\.homes\[0\]\)\}`\)/,
  },
  {
    file: './aarstid/AarstidstraeetGame.tsx',
    gameId: 'natur.aarstid',
    tasks: 'AARSTIDSTRAEET_TASKS',
    hint: 'naturAarstidHintLine',
    intro: 'AARSTIDSTRAEET_INTRO',
    question: 'seasonQuestionLine',
    zoneName: 'seasonNameLine',
    cue: /sfx\.play\(`natur-\$\{aarstidCueOf\(zone\.id as Season\)\}`\)/,
  },
  {
    file: './livet/FraAegTilFroeGame.tsx',
    gameId: 'natur.livet',
    tasks: 'FRA_AEG_TIL_FROE_TASKS',
    hint: 'naturLivetHintLine',
    intro: 'FRA_AEG_TIL_FROE_INTRO',
    question: 'stageQuestionLine',
    zoneName: '',
    cue: /sfx\.play\('natur-livet-chime'\)/,
  },
]

for (const g of GAMES) {
  const exists = existsSync(new URL(g.file, import.meta.url))
  test(`${g.gameId}: the game exists`, { skip: !exists && 'not built yet' }, () => assert.ok(exists))
  if (!exists) continue
  const code = codeOf(g.file)

  test(`${g.gameId}: never resolves a move itself — the board's one resolve does`, () => {
    assert.ok(!/\bresolve\(/.test(code))
    assert.match(code, /<SortBoard</)
  })

  test(`${g.gameId}: the why line is spoken ONLY inside the 2nd-miss hint branch, and lights the right zone`, () => {
    const at = code.indexOf('if (result.hintNow) {')
    assert.ok(at > 0, 'could not find the hint branch')
    const branch = code.slice(at, code.indexOf('\n      }', at))
    assert.match(branch, new RegExp(`void audio\\.speak\\(${g.hint}\\(`))
    assert.match(branch, /setLitZones\(/)
    assert.equal((code.match(new RegExp(`${g.hint}\\(`, 'g')) ?? []).length, 1, 'the why line has exactly one speaker')
  })

  test(`${g.gameId}: a correct move plays its own sound, never awaits, and advances on the tracked dwell`, () => {
    assert.match(code, g.cue)
    assert.ok(!/celebrateTier\('micro'\)/.test(code), 'the micro tier is a second sound')
    const handler = code.slice(code.indexOf('const onResolved'), code.indexOf('\n  }\n', code.indexOf('const onResolved')))
    assert.ok(handler.length > 200, 'could not find onResolved')
    assert.ok(!/await\s/.test(handler), 'onResolved must never await')
    assert.match(code, /DWELL_CORRECT\(\)/)
    assert.match(code, /speechHoldMs\(audio\)/)
  })

  test(`${g.gameId}: one decision = one task through the seam, one constant at every level`, () => {
    assert.match(code, new RegExp(`useTaskRun\\(\\{ tasksInRound: ${g.tasks}, gameId: '${g.gameId.replace('.', '\\.')}' \\}\\)`))
    assert.equal((code.match(/run\.thenContinue\(/g) ?? []).length, 1)
    assert.ok(!/useOccludeWorld\(\)/.test(code), 'the board shows the themed world')
  })

  // The ring probe, 2026-12-20: audio unlocks on the first gesture, so a late welcome after a correct
  // first drop held the advance for the whole intro and swallowed the next drops.
  test(`${g.gameId}: once the child has acted, the late welcome is skipped`, () => {
    assert.match(code, /welcomeDone\.current = true\n\s*if \(interacted\.current\) return/)
    const handler = code.slice(code.indexOf('const onResolved'), code.indexOf('if (isAdvancing.current) return', code.indexOf('const onResolved')))
    assert.match(handler, /interacted\.current = true/, 'a drop must count as an action BEFORE the advance lock returns')
  })

  test(`${g.gameId}: Hør igen says the intro; a tray tap asks the question; the hint fade is the shared hook's`, () => {
    const btn = code.slice(code.indexOf('<NaturRepeatButton'), code.indexOf('/>', code.indexOf('<NaturRepeatButton')))
    assert.match(btn, new RegExp(`void audio\\.speak\\(${g.intro}\\)`))
    assert.match(code, new RegExp(`void audio\\.speak\\(${g.question}\\(`))
    if (g.zoneName) assert.match(code, new RegExp(`onZoneTap=\\{[\\s\\S]*?void audio\\.speak\\(${g.zoneName}\\(`))
    assert.match(code, /useNeverFailHint</)
    assert.ok(!/HINT_GLOW_MS|HINT_FADE_MS/.test(code))
  })
}

test('natur.affald: every fraction motif has a drawing, and the pictogram sits on the measured label', () => {
  const pict = codeOf('./affald/AffaldPictogram.tsx')
  for (const f of FRACTION_ORDER) assert.match(pict, new RegExp(`\\n  ${FRACTIONS[f].motif}: \\(`), `${f}: no drawing for ${FRACTIONS[f].motif}`)
  const game = codeOf('./affald/SorterAffaldetGame.tsx')
  // Printed ON the plate in perspective (owner, 2026-12-20), not laid flat on top of the bin.
  assert.match(game, /transform: plateTransform\(BIN_PLATES\[fraction\], side\)/)
  assert.match(game, /<AffaldPictogram fraction=\{fraction\} \/>/)
  assert.match(game, /<BinPlate fraction=\{f\} \/>/)
})

// Owner, 2026-12-20: "pronounce what's clicked on, always, in all games". A drop or tap on a place is
// SAID — on a hit and on a first miss — so no press is ever only a sound effect. The 2nd miss keeps
// the why line instead (one audio at a time; it names the right place anyway).
test('all four Natur games say the pressed place on a hit AND on a miss; an empty Livet slot says its number', () => {
  const said: Array<[string, RegExp, RegExp]> = [
    ['./affald/SorterAffaldetGame.tsx', /void audio\.speak\(fractionNameLine\(zone\.id as Fraction\)\)/, /void audio\.speak\(fractionNameLine\(zone\.id as Fraction\)\)/],
    ['./aarstid/AarstidstraeetGame.tsx', /void audio\.speak\(seasonNameLine\(zone\.id as Season\)\)/, /void audio\.speak\(seasonNameLine\(zone\.id as Season\)\)/],
    ['./dyr/HvorBorDyretGame.tsx', /void audio\.speak\(habitatNameLine\(zone\.id as Habitat\)\)/, /void audio\.speak\(habitatNameLine\(zone\.id as Habitat\)\)/],
    ['./livet/FraAegTilFroeGame.tsx', /void audio\.speakNumber\(slotIndexOf\(zone\.id\) \+ 1\)/, /void audio\.speak\(stageNameLine\(item\)\)/],
  ]
  for (const [file, onMiss, onHit] of said) {
    const src = codeOf(file)
    const handler = src.slice(src.indexOf('const onResolved'), src.indexOf("later(() => advance(false), DWELL_CORRECT())"))
    assert.ok(handler.length > 300, `${file}: could not find onResolved`)
    const wrong = handler.slice(0, handler.indexOf('isAdvancing.current = true'))
    const miss = wrong.slice(wrong.indexOf('} else {'))
    assert.ok(wrong.includes('} else {'), `${file}: a first miss (no hint) says nothing`)
    assert.match(miss, onMiss, `${file}: a first miss must name the place that was pressed`)
    const hit = handler.slice(handler.indexOf('isAdvancing.current = true'))
    assert.match(hit, onHit, `${file}: a hit must name what was pressed`)
    assert.ok(!/await\s/.test(handler), `${file}: onResolved must never await`)
  }
  assert.match(codeOf('./livet/FraAegTilFroeGame.tsx'), /onZoneTap=\{\(z\) => \{[\s\S]{0,120}void audio\.speakNumber\(slotIndexOf\(z\.id\) \+ 1\)/)
})
