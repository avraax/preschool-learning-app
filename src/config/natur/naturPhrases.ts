// Every line Hvor bor dyret? speaks, built here so the game and the prebake enumerator call the SAME
// builder (`audio-system.md` 8-step protocol, steps 1 + 3). Pure, Node-importable.
//
//   • the NAME line, when an animal becomes active: "Et egern" — vocabulary, and deliberately NOT the
//     habitat (§2.4: the name must not restate the answer);
//   • the WHY line, after the 2nd miss on the same animal (D6): "Sælen bor i havet og på stranden.
//     Den svømmer i havet og hviler på stranden." — it names EVERY true home.
import { ANIMALS, HABITATS, type Animal } from './habitats.ts'

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

/** "Et egern", "En ræv". */
export const animalNameLine = (a: Animal): string => `${cap(a.article)} ${a.name}`

/** "Ræven bor i skoven. Den graver sin hule mellem træerne." */
export const animalWhyLine = (a: Animal): string => {
  const where = a.homes.map((h) => HABITATS[h].prep).join(' og ')
  return `${a.definite} bor ${where}. ${a.reason}`
}

/** The game's welcome title — the menu tile's title (`categoryThemes.ts`), spoken on arrival. */
export const HVOR_BOR_DYRET_TITLE = 'Hvor bor dyret?'

/** Every Natur line, for the enumerator. A superset is safe; a subset is not. */
export const allNaturLines = (): string[] => [
  ...ANIMALS.map(animalNameLine),
  ...ANIMALS.map(animalWhyLine),
]
