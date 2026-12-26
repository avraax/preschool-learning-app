// Shared narration-clip enumeration (PRD-11 §3.2) — the single source of the CLOSED narration set.
//
// Both the build-time prebake script (prebake-tts.mjs) and the /audit harness
// (src/components/audit/AuditHarness.tsx) import this so "what gets baked" and "what gets
// auditioned" can never drift. Each entry mirrors an actual runtime speak() call and carries the
// exact ttsCacheKey the client would compute, so every harness row maps 1:1 to a prebaked file.
//
// This is a plain .js ESM module (like the other shared-*.js) so Node (type-stripping) and Vite
// both import it directly. It imports the SAME src/config/*.ts modules the app uses.

import { TTS_CONFIG } from './shared-tts-config.js'
import { ttsCacheKey } from './shared-tts-key.js'

import {
  DANISH_PHRASES,
  DANISH_LETTER_NAMES,
  getDanishLetterName,
  getDanishNumberText,
  rewardLine,
  collectedCountLine,
  COUNT_LINE_MAX,
  CHAPTER_DONE_LINE,
  BOOK_DONE_LINE,
} from './src/config/danish-phrases.ts'
import { allEnglishWords } from './src/config/englishVocab.ts'
import { HUE_ORDER, SHADES, DANISH_OBJECTS, spokenColor, COLOR_TARGETS } from './src/config/colorContent.ts'
import { REWARD_CHAPTERS } from './src/config/stickers.ts'
import { LETTER_QUIZ_WORDS, LETTER_WORDS, WORD_LETTERS, letterPhrase, startsWithPhrase, startsWithQuestion } from './src/config/letterWords.ts'
// Composed game lines — the app builds every one of these through the SAME builders (see the
// protocol in .claude/rules/audio-system.md), so what gets baked is exactly what gets spoken.
import {
  additionPairs, subtractionPairs, comparisonPairs,
  mathPromptText, mathFactText, mathMissingPromptText, missingPairs,
  COMPARE_PROMPT, comparisonFactText, COMPARE_SMALLER_PROMPT, comparisonSmallerFactText,
  HVAD_MANGLER_PROMPT, sequenceFactText, sequenceStarts, sequenceNumbers,
  MEMORY_LETTERS_INSTRUCTION, MEMORY_NUMBERS_INSTRUCTION, NUANCER_INSTRUCTION, colorMixTargetText, colorMixResultText, colorMixQuestionText, colorObjectFactText,
  colorQuizPromptText,
} from './src/config/gamePhrases.ts'
import { primaryColors, possibleTargets, mixingRules, recipeNamesFor } from './src/config/colorMixing.ts'
import { spokenOrdlegWords } from './src/config/ordlegWords.ts'
import { NUMBER_BROWSE_RATE as NUMBER_RATE } from './src/config/numberAutoplay.ts'
import { allKreaLines } from './src/config/kreaPhrases.ts'
import { allCubeLines, CUBE_WELCOME, FREE_WELCOME, LEARN_WELCOME } from './src/config/cube/cubePhrases.ts'
import { allDoorNameLines } from './src/config/doors.ts'
import { NATUR_RATE, allNaturLines } from './src/config/natur/naturPhrases.ts'

// Danish narration + English section voices, straight from the single source of voice truth.
const DA = TTS_CONFIG.voices.primary // da-DK-ChristelNeural / da-DK
const EN = TTS_CONFIG.voices.english // en-US Ava / en-US
export const DEFAULT_RATE = TTS_CONFIG.speakingRate // default prosody rate (1.05)
// Lær Tal speaks numbers (tap AND the "Hør tallene" autoplay) at this rate — re-exported from the app
// config so the enumerator can't drift from what the screen actually asks for. A rate is part of the
// cache key, so drift = every number falling back to live Azure, unauditioned.
export const NUMBER_BROWSE_RATE = NUMBER_RATE

