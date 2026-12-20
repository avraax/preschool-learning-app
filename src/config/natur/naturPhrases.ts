// Every line Hvor bor dyret? speaks, built here so the game and the prebake enumerator call the SAME
// builder (`audio-system.md` 8-step protocol, steps 1 + 3). Pure, Node-importable.
//
//   • the QUESTION, when an animal becomes active and on every tap on a tray animal: "Hvor bor
//     grisen?" (owner, 2026-12-19 — it replaced the bare name "En gris"). It names the animal and never
//     the habitat (§2.4: no line may restate the answer);
//   • the HOME line, on a tap on an animal already sitting in its home: "Grisen bor på bondegården."
//     — the answer is on screen by then, so naming it is identification, not a giveaway;
//   • the WHY line, after the 2nd miss on the same animal (D6): "Sælen bor i havet og på stranden.
//     Den svømmer i havet og hviler på stranden." — it names EVERY true home.
import { ANIMALS, HABITATS, type Animal, type Habitat } from './habitats.ts'
import { FRACTIONS, FRACTION_ORDER, WASTE_ITEMS, type Fraction, type WasteItem } from './affald.ts'
import { SEASONS, SEASON_ITEMS, SEASON_ORDER, type Season, type SeasonItem } from './seasons.ts'
import { ALL_STAGES, LIFE_CYCLES, stagesFor, type CycleShape, type LifeCycle, type Stage } from './lifeCycles.ts'

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

/** "Et egern", "En ræv" — no longer spoken (see the question); kept for the adult-facing label. */
export const animalNameLine = (a: Animal): string => `${cap(a.article)} ${a.name}`

/** "Hvor bor grisen?" — the definite form, lower-cased, inside the question. */
export const animalQuestionLine = (a: Animal): string =>
  `Hvor bor ${a.definite.charAt(0).toLowerCase()}${a.definite.slice(1)}?`

/** "Grisen bor på bondegården." — the home it was PLACED in (a multi-home animal names that one). */
export const animalHomeLine = (a: Animal, h: Habitat): string => `${a.definite} bor ${HABITATS[h].prep}.`

/** "Ræven bor i skoven. Den graver sin hule mellem træerne." */
export const animalWhyLine = (a: Animal): string => {
  const where = a.homes.map((h) => HABITATS[h].prep).join(' og ')
  return `${a.definite} bor ${where}. ${a.reason}`
}

/** "Skoven", "Bondegården" — said when a card is tapped with no animal selected (owner, 2026-12-19). */
export const habitatNameLine = (h: Habitat): string => `${cap(HABITATS[h].name)}`

/** The menu tile's title (`categoryThemes.ts`). */
export const HVOR_BOR_DYRET_TITLE = 'Hvor bor dyret?'

/**
 * The game's spoken INTRO — said on arrival AND by every press of Hør igen, word for word the same line
 * (owner, 2026-12-19): the question plus what to do. "Træk" names the drag; a tap works too, and needs
 * no words. `GAME_WELCOME_MESSAGES.naturdyr` (SimplifiedAudioController) holds this exact string.
 */
export const HVOR_BOR_DYRET_INTRO = 'Hvor bor dyret? Træk dyret hen til det sted, hvor det bor.'

// ── Natur PRD-02: Sorter affaldet, Årstidstræet, Fra æg til frø ─────────────────────────────────────
// The same four kinds of line as Hvor bor dyret? (owner's §10 pattern there wins over PRD-02 §2.1's bare
// name line): the QUESTION on a tap on a tray item, the HOME line on a tap on a placed item, the WHY line
// after the 2nd miss, and the ZONE name on a tap on a bin/tree with nothing selected. The bare name line
// ("En bananskræl") is kept for the adult label and enumerated, so either choice in W2 is prebaked.

const lower = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1)

export const SORTER_AFFALDET_TITLE = 'Sorter affaldet'
export const AARSTIDSTRAEET_TITLE = 'Årstidstræet'
export const FRA_AEG_TIL_FROE_TITLE = 'Fra æg til frø'

/**
 * Arrival + every Hør igen (the Hvor bor dyret? pattern). `GAME_WELCOME_MESSAGES.naturaffald` holds it.
 * SPOKEN "Sortér", not the title's "Sorter": unaccented, Christel stresses the first syllable and the t
 * goes soft ("sorder", owner 2026-12-20). The accent moves the stress onto -tér, which keeps the t hard
 * (measured: the word reads ~36ms longer; "Sortere" was the rejected alternative — a different verb form).
 */
export const SORTER_AFFALDET_INTRO = 'Sortér affaldet. Træk affaldet hen i den rigtige skraldespand.'
/** `GAME_WELCOME_MESSAGES.naturaarstid`. */
export const AARSTIDSTRAEET_INTRO = 'Årstidstræet. Træk tingene hen til den årstid, de hører til.'
/** `GAME_WELCOME_MESSAGES.naturlivet`. */
export const FRA_AEG_TIL_FROE_INTRO = 'Fra æg til frø. Hvad kommer først, og hvad kommer så? Læg dem i rækkefølge.'

