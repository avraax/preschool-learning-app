// Natur PRD-01 §7 guard 8 + the 8-step protocol's step 4: exact strings, and every line enumerated and
// prebaked (a line that reached live Azure is silent for a GUEST, not slow).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ANIMALS, ANIMAL_IDS, HABITATS, HABITAT_ORDER, animalById } from './habitats.ts'
import { HVOR_BOR_DYRET_INTRO, allNaturLines, habitatNameLine, animalHomeLine, animalNameLine, animalQuestionLine, animalWhyLine } from './naturPhrases.ts'

const a = (id: string) => animalById(id)!

test('exact name and why lines — one forest, one farm, one multi-home', () => {
  assert.equal(animalNameLine(a('egern')), 'Et egern')
  assert.equal(animalNameLine(a('raev')), 'En ræv')
  assert.equal(animalNameLine(a('salamander')), 'En vandsalamander')
  assert.equal(animalQuestionLine(a('gris')), 'Hvor bor grisen?')
  assert.equal(animalQuestionLine(a('egern')), 'Hvor bor egernet?')
  assert.equal(animalQuestionLine(a('salamander')), 'Hvor bor vandsalamanderen?')
  assert.equal(animalHomeLine(a('gris'), 'bondegaard'), 'Grisen bor på bondegården.')
  assert.equal(habitatNameLine('bondegaard'), 'Bondegården')
  assert.equal(habitatNameLine('soe'), 'Søen')
  assert.equal(animalHomeLine(a('sael'), 'strand'), 'Sælen bor på stranden.')
  assert.equal(animalWhyLine(a('raev')), 'Ræven bor i skoven. Den graver sin hule mellem træerne.')
  assert.equal(animalWhyLine(a('ko')), 'Koen bor på bondegården. Landmanden malker den og passer den.')
  assert.equal(
    animalWhyLine(a('sael')),
    'Sælen bor i havet og på stranden. Den svømmer i havet og hviler på stranden.',
  )
})

test('every why line names EVERY true home, and no question names a habitat', () => {
  for (const x of ANIMALS) {
    const why = animalWhyLine(x)
    for (const h of x.homes) assert.ok(why.includes(HABITATS[h].prep), `${x.id}: why line omits ${h}`)
    const name = animalQuestionLine(x).toLowerCase()
    for (const h of HABITAT_ORDER) assert.ok(!name.includes(HABITATS[h].name), `${x.id}: the name restates a home`)
  }
})

test('every animal has a gender, a definite form, a reason and a known home', () => {
  assert.equal(ANIMALS.length, 35)
  assert.equal(new Set(ANIMAL_IDS).size, ANIMAL_IDS.length, 'duplicate animal id')
  for (const x of ANIMALS) {
    assert.ok(x.article === 'en' || x.article === 'et', x.id)
    assert.match(x.definite, /^[A-ZÆØÅ]/, `${x.id}: definite must open the sentence`)
    assert.ok(x.reason.endsWith('.'), `${x.id}: reason must be a sentence`)
    assert.ok(x.homes.length >= 1 && x.homes.every((h) => HABITAT_ORDER.includes(h)), x.id)
    assert.match(x.id, /^[a-z]+$/, `${x.id}: ids are ASCII (file names, cue ids)`)
  }
  assert.ok(!ANIMAL_IDS.includes('and'), 'the duck is banned (D9): it lives on lake AND farm')
})

test('every Natur line is enumerated for prebake and present in the prebaked manifest', async () => {
  const { collectNarrationClips, WELCOME_TITLES } = await import('../../../shared-narration-clips.js')
  const clips = collectNarrationClips() as Array<{ text: string; key: string; group: string }>
  const manifest = readFileSync(new URL('../prebakedTts.ts', import.meta.url), 'utf8')
  const lines = allNaturLines()
  const homes = ANIMALS.reduce((n, x) => n + x.homes.length, 0)
  assert.equal(lines.length, 6 + ANIMALS.length * 2 + homes)
  for (const line of lines) {
    const clip = clips.find((c) => c.text === line)
    assert.ok(clip, `"${line}" is not enumerated`)
    assert.ok(manifest.includes(clip.key), `"${line}" is not prebaked — run npm run tts:prebake`)
  }
  assert.ok((WELCOME_TITLES as string[]).includes(HVOR_BOR_DYRET_INTRO), 'the intro is not enumerated')
})

// Owner, 2026-12-19: the arrival and Hør igen say the SAME line — pinned on both sides, since the
// welcome map is an inline literal in the audio controller.
test('the arrival greeting and Hør igen are word for word the same intro', async () => {
  const { readFileSync: read } = await import('node:fs')
  assert.equal(HVOR_BOR_DYRET_INTRO, 'Hvor bor dyret? Træk dyret hen til det sted, hvor det bor.')
  const ctl = read(new URL('../../utils/SimplifiedAudioController.ts', import.meta.url), 'utf8')
  assert.ok(ctl.includes(`naturdyr: '${HVOR_BOR_DYRET_INTRO}'`), 'GAME_WELCOME_MESSAGES.naturdyr drifted from the intro')
})
