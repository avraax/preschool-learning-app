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
import { FLYDER_ITEMS, SHELVES, type FlyderItem, type Shelf } from './flyder.ts'
import { VAEGT_ITEMS, isTrickPair, robustlyHeavier, type VaegtItem } from './vaegt.ts'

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

// ── Natur PRD-03: Synker eller flyder?, Let eller tung ──────────────────────────────────────────────
// The same kinds of line as the sort games (the owner's pattern): a tap on the object asks the question,
// a tap on a shelf/plinth names it, a hit says the result, the 2nd miss says WHY — naming the material
// or the air (flyder) or comparing the two (vægt). A wrong GUESS speaks nothing: its reveal is a
// surprise sound (§2.1). The intro differs by level because the task does (Let tests; Normal guesses).

export const SYNKER_FLYDER_TITLE = 'Synker eller flyder?'
export const LET_TUNG_TITLE = 'Let eller tung'

/** Let (`GAME_WELCOME_MESSAGES.naturflyder`): test, then shelve. */
export const SYNKER_FLYDER_INTRO = 'Synker eller flyder? Prøv tingen i vandet, og læg den så på den rigtige hylde.'
/** Normal/Svær (`naturflydergaet`): guess on a shelf first, then test. */
export const SYNKER_FLYDER_GUESS_INTRO = 'Synker eller flyder? Gæt først, og læg tingen på en hylde. Prøv den så i vandet.'
/** Let (`naturvaegt`). */
export const LET_TUNG_INTRO = 'Let eller tung? Sæt tingene på vippen, og find den tunge.'
/** Normal (`naturvaegtgaet`). */
export const LET_TUNG_GUESS_INTRO = 'Let eller tung? Gæt, hvilken der er tungest. Så prøver vi på vippen.'
/** Svær (`naturvaegtorden`). */
export const LET_TUNG_ORDER_INTRO = 'Let eller tung? Vej tingene på vippen, og stil dem fra den letteste til den tungeste.'

/** Every PRD-03 intro, keyed by its `GAME_WELCOME_MESSAGES` key (pinned on both sides by the test). */
export const NATUR03_WELCOMES: Readonly<Record<string, string>> = {
  naturflyder: SYNKER_FLYDER_INTRO,
  naturflydergaet: SYNKER_FLYDER_GUESS_INTRO,
  naturvaegt: LET_TUNG_INTRO,
  naturvaegtgaet: LET_TUNG_GUESS_INTRO,
  naturvaegtorden: LET_TUNG_ORDER_INTRO,
}

const pron = (x: { article: 'en' | 'et' }): string => (x.article === 'et' ? 'det' : 'den')
/** "stor" agrees with the noun ("selvom det er stort"); "lille" never changes. */
const sizeWord = (x: { article: 'en' | 'et' }, size: 'stor' | 'lille'): string =>
  size === 'stor' && x.article === 'et' ? 'stort' : size

// Synker eller flyder?
/** "En kork". */
export const flyderNameLine = (i: FlyderItem): string => cap(i.name)
/** "Flyder korken, eller synker den?" — on a tap on the object; both answers, so it never gives one. */
export const flyderQuestionLine = (i: FlyderItem): string => `Flyder ${lower(i.definite)}, eller synker ${pron(i)}?`
/** "Korken flyder." — the hit, the Let reveal, a tap on the shelved object. */
export const flyderHomeLine = (i: FlyderItem): string => `${i.definite} ${i.floats ? 'flyder' : 'synker'}.`
/**
 * "Korken flyder. Kork er let og fuld af luft." / "Træstammen flyder, selvom den er stor. Træ flyder."
 * — the result plus its CAUSE (the material or the air, §2.1); a size trick says "selvom".
 */
export const flyderWhyLine = (i: FlyderItem): string => {
  const verb = i.floats ? 'flyder' : 'synker'
  const despite = i.size ? `, selvom ${pron(i)} er ${sizeWord(i, i.size)}` : ''
  return `${i.definite} ${verb}${despite}. ${i.reason}`
}
/** "Flyder" / "Synker" — a shelf, said on a tap with nothing to place and on a first miss. */
export const shelfNameLine = (s: Shelf): string => (s === 'flyder' ? 'Flyder' : 'Synker')

// Let eller tung
/** "En fjer" — said when an object is put on the seesaw or picked at Svær. */
export const vaegtNameLine = (i: VaegtItem): string => cap(i.name)
/**
 * "Stenen er tungere end ballonen." When the heavy one is the SMALLER one, the same sentence goes on:
 * "…, selvom den er mindre." (§2.1 — one sentence rather than the PRD's separate "Selvom den er mindre.",
 * which is a fragment read on its own.)
 */
export const vaegtPairLine = (heavy: VaegtItem, light: VaegtItem): string =>
  `${heavy.definite} er tungere end ${lower(light.definite)}${isTrickPair(heavy, light) ? `, selvom ${pron(heavy)} er mindre` : ''}.`
