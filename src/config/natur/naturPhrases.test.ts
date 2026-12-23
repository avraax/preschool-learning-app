// Natur PRD-01 §7 guard 8 + the 8-step protocol's step 4: exact strings, and every line enumerated and
// prebaked (a line that reached live Azure is silent for a GUEST, not slow).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ANIMALS, ANIMAL_IDS, HABITATS, HABITAT_ORDER, animalById } from './habitats.ts'
import { HVOR_BOR_DYRET_INTRO, allNatur02Lines, allNaturLines, habitatNameLine, animalHomeLine, animalNameLine, animalQuestionLine, animalWhyLine } from './naturPhrases.ts'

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
  const { allNatur03Lines } = await import('./naturPhrases.ts')
  // 1 = the first game's own intro (the later games' intros sit in their PRD lists), 6 = the habitat names.
  assert.equal(lines.length, 1 + 6 + ANIMALS.length * 2 + homes + allNatur02Lines().length + allNatur03Lines().length)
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

// Natur PRD-02 §7 guard 6 — exact strings for one item per game, and the three intros registered in
// BOTH hand-copied lists (WELCOME_TITLES for the prebake, GAME_WELCOME_MESSAGES for the player).
test('PRD-02: exact lines — one waste item, one season item, one life stage per shape', async () => {
  const p = await import('./naturPhrases.ts')
  const { wasteItemById } = await import('./affald.ts')
  const { seasonItemById } = await import('./seasons.ts')
  const { cycleById, stagesFor } = await import('./lifeCycles.ts')
  const banan = wasteItemById('bananskraell')!
  assert.equal(p.wasteNameLine(banan), 'En bananskræl')
  assert.equal(p.wasteQuestionLine(banan), 'Hvor skal bananskrællen hen?')
  assert.equal(p.affaldWhyLine(banan), 'Bananskrællen skal i madaffald. Det bliver til biogas og ny jord.')
  assert.equal(p.affaldWhyLine(wasteItemById('spraydaase')!), 'Spraydåsen skal i farligt affald. Det er farligt for naturen, så det skal afleveres for sig selv.')
  assert.equal(p.fractionNameLine('farligt'), 'Farligt affald')
  const sne = seasonItemById('snemand')!
  assert.equal(p.seasonQuestionLine(sne), 'Hvornår hører snemanden til?')
  assert.equal(p.seasonWhyLine(sne), 'Snemanden hører til om vinteren. Der skal sne til, og sne falder, når det er koldt.')
  assert.equal(p.seasonWhyLine(seasonItemById('kastanjer')!), 'Kastanjerne hører til om efteråret. De falder ned fra træet, når de er modne.')
  assert.equal(p.seasonWhyLine(seasonItemById('sommerfugl')!), 'Sommerfuglen hører til om foråret og om sommeren. Den flyver mellem blomsterne, når det er lunt.')
  assert.equal(p.seasonHomeLine(seasonItemById('sommerfugl')!, 'sommer'), 'Sommerfuglen hører til om sommeren.')
  assert.equal(p.seasonNameLine('foraar'), 'Foråret')
  const froe = cycleById('froe')
  const letList = stagesFor(froe, true)
  assert.equal(p.stageWhyLine(froe, letList, 0, 'line'), 'Først er der frøæg.')
  assert.equal(p.stageWhyLine(froe, letList, 1, 'line'), 'Haletudsen kommer efter frøæggene og før frøen.')
  assert.equal(p.stageWhyLine(froe, letList, 2, 'line'), 'Frøen kommer efter haletudsen.')
  assert.equal(p.stageWhyLine(froe, froe.stages, 1, 'line'), 'Haletudsen kommer efter frøæggene og før haletudsen med ben.')
  assert.equal(p.stageWhyLine(froe, froe.stages, 3, 'ring'), 'Frøen lægger nye æg, og så begynder det forfra.')
  assert.equal(p.stageQuestionLine(froe.stages[1]), 'Hvornår kommer haletudsen?')
})

test('PRD-02: no question line names its own answer (bin, season or neighbour)', async () => {
  const p = await import('./naturPhrases.ts')
  const { WASTE_ITEMS, FRACTIONS, FRACTION_ORDER } = await import('./affald.ts')
  const { SEASON_ITEMS, SEASONS, SEASON_ORDER } = await import('./seasons.ts')
  // Whole words only: a Danish compound that carries its material ("plastposen", "glasflasken") is the
  // item's real name and the vocabulary itself; saying the BIN ("… i plast") is what's forbidden.
  const word = (w: string) => new RegExp(`(?<!\\p{L})${w}(?!\\p{L})`, 'iu')
  for (const i of WASTE_ITEMS) {
    const q = p.wasteQuestionLine(i)
    for (const f of FRACTION_ORDER) assert.doesNotMatch(q, word(FRACTIONS[f].name), `${i.id}: question names ${f}`)
  }
  for (const i of SEASON_ITEMS) {
    const q = p.seasonQuestionLine(i).toLowerCase()
    for (const s of SEASON_ORDER) assert.ok(!q.includes(SEASONS[s].name) && !q.includes(`om ${s}`), `${i.id}: question names ${s}`)
  }
})