// Sorter affaldet
/** "En bananskræl". */
export const wasteNameLine = (i: WasteItem): string => cap(i.name)
/** "Hvor skal bananskrællen hen?" — names the item, never the bin. */
export const wasteQuestionLine = (i: WasteItem): string => `Hvor skal ${lower(i.definite)} hen?`
/** "Bananskrællen skal i madaffald." */
export const wasteHomeLine = (i: WasteItem): string => `${i.definite} skal i ${FRACTIONS[i.homes[0]].name}.`
/** "Bananskrællen skal i madaffald. Det bliver til biogas og ny jord." — fraction + what happens next. */
export const affaldWhyLine = (i: WasteItem): string => `${wasteHomeLine(i)} ${FRACTIONS[i.homes[0]].reason}`
/** "Madaffald" — a bin tapped with nothing selected. */
export const fractionNameLine = (f: Fraction): string => cap(FRACTIONS[f].name)

// Årstidstræet
export const seasonItemNameLine = (i: SeasonItem): string => cap(i.name)
/** "Hvornår hører snemanden til?" — names the item, never the season. */
export const seasonQuestionLine = (i: SeasonItem): string => `Hvornår hører ${lower(i.definite)} til?`
/** "Sommerfuglen hører til om sommeren." — the season it was PLACED under. */
export const seasonHomeLine = (i: SeasonItem, s: Season): string => `${i.definite} hører til ${SEASONS[s].om}.`
/** "Sommerfuglen hører til om foråret og om sommeren. Den flyver …" — names EVERY true season. */
export const seasonWhyLine = (i: SeasonItem): string =>
  `${i.definite} hører til ${i.homes.map((h) => SEASONS[h].om).join(' og ')}. ${i.reason}`
/** "Foråret" — a tree tapped with nothing selected. */
export const seasonNameLine = (s: Season): string => cap(SEASONS[s].name)

// Fra æg til frø
export const stageNameLine = (st: Stage): string => cap(st.name)
/** "Hvornår kommer haletudsen?" */
export const stageQuestionLine = (st: Stage): string => `Hvornår kommer ${lower(st.definite)}?`
/**
 * The why line names the NEIGHBOURS in the level's own list (§2.1): "Haletudsen kommer efter frøæggene
 * og før frøen." The first stage: "Først er der frøæg." The last on a line: "Frøen kommer efter
 * haletudsen." On a RING the last stage closes the circle with the cycle's own sentence.
 */
export const stageWhyLine = (c: LifeCycle, list: readonly Stage[], i: number, shape: CycleShape): string => {
  const st = list[i]
  if (i === 0) return `Først er der ${st.name}.`
  if (i === list.length - 1) return shape === 'ring' ? c.closing : `${st.definite} kommer efter ${lower(list[i - 1].definite)}.`
  return `${st.definite} kommer efter ${lower(list[i - 1].definite)} og før ${lower(list[i + 1].definite)}.`
}

/** Every why line a cycle can speak, at every level shape it is dealt in. */
export const cycleWhyLines = (c: LifeCycle): string[] => {
  const out: string[] = []
  const variants: Array<[readonly Stage[], CycleShape]> = []
  if (c.letStages) variants.push([stagesFor(c, true), 'line'])
  if (!c.svaerOnly) variants.push([c.stages, 'line'])
  variants.push([c.stages, 'ring'])
  for (const [list, shape] of variants) list.forEach((_, i) => out.push(stageWhyLine(c, list, i, shape)))
  return out
}

/** Every PRD-02 line, for the enumerator. */
export const allNatur02Lines = (): string[] => [
  SORTER_AFFALDET_INTRO,
  AARSTIDSTRAEET_INTRO,
  FRA_AEG_TIL_FROE_INTRO,
  ...FRACTION_ORDER.map(fractionNameLine),
  ...WASTE_ITEMS.flatMap((i) => [wasteNameLine(i), wasteQuestionLine(i), wasteHomeLine(i), affaldWhyLine(i)]),
  ...SEASON_ORDER.map(seasonNameLine),
  ...SEASON_ITEMS.flatMap((i) => [seasonItemNameLine(i), seasonQuestionLine(i), seasonWhyLine(i), ...i.homes.map((h) => seasonHomeLine(i, h))]),
  ...ALL_STAGES.flatMap((st) => [stageNameLine(st), stageQuestionLine(st)]),
  ...LIFE_CYCLES.flatMap(cycleWhyLines),
]

/** Every Natur line, for the enumerator. A superset is safe; a subset is not. */
export const allNaturLines = (): string[] => [
  ...(Object.keys(HABITATS) as Habitat[]).map(habitatNameLine),
  ...ANIMALS.map(animalQuestionLine),
  ...ANIMALS.flatMap((a) => a.homes.map((h) => animalHomeLine(a, h))),
  ...ANIMALS.map(animalWhyLine),
  ...allNatur02Lines(),
]