/** Svær's plinths, lightest first: the hit line for the object that lands there. */
export const vaegtSlotLine = (i: VaegtItem, slot: number, of: number): string =>
  slot === 0 ? `${i.definite} er lettest.` : slot === of - 1 ? `${i.definite} er tungest.` : `${i.definite} er i midten.`
/** Svær's 2nd miss: where it belongs and why — the middle one names both neighbours. */
export const vaegtTrioWhyLine = (trio: readonly VaegtItem[], slot: number): string => {
  const i = trio[slot]
  if (slot === 0 || slot === trio.length - 1) return vaegtSlotLine(i, slot, trio.length)
  return `${i.definite} er tungere end ${lower(trio[slot - 1].definite)}, men lettere end ${lower(trio[slot + 1].definite)}.`
}
// ── The step prompts (UI/UX research, 2026-12-20: speak ONE step at a time, each with a visual cue —
// Gathercole 2008; a wrong prediction is a curious "huh, look!", never an error — Theobald & Brod) ──
/** Normal/Svær, after the guess: the next step. "Prøv den i vandet." / "Prøv det i vandet." */
export const flyderTryLine = (i: { article: 'en' | 'et' }): string => `Prøv ${pron(i)} i vandet.`
/** A wrong guess, revealed: curiosity, not an error (the why line waits for the 2nd miss). */
export const FLYDER_SURPRISE_LINE = 'Hov! Se, hvad der skete.'
/** Let: a new pair. */
export const VAEGT_SEAT_LINE = 'Sæt tingene på vippen.'
/** Normal: a new pair — the guess. */
export const VAEGT_GUESS_LINE = 'Hvilken er tungest? Gæt!'
/** Let, after the test: read the tilt aloud (children do not read it unaided), then the question. */
export const VAEGT_PICK_LINE = 'Den tunge side går ned. Hvilken er tungest?'
/** Normal, a wrong guess revealed. */
export const VAEGT_SURPRISE_LINE = 'Hov! Den tunge side går ned.'
export const NATUR03_STEP_LINES: readonly string[] = [
  flyderTryLine({ article: 'en' }), flyderTryLine({ article: 'et' }), FLYDER_SURPRISE_LINE,
  VAEGT_SEAT_LINE, VAEGT_GUESS_LINE, VAEGT_PICK_LINE, VAEGT_SURPRISE_LINE,
]

/** The plinths' words: "Tung" (Let/Normal), then Svær's three, lightest first. */
export const TUNG_PLINTH_LINE = 'Tung'
export const ORDER_PLINTH_LINES: readonly string[] = ['Lettest', 'I midten', 'Tungest']

/**
 * Every PRD-03 line, for the enumerator. Let eller tung is enumerated over a SUPERSET of what any level
 * can deal: every robust pair (both orders of speech are the same sentence) and every robust chain of
 * three — so a level-table change can never outrun the baked set.
 */
export const allNatur03Lines = (): string[] => {
  const robustPairs: Array<[VaegtItem, VaegtItem]> = []
  for (const h of VAEGT_ITEMS) for (const l of VAEGT_ITEMS) if (robustlyHeavier(h, l)) robustPairs.push([h, l])
  const chains: VaegtItem[][] = []
  for (const [m, l] of robustPairs) for (const h of VAEGT_ITEMS) if (robustlyHeavier(h, m)) chains.push([l, m, h])
  return [
    ...Object.values(NATUR03_WELCOMES),
    ...NATUR03_STEP_LINES,
    ...SHELVES.map(shelfNameLine),
    ...FLYDER_ITEMS.flatMap((i) => [flyderNameLine(i), flyderQuestionLine(i), flyderHomeLine(i), flyderWhyLine(i)]),
    TUNG_PLINTH_LINE,
    ...ORDER_PLINTH_LINES,
    ...VAEGT_ITEMS.flatMap((i) => [vaegtNameLine(i), vaegtSlotLine(i, 0, 3), vaegtSlotLine(i, 1, 3), vaegtSlotLine(i, 2, 3)]),
    ...robustPairs.map(([h, l]) => vaegtPairLine(h, l)),
    ...chains.map((t) => vaegtTrioWhyLine(t, 1)),
  ]
}

/** Every Natur line, for the enumerator. A superset is safe; a subset is not. */
export const allNaturLines = (): string[] => [
  ...(Object.keys(HABITATS) as Habitat[]).map(habitatNameLine),
  ...ANIMALS.map(animalQuestionLine),
  ...ANIMALS.flatMap((a) => a.homes.map((h) => animalHomeLine(a, h))),
  ...ANIMALS.map(animalWhyLine),
  ...allNatur02Lines(),
  ...allNatur03Lines(),
]
