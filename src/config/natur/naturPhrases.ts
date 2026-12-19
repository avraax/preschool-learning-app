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

/** Every Natur line, for the enumerator. A superset is safe; a subset is not. */
export const allNaturLines = (): string[] => [
  ...(Object.keys(HABITATS) as Habitat[]).map(habitatNameLine),
  ...ANIMALS.map(animalQuestionLine),
  ...ANIMALS.flatMap((a) => a.homes.map((h) => animalHomeLine(a, h))),
  ...ANIMALS.map(animalWhyLine),
]
