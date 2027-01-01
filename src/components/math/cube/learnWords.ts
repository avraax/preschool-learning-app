/**
 * What Lær says about the task at hand (PRD 02 §3.2) — pure. The lines are in `cubePhrases.ts`; which one is TRUE of this cube
 * just now is decided here.
 */
import type { Face } from '../../../config/cube/cubeColors.ts'
import { HOLD_LINES, LESSON_WORDS, PLAN_LINE, QUESTIONS, TRICK_LINES, TRICK_NAMES, TURN_WORDS, cornerAwayLine, cornerLine, crossAwayLine, crossLine, edgeAwayLine, edgeLine, frontLine, overLine, pairLine, type LessonId, type LessonWords } from '../../../config/cube/cubePhrases.ts'
import type { HelpRow } from '../../../config/cube/cubeHelp.ts'
import { outOfSight, pointsOf, whiteOf, type LearnTurn, type Want } from './learnGuide.ts'
import { petalCount } from './methodSolver.ts'
import { FACELETS, findPiece, slotFacelet, type CubeState } from './cubeModel.ts'
import type { Stage } from './methodSolver.ts'
import type { Layout } from './scan/assemble.ts'

const STEPS = Object.keys(LESSON_WORDS) as LessonId[]
/** The step by its name, as it is kept and pictured. */
export const stepOf = (stage: Stage): LessonId => STEPS[stage - 1]
export const wordsOf = (stage: Stage): LessonWords => LESSON_WORDS[stepOf(stage)]

/** The words name white, yellow and what lies between them, so those two have to be opposite each other. */
export const canTeach = (layout: Layout): boolean => layout.D === 'D'

/** What a step made, true of this cube. */
export const doneLine = (stage: Stage, cube: CubeState): string => { const w = wordsOf(stage); return stage === 1 && w.fewer && petalCount(cube) < 4 ? w.fewer : w.done }
/** A card's own line: what the whole way is, what the step is for, or what it made. */
export const lineOf = (card: { stage: Stage; done: boolean; plan?: boolean; line?: string }): string => (card.plan ? PLAN_LINE : card.line ?? wordsOf(card.stage)[card.done ? 'done' : 'goal'])

/**
 * A white edge on its way up, as it is now. `shown`: it is pointed at, with its side in front. "Find en hvid kant", and the dot was on a piece with its
 * white under the cube: there was no white to be seen anywhere (owner's iPad, PA6AF, 2027-01-01).
 */
export function petalOf({ task: { piece }, turn, want }: LearnTurn, cube: CubeState, shown: boolean): 'petal' | 'petalhere' | 'petalroom' | 'petalunder' | 'petaldown' | 'petaldownroom' | 'petalmore' {
  if (!piece) return 'petal'
  const white = whiteOf(cube, piece), room = turn[0] === want.up
  if (white === 'U') return !shown ? 'petalunder' : room ? 'petaldownroom' : 'petaldown'
  if (!shown) return 'petal'
  // Half way up from under the cube it is on the side beside.
  return want.front && white !== want.front ? 'petalmore' : room ? 'petalroom' : 'petalhere'
}

/**
 * The piece is called by its own colours: "the other colour meets its own middle" was not to be understood, not even by an adult
 * (owner, 2026-12-30). Half of the petals are over their middle already, and then nobody is asked to turn the top.
 */
export function questionOf(next: LearnTurn, cube: CubeState, layout: Layout, shown = false): string {
  const { task: { kind, piece }, task, want } = next, lined = next.turn[0] !== want.up
  if (kind === 'petal') return QUESTIONS[petalOf(next, cube, shown)]
  if (kind === 'placed' && !pointsOf(task, cube).piece.length) return QUESTIONS.unplaced
  if (kind === 'match' && next.trick) return QUESTIONS.matched
  const colours = piece?.filter((f) => f !== 'U') ?? []
  const at = piece ? findPiece(cube, piece) : [], away = shown && outOfSight(next, cube)
  if (kind === 'deepcorner' && whiteOf(cube, piece!) === 'U') return QUESTIONS.deepcornerdown
  if (kind === 'first' && piece && cube[slotFacelet(at, want.front!)] !== 'D') return QUESTIONS.firstaside
  if (kind === 'cross' && colours.length === 1) return (lined ? overLine : away ? crossAwayLine : crossLine)(layout[colours[0]])
  // The piece is over its place: the trick begins. Once it has begun it is neither there nor at home, so only the trick is named.
  if (next.trick && (kind === 'corner' || kind === 'edge')) return !next.first || next.again ? TRICK_NAMES[next.trick] : kind === 'corner' ? QUESTIONS.overcorner : QUESTIONS.overedge
  if (kind === 'corner' && colours.length === 2) return (away ? cornerAwayLine : cornerLine)(layout[colours[0]], layout[colours[1]])
  if (kind === 'edge' && colours.length === 2) {
    const side = pointsOf(task, cube).piece.find((i) => FACELETS[i].face !== want.up)
    if (side !== undefined) return (away ? edgeAwayLine : edgeLine)(layout[cube[side] as Face], layout[colours.find((f) => f !== cube[side])!])
  }
  return QUESTIONS[kind]
}

/** The turn's word, or null when the arrow goes another way as the cube is held now ("Op", and it pointed to the side: owner's iPad, 2026-12-30). `heading`: 90 is up. */
export function wordFor(word: string | undefined, heading: number | null): string | null {
  if (!word || heading === null) return null
  const to = ({ [TURN_WORDS.op]: 90, [TURN_WORDS.ned]: -90, [TURN_WORDS.hen]: 180, [TURN_WORDS.hjem]: 0 } as Record<string, number>)[word]
  return to === undefined || Math.cos(((heading - to) * Math.PI) / 180) >= WORD_FITS ? word : null
}
const WORD_FITS = 0.5

/** The top first; the front when the top is where it belongs. `bring`: the side the ring brings round. */
export const holdLine = (want: Want, bring: Face | null, layout: Layout): string =>
  !want.front || bring !== want.front ? HOLD_LINES[want.up as 'U' | 'D'] : want.aside ? pairLine(layout[want.front], layout[want.aside]) : frontLine(layout[want.front], want.up as 'U' | 'D')

/** Before the first turn of a trick: its name with the rhyme, later only the name, and only the name when the cube is held another way than the rhyme goes. Null when none begins here. */
export const trickLine = (next: LearnTurn, row: HelpRow, held = true): string | null =>
  !next.trick || !next.first || next.again ? null : (row.rhyme && held ? TRICK_LINES : TRICK_NAMES)[next.trick]