// Welcome titles = the game card titles (SimplifiedAudioController.GAME_WELCOME_MESSAGES values).
// Kept here so the harness and prebake share one list; keep aligned with that map if a game is
// added/renamed.
export const WELCOME_TITLES = [
  'Bogstavquiz', 'Lær alfabetet', 'Talquiz', 'Lær tal', 'Plusopgaver', 'Minusopgaver',
  'Stav ordet', 'Sammenlign tal', 'Vendespil', 'Farver', 'Farvejagt', 'Ram farven',
  'Lær farver', 'Hvilken farve?', 'Nuancer', 'Lyt og find', 'Find det engelske ord',
  'Læs ordet', 'Hvad mangler?', 'Fri tegning', 'Tegn med mig', 'Farvelæg', 'Perleplade', 'Byggeklodser',
  'Hvor bor dyret? Træk dyret hen til det sted, hvor det bor.',
  // Professorterning (= GAME_WELCOME_MESSAGES cube/cubefree; built in src/config/cube/cubePhrases.ts).
  CUBE_WELCOME, LEARN_WELCOME, FREE_WELCOME,
  // Natur PRD-02 intros (= GAME_WELCOME_MESSAGES naturaffald/naturaarstid/naturlivet; naturPhrases.test.ts pins both sides).
  'Sortér affaldet. Træk affaldet hen i den rigtige skraldespand.',
  'Årstidstræet. Træk tingene hen til den årstid, de hører til.',
  'Fra æg til frø. Hvad kommer først, og hvad kommer så? Læg dem i rækkefølge.',
  // Natur PRD-03 intros (= GAME_WELCOME_MESSAGES naturflyder/naturvaegt; naturPhrases.test.ts pins both sides).
  // Both experiments are one tap at every level since 2026-12-20, so each has one intro.
  'Synker eller flyder? Tryk på det, du tror. Så ser vi, hvad der sker.',
  'Let eller tung? Tryk på den, du tror er tungest.',
]

/**
 * Enumerate the closed narration set as `{ group, text, voiceName, lang, rate, useLexicon, key }`
 * entries, deduped by cache key (identical requests collapse to one clip; the FIRST group seen
 * wins). This is exactly the set prebake-tts.mjs synthesizes.
 *
 * @returns {Array<{group:string,text:string,voiceName:string,lang:string,rate:number,useLexicon:boolean,key:string}>}
 */