// Built INDEPENDENTLY of `allNatur02Lines` — from the level tables and the per-line builders the games
// call — so dropping a loop from the enumerator can't pass by shrinking both sides at once (re-broken).
test('PRD-02: every line a game can speak at every level is enumerated and prebaked', async () => {
  const p = await import('./naturPhrases.ts')
  const { WASTE_ITEMS, FRACTION_ORDER } = await import('./affald.ts')
  const { SEASON_ITEMS, SEASON_ORDER } = await import('./seasons.ts')
  const { cycleById, stagesFor } = await import('./lifeCycles.ts')
  const { NATUR_LIVET, LEVELS } = await import('../difficulty.ts')
  const { collectNarrationClips } = await import('../../../shared-narration-clips.js')
  const clips = collectNarrationClips() as Array<{ text: string; key: string }>
  const manifest = readFileSync(new URL('../prebakedTts.ts', import.meta.url), 'utf8')
  const spoken: string[] = [
    ...FRACTION_ORDER.map(p.fractionNameLine),
    ...WASTE_ITEMS.flatMap((i) => [p.wasteQuestionLine(i), p.wasteHomeLine(i), p.affaldWhyLine(i)]),
    ...SEASON_ORDER.map(p.seasonNameLine),
    ...SEASON_ITEMS.flatMap((i) => [p.seasonQuestionLine(i), p.seasonWhyLine(i), ...i.homes.map((h) => p.seasonHomeLine(i, h))]),
  ]
  for (const level of LEVELS) {
    const t = NATUR_LIVET[level]
    for (const id of t.cycles) {
      const c = cycleById(id)
      const list = stagesFor(c, t.short)
      list.forEach((st, i) => spoken.push(p.stageQuestionLine(st), p.stageWhyLine(c, list, i, t.shape)))
    }
  }
  const missing = spoken.filter((line) => {
    const clip = clips.find((c) => c.text === line)
    return !clip || !manifest.includes(clip.key)
  })
  assert.deepEqual(missing, [], 'spoken but not enumerated/prebaked — add it to allNatur02Lines and run npm run tts:prebake')
})

test('PRD-02: the three intros are enumerated AND are the player\'s welcome, word for word', async () => {
  const p = await import('./naturPhrases.ts')
  const { WELCOME_TITLES } = await import('../../../shared-narration-clips.js')
  const { readFileSync: read } = await import('node:fs')
  const ctl = read(new URL('../../utils/SimplifiedAudioController.ts', import.meta.url), 'utf8')
  for (const [key, intro] of [
    ['naturaffald', p.SORTER_AFFALDET_INTRO],
    ['naturaarstid', p.AARSTIDSTRAEET_INTRO],
    ['naturlivet', p.FRA_AEG_TIL_FROE_INTRO],
  ] as const) {
    assert.ok((WELCOME_TITLES as string[]).includes(intro), `${key}: intro not in WELCOME_TITLES`)
    assert.ok(ctl.includes(`${key}: '${intro}'`), `GAME_WELCOME_MESSAGES.${key} drifted from the intro`)
  }
  // Spoken with the accent: unaccented "Sorter" reads "sorder" (owner, 2026-12-20). The visible title keeps it.
  assert.equal(p.SORTER_AFFALDET_INTRO, 'Sortér affaldet. Træk affaldet hen i den rigtige skraldespand.')
  assert.equal(p.SORTER_AFFALDET_TITLE, 'Sorter affaldet')
})

