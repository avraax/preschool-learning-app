/**
 * How soon Lær helps (PRD 02 D7, D8), by how often this child has finished THIS step: ask → point at it → arrow. The first
 * times all of it comes at once. Not the Let/Normal/Svær level: that has no say here (owner, 2026-12-29).
 *
 * The time only runs while the child can use it: the cube in sight, no hands over it, the voice silent, no sheet open.
 */
export interface HelpRow {
  /** From so many times done on. */
  times: number
  /** After so many ms: a dot on the piece and a ring on its place; the arrow. */
  point: number
  arrow: number
  /** In the middle of a trick: each arrow after so long. */
  trick: number
  /** Before a trick: its name and rhyme, or only the name. */
  rhyme: boolean
  /** A word with every turn of a trick. */
  words: boolean
}
export const LEARN_HELP: readonly HelpRow[] = [
  { times: 0, point: 0, arrow: 0, trick: 0, rhyme: true, words: true },
  { times: 2, point: 4000, arrow: 10_000, trick: 4000, rhyme: true, words: false },
  { times: 4, point: 10_000, arrow: 25_000, trick: 12_000, rhyme: false, words: false },
]
/** So many things in a row that needed the arrow: one row more help, for the rest of this cube. */
export const HARD_IN_A_ROW = 3

export const helpRow = (times: number): number => LEARN_HELP.reduce((row, r, i) => (times >= r.times ? i : row), 0)