export function collectNarrationClips() {
  const raw = []
  const da = (group, text, rate = DEFAULT_RATE) =>
    raw.push({ group, text, voiceName: DA.name, lang: DA.lang, rate, useLexicon: true })
  const en = (group, text) =>
    raw.push({ group, text, voiceName: EN.name, lang: EN.lang, rate: DEFAULT_RATE, useLexicon: false })

  // Letters — speakLetter() sends the Danish letter NAME.
  for (const glyph of Object.keys(DANISH_LETTER_NAMES)) da('letters', getDanishLetterName(glyph))

  // Letter↔word association lines (PRD-14 W3). Two closed sets over the shared LETTER_WORDS table:
  //   "{bogstav} som {ord}"    — Lær Alfabetet tap + Hukommelse match (speakMatchedItem), all 29 letters
  //   "{ord} starter med {bogstav}" — Bogstav Quiz correct-answer fact (speakCorrectFact), askable letters
  // Built by the SAME two helpers the components call (they carry the per-letter pronunciation fixes:
  // Z respelled 'zet', I comma-isolated), so the baked keys match the runtime requests exactly.
  for (const letter of Object.keys(LETTER_WORDS)) {
    da('letters', letterPhrase(letter, LETTER_WORDS[letter].word))
  }
  for (const letter of WORD_LETTERS) {
    const data = LETTER_WORDS[letter]
    if (data) da('letters', startsWithPhrase(letter, data.word))
  }
  // Bogstav Quiz's extra pictures (Game Depth PRD-01 §3.6): the fact AND the question for every word a
  // letter can show. Entry 0 is the canonical word, so this is a superset of the loops above/below.
  for (const letter of WORD_LETTERS) {
    for (const q of LETTER_QUIZ_WORDS[letter] ?? []) {
      da('letters', startsWithPhrase(letter, q.word))
      da('letters', startsWithQuestion(q.word))
    }
  }

  // Numbers 0–100 — quiz/echo rate (default) AND Lær Tal browse rate (1.2).
  for (let n = 0; n <= 100; n++) {
    da('numbers', getDanishNumberText(n), DEFAULT_RATE)
    da('numbers', getDanishNumberText(n), NUMBER_BROWSE_RATE)
  }

  // Tal Quiz prompts — "Find tallet N", 1–100 (the game's range ceiling at Svær). This IS the whole
  // question now that the numeral and the counting-object row were both removed as giveaways
  // (2026-08-01), so it must be a prebaked clip and not a live Azure round-trip per question.
  for (let n = 1; n <= 100; n++) da('numbers', DANISH_PHRASES.gamePrompts.findNumber(n))

  // Plus/Minus/Sammenlign — the spoken QUESTION and the correct-answer FACT for every problem each
  // game can generate (2026-08-02). All four sets come from the same builders + bounds the games use
  // (src/config/gamePhrases.ts), so a range change there changes what gets baked here.
  for (const [a, b] of additionPairs()) {
    da('math', mathPromptText('addition', a, b))
    da('math', mathFactText('addition', a, b, a + b))
  }
  for (const [a, b] of subtractionPairs()) {
    da('math', mathPromptText('subtraction', a, b))
    da('math', mathFactText('subtraction', a, b, a - b))
  }
  // Plus/Minus missing-number questions (Game Depth PRD-01 §3.8); the facts are the ones above.
  for (const [a, b] of missingPairs('addition')) da('math', mathMissingPromptText('addition', a, a + b))
  for (const [a, b] of missingPairs('subtraction')) da('math', mathMissingPromptText('subtraction', a, a - b))
  da('math', COMPARE_PROMPT)
  for (const [bigger, smaller] of comparisonPairs()) da('math', comparisonFactText(bigger, smaller))
  // Sammenlign's "mindste" task at Svær (Game Depth PRD-01 §3.9) — every pair, a superset of Svær's.
  da('math', COMPARE_SMALLER_PROMPT)
  for (const [bigger, smaller] of comparisonPairs()) da('math', comparisonSmallerFactText(smaller, bigger))

  // Bogstav Quiz's spoken question, "Hvad starter {Ord} med?" — one per askable letter's word.
  for (const letter of WORD_LETTERS) {
    const data = LETTER_WORDS[letter]
    if (data) da('letters', startsWithQuestion(data.word))
  }

  // Hvad Mangler? — the fixed prompt plus every completed sequence it can read back.
  da('math', HVAD_MANGLER_PROMPT)
  for (const spec of sequenceStarts) da('math', sequenceFactText(sequenceNumbers(spec)))
  // …and every one read BACKWARDS (Game Depth PRD-01 §3.10) — a superset of what Normal/Svær reverse.
  for (const spec of sequenceStarts) da('math', sequenceFactText([...sequenceNumbers(spec)].reverse()))

  // Farver spoken lines that aren't already in the colours block below: Nuancer's instruction, Ram
  // Farven's target instruction (one per mixable goal) and its recipe reveal (one per rule, and both
  // droplet orders are real rules), and Farvejagt's hunt phrases (data in colorContent).
  // Hukommelsesspil's two board instructions ("Hør igen" + the game welcome). Added 2026-09-04:
  // they were composed inline in MemoryGame.tsx, so nothing here could reach them and both routes
  // spoke via live Azure — blocked for a guest in the shipped app. See gamePhrases.ts.
  da('memory', MEMORY_LETTERS_INSTRUCTION)
  da('memory', MEMORY_NUMBERS_INSTRUCTION)

  da('colours', NUANCER_INSTRUCTION)
  for (const tgt of possibleTargets) da('colours', colorMixTargetText(tgt.name))
  // Ram Farven's reverse task (Game Depth PRD-01 §3.3): one question per goal, in recipe order.
  for (const tgt of possibleTargets) {
    const pair = recipeNamesFor(tgt.name)
    if (pair) da('colours', colorMixQuestionText(pair[0], pair[1]))
  }
  // Ram Farven speaks BARE colour names in three places: the dropped droplet's name, the goal swatch
  // on tap, and (since 2026-08-03) a wrong-but-valid mix's result. Most come free from the hue/SHADES
  // loops below, but `grå` belongs to no hue family and `hvid`/`sort` are not hues at all — those three
  // were reaching live Azure, or worse, were baked only as a SIDE EFFECT of the Danish glosses that
  // Dansk til Engelsk used to speak (removing that game pruned `hvid` and `sort` on the spot, caught by
  // diffing the manifest). Enumerate both source and target names from the data so neither hole can
  // reopen when a droplet or goal is added.
  for (const src of primaryColors) da('colours', src.colorName)
  for (const tgt of possibleTargets) da('colours', tgt.name)
  for (const key of Object.keys(mixingRules)) {
    const [c1, c2] = key.split('+')
    da('colours', colorMixResultText(c1, c2, mixingRules[key].name))
  }
  for (const t of COLOR_TARGETS) if (t.phrase) da('colours', t.phrase)

  // Ordleg's own words: Læs Ordet names the tapped PICTURE and Stav Ordet says the prompt word + reads
  // the finished spelling back — both plain `speak(word)` with the bare lowercase word. These were only
  // baked by COINCIDENCE before (a few happen to be Danish glosses in englishVocab); the rest — tog,
  // ulv, ged, abe, haj, ski, mus, bus, sø, ål, løg, bær, te, ur, ræv, hul, ben, arm, hus, bi — were
  // falling through to live, unauditioned Azure. Now the lists live in src/config/ordlegWords.ts and are
  // enumerated here (Difficulty PRD-01 W5/W7).
  for (const word of spokenOrdlegWords()) da('ordleg', word)

  // NOTE: the Danish glosses (`w.da`) are NO LONGER enumerated. They were baked only because Dansk til
  // Engelsk spoke the Danish word as its prompt, and that game was removed 2026-08-03 — every surviving
  // English surface speaks the ENGLISH side (the `en` voice below), and Lær Engelsk only DISPLAYS the
  // gloss. Do not re-add this loop to "be safe": a superset is cheap, but these clips were also the
  // accidental reason ~20 Ordleg words were ever baked (CLAUDE.md), and leaving them in hides that
  // coupling. The words a game actually speaks are enumerated by that game's own loop.

  // Fixed spoken phrases.
  DANISH_PHRASES.success.forEach((t) => da('phrases', t))
  DANISH_PHRASES.encouragement.forEach((t) => da('phrases', t))
  da('phrases', DANISH_PHRASES.score.noPoints)
  da('phrases', DANISH_PHRASES.score.onePoint)
  WELCOME_TITLES.forEach((t) => da('phrases', t))

  // Colours: hue names, shade names, and the object reinforcement lines ("{objektet} er {farve}").
  for (const hue of HUE_ORDER) {
    da('colours', hue)
    ;(SHADES[hue] ?? []).forEach((s) => da('colours', s.name))
    // Through the SHARED builder, not a hand-copied template (audio-system.md step 3). It agreed with
// the two `.tsx` call sites by luck until Practice Loop PRD-01 W3 gave the line a fourth caller —
    // Hvilken Farve's never-fail hint — whose guard has to prove it is exactly the baked string.
    ;(DANISH_OBJECTS[hue] ?? []).forEach((o) => {
      da('colours', colorObjectFactText(o.objectNameDefinite, spokenColor(hue, o.neuter)))
      // Hvilken Farve?'s QUESTION. Enumerated over every object, not just the quiz-safe pool: a
      // superset only costs disk, while a subset drops that question back to live Azure. Added
      // 2026-09-05 — it had been composed inline in the .tsx, so none of these had ever been baked.
      da('colours', colorQuizPromptText(o.objectNameDefinite))
    })
  }

  // The Reward Book (Reward Book PRD-01 §9). TWO lines per reward — the ceremony's reveal line and
  // the bare label spoken when the reward is tapped in Min Bog. The gold-pass variant
  // ("Skinnende klistermærke! {label}") is GONE with the pass itself (Reward Horizon PRD-01 §3.5); the
  // prebake prune deleting those mp3s is expected output, not content drift. The whole path is a
  // CLOSED set, so this is the entire reachable inventory however many chapters ship.
  for (const chapter of REWARD_CHAPTERS) {
    for (const r of chapter.rewards) {
      da('mixed', rewardLine(r.label)) // "Nyt klistermærke! {label}"
      da('mixed', r.label) // Min Bog slot tap
    }
  }

  // Ceremony escalations + the count spoken on arriving in Min Bog. Baked to COUNT_LINE_MAX rather
  // than REWARD_SLOTS: the book now grows by appending chapters, so tying the loop to the current
  // total would silently drop the top of the range to live Azure the day chapter 9 lands.
  da('levelup', CHAPTER_DONE_LINE)
  da('levelup', BOOK_DONE_LINE)
  for (let n = 1; n <= COUNT_LINE_MAX; n++) da('levelup', collectedCountLine(n))

  // Krea (Krea PRD-01 §2.3.15): the colour name on every crayon pick, the done line, the "Nyt papir?"
  // confirm and the welcome titles — every one built by `kreaPhrases.ts`, the module the games call.
  for (const t of allKreaLines()) da('krea', t)

  // Professorterning (cube PRD §4.2): colours, holds, stage lines, tricks and the rhyme's single words.
  for (const t of allCubeLines()) da('math', t)

  // The four front-page doors say their name when the child arrives from home (Category restructure
  // PRD-01 D9) — built by `doors.ts`, the module the menu calls.
  for (const t of allDoorNameLines()) da('doors', t)

  // Natur og videnskab (Natur PRD-01): Hvor bor dyret?'s animal names and why lines, from the
  // module the game calls.
  // The whole section plays at its own, slower rate (the rate is part of the key).
  for (const t of allNaturLines()) da('natur', t, NATUR_RATE)

  // English words — spoken via the en-US voice, no lexicon.
  for (const w of allEnglishWords) en('english', w.en)

  // De-dupe by cache key (identical requests collapse to one file); first group seen wins.
  const byKey = new Map()
  for (const e of raw) {
    const key = ttsCacheKey({ name: e.voiceName, lang: e.lang, rate: e.rate, useLexicon: e.useLexicon, text: e.text })
    if (!byKey.has(key)) byKey.set(key, { ...e, key })
  }
  return [...byKey.values()]
}