// Natur PRD-03 §7 guard 4 — exact strings for both experiments, incl. the "selvom" branches.
test('PRD-03: exact lines — flyder (plain, size trick, et-word) and vægt (pair, trick pair, trio)', async () => {
  const p = await import('./naturPhrases.ts')
  const { flyderItemById } = await import('./flyder.ts')
  const { vaegtItemById } = await import('./vaegt.ts')
  const f = (id: string) => flyderItemById(id)!
  const v = (id: string) => vaegtItemById(id)!
  assert.equal(p.flyderNameLine(f('kork')), 'En kork')
  assert.equal(p.flyderQuestionLine(f('kork')), 'Flyder korken, eller synker den?')
  assert.equal(p.flyderQuestionLine(f('aeg')), 'Flyder ægget, eller synker det?')
  assert.equal(p.flyderQuestionLine(f('soem')), 'Flyder sømmet, eller synker det?')
  assert.equal(p.flyderHomeLine(f('noegle')), 'Nøglen synker.')
  // Re-calibrated for 5–7 (owner 2026-12-23, research in PRD-03 §10): material or air, one short sentence.
  assert.equal(p.flyderWhyLine(f('kork')), 'Korken flyder. Der er små luftbobler inde i kork.')
  assert.equal(p.flyderWhyLine(f('noegle')), 'Nøglen synker. Den er af metal, og metal synker.')
  assert.equal(p.flyderWhyLine(f('soem')), 'Sømmet synker. Det er af metal, og metal synker.')
  assert.equal(p.flyderWhyLine(f('traestamme')), 'Træstammen flyder. Den er stor, men træ flyder.')
  assert.equal(p.flyderWhyLine(f('aeg')), 'Ægget synker. Æg synker.')
  assert.equal(p.flyderWhyLine(f('kartoffel')), 'Kartoflen synker. Der er ingen luft i kartoflen.')
  assert.equal(p.SYNKER_FLYDER_INTRO, 'Synker eller flyder? Tryk på det, du tror. Så ser vi, hvad der sker.')
  assert.equal(p.NATUR_RATE, 0.95)
  assert.equal(p.shelfNameLine('flyder'), 'Flyder')
  assert.equal(p.shelfNameLine('synker'), 'Synker')
  assert.equal(p.vaegtPairLine(v('bowlingkugle'), v('fjer')), 'Bowlingkuglen er tungere end fjeren.')
  assert.equal(p.vaegtPairLine(v('lillesten'), v('ballon')), 'Den lille sten er tungere end ballonen, men den er mindre.')
  assert.equal(p.vaegtPairLine(v('aeble'), v('ballon')), 'Æblet er tungere end ballonen, men det er mindre.')
  assert.equal(p.VAEGT_GUESS_LINE, 'Hvilken er tungest? Gæt!')
  assert.equal(p.LET_TUNG_INTRO, 'Let eller tung? Tryk på den, du tror er tungest.')
})

test('PRD-03: no question names its answer; no flyder line says "svamp"', async () => {
  const p = await import('./naturPhrases.ts')
  const { FLYDER_ITEMS } = await import('./flyder.ts')
  for (const i of FLYDER_ITEMS) {
    const q = p.flyderQuestionLine(i)
    assert.ok(q.includes('Flyder') && q.includes('synker'), `${i.id}: the question must offer BOTH answers`)
    assert.doesNotMatch(p.flyderWhyLine(i), /svamp/i)
  }
})

// Built INDEPENDENTLY of `allNatur03Lines`: from the level tables, the dealers and the builders the games
// call — so a level-table change that outruns the superset goes red here.
test('PRD-03: every line the experiments can speak at every level is enumerated and prebaked', async () => {
  const p = await import('./naturPhrases.ts')
  const { FLYDER_ITEMS, SHELVES, flyderPool } = await import('./flyder.ts')
  const { dealablePairs } = await import('./vaegt.ts')
  const { NATUR_FLYDER, NATUR_VAEGT, LEVELS } = await import('../difficulty.ts')
  const { collectNarrationClips, WELCOME_TITLES } = await import('../../../shared-narration-clips.js')
  const clips = collectNarrationClips() as Array<{ text: string; key: string }>
  const manifest = readFileSync(new URL('../prebakedTts.ts', import.meta.url), 'utf8')
  // The step prompts (UI/UX redesign) — built from the builders the games call, not the enumerator's list.
  const spoken: string[] = [...SHELVES.map(p.shelfNameLine), p.VAEGT_GUESS_LINE]
  for (const level of LEVELS) {
    for (const i of flyderPool(NATUR_FLYDER[level].pool)) spoken.push(p.flyderNameLine(i), p.flyderQuestionLine(i), p.flyderHomeLine(i), p.flyderWhyLine(i))
    const t = NATUR_VAEGT[level]
    for (const [light, heavy] of dealablePairs(t.minRatio, t.tricks, t.maxRatio)) spoken.push(p.vaegtPairLine(heavy, light))
  }
  assert.ok(FLYDER_ITEMS.every((i) => spoken.includes(p.flyderWhyLine(i))), 'every object is reachable at some level')
  const missing = [...new Set(spoken)].filter((line) => {
    const clip = clips.find((c) => c.text === line)
    return !clip || !manifest.includes(clip.key)
  })
  assert.deepEqual(missing, [], 'spoken but not enumerated/prebaked — add it to allNatur03Lines and run npm run tts:prebake')
  const ctl = readFileSync(new URL('../../utils/SimplifiedAudioController.ts', import.meta.url), 'utf8')
  for (const [key, intro] of Object.entries(p.NATUR03_WELCOMES)) {
    assert.ok((WELCOME_TITLES as string[]).includes(intro), `${key}: intro not in WELCOME_TITLES`)
    assert.ok(ctl.includes(`${key}: '${intro}'`), `GAME_WELCOME_MESSAGES.${key} drifted from the intro`)
  }
})

// Re-break found the et-word agreement untested (no et-word is "stor" today): pin it on a synthetic one.
// The calibration rules, over EVERY object (research 2026-12-23): no weight words (they feed "heavy sinks",
// which the tricks contradict), no density ("for sin størrelse", understood at 8–9), no "selvom" (one of the
// last connectives children learn), no "hul" (a child hears "hole"), one short cause sentence.
test('Synker eller flyder?: every why line is calibrated for 5–7-year-olds', async () => {
  const p = await import('./naturPhrases.ts')
  const { FLYDER_ITEMS } = await import('./flyder.ts')
  for (const i of FLYDER_ITEMS) {
    const line = p.flyderWhyLine(i)
    assert.doesNotMatch(line, /\b(let|lette|tung|tungt|tunge)\b/i, `${i.id}: a weight word — "${line}"`)
    assert.doesNotMatch(line, /størrelse|selvom|fordi|\bhul\b|lavet af/i, `${i.id}: "${line}"`)
    assert.ok(i.reason.split(/\s+/).length <= 7, `${i.id}: the cause is too long — "${i.reason}"`)
    assert.equal((i.reason.match(/\./g) ?? []).length, 1, `${i.id}: one cause sentence`)
  }
})

test('Let eller tung: no "selvom", and every line it says is prebaked at the experiments\' rate', async () => {
  const p = await import('./naturPhrases.ts')
  const { VAEGT_ITEMS, robustlyHeavier } = await import('./vaegt.ts')
  const { collectNarrationClips } = await import('../../../shared-narration-clips.js')
  const clips = collectNarrationClips() as Array<{ text: string; key: string; rate: number }>
  const manifest = readFileSync(new URL('../prebakedTts.ts', import.meta.url), 'utf8')
  const spoken = [p.LET_TUNG_INTRO, p.VAEGT_GUESS_LINE]
  for (const h of VAEGT_ITEMS) for (const l of VAEGT_ITEMS) if (robustlyHeavier(h, l)) spoken.push(p.vaegtPairLine(h, l))
  for (const line of spoken) assert.doesNotMatch(line, /selvom|fordi|størrelse/i, line)
  const missing = spoken.filter((line) => { const c = clips.find((x) => x.text === line && x.rate === p.NATUR_RATE); return !c || !manifest.includes(c.key) })
  assert.deepEqual(missing, [], 'not baked at NATUR_RATE — npm run tts:prebake')
})

// The loop speaks every sentence at NATUR_RATE; a line baked only at the default rate would go to live Azure.
test('every Natur line is prebaked at the section\'s own rate, and at no other', async () => {
  const p = await import('./naturPhrases.ts')
  const { collectNarrationClips } = await import('../../../shared-narration-clips.js')
  const clips = collectNarrationClips() as Array<{ text: string; key: string; rate: number; group: string }>
  const manifest = readFileSync(new URL('../prebakedTts.ts', import.meta.url), 'utf8')
  const intros = [p.HVOR_BOR_DYRET_INTRO, p.SORTER_AFFALDET_INTRO, p.AARSTIDSTRAEET_INTRO, p.FRA_AEG_TIL_FROE_INTRO, p.SYNKER_FLYDER_INTRO, p.LET_TUNG_INTRO]
  const missing = [...intros, ...p.allNaturLines()].filter((line) => { const c = clips.find((x) => x.text === line && x.rate === p.NATUR_RATE); return !c || !manifest.includes(c.key) })
  assert.deepEqual(missing, [], 'not baked at NATUR_RATE — npm run tts:prebake')
  assert.deepEqual(clips.filter((c) => c.group === 'natur' && c.rate !== p.NATUR_RATE).map((c) => c.text), [])
})

test('Synker eller flyder?: every line it says is prebaked at ITS rate', async () => {
  const p = await import('./naturPhrases.ts')
  const { FLYDER_ITEMS, SHELVES } = await import('./flyder.ts')
  const { collectNarrationClips } = await import('../../../shared-narration-clips.js')
  const clips = collectNarrationClips() as Array<{ text: string; key: string; rate: number }>
  const manifest = readFileSync(new URL('../prebakedTts.ts', import.meta.url), 'utf8')
  const spoken = [p.SYNKER_FLYDER_INTRO, ...SHELVES.map(p.shelfNameLine), ...FLYDER_ITEMS.flatMap((i) => [p.flyderQuestionLine(i), p.flyderWhyLine(i)])]
  const missing = spoken.filter((line) => { const c = clips.find((x) => x.text === line && x.rate === p.NATUR_RATE); return !c || !manifest.includes(c.key) })
  assert.deepEqual(missing, [], 'not baked at NATUR_RATE — npm run tts:prebake')
})
