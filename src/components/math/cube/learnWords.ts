/**
 * What Lær says about the task at hand (PRD 02 §3.2) — pure. The lines are in `cubePhrases.ts`; which one is TRUE of this cube
 * just now is decided here.
 */
import type { Face } from '../../../config/cube/cubeColors.ts'
import { HOLD_LINES, LESSON_WORDS, QUESTIONS, TRICK_LINES, TRICK_NAMES, frontLine, type LessonId, type LessonWords } from '../../../config/cube/cubePhrases.ts'
import type { HelpRow } from '../../../config/cube/cubeHelp.ts'
import { pointsOf, type LearnTurn, type Task, type Want } from './learnGuide.ts'
import type { CubeState } from './cubeModel.ts'
import type { Stage } from './methodSolver.ts'
import type { Layout } from './scan/assemble.ts'

const STEPS = Object.keys(LESSON_WORDS) as LessonId[]
/** The step by its name, as it is kept and pictured. */
export const stepOf = (stage: Stage): LessonId => STEPS[stage - 1]
export const wordsOf = (stage: Stage): LessonWords => LESSON_WORDS[stepOf(stage)]

/** The words name white, yellow and what lies between them, so those two have to be opposite each other. */
export const canTeach = (layout: Layout): boolean => layout.D === 'D'

export function questionOf(task: Task, cube: CubeState): string {
  if (task.kind === 'placed' && !pointsOf(task, cube).piece.length) return QUESTIONS.unplaced
  return QUESTIONS[task.kind]
}

/** The top first; the front when the top is where it belongs. `bring`: the side the ring brings round. */
export const holdLine = (want: Want, bring: Face | null, layout: Layout): string =>
  want.front && bring === want.front ? frontLine(layout[want.front]) : HOLD_LINES[want.up as 'U' | 'D']

/** Before the first turn of a trick: its name with the rhyme, later only the name. Null when none begins here. */
export const trickLine = (next: LearnTurn, row: HelpRow): string | null =>
  !next.trick || !next.first || next.again ? null : (row.rhyme ? TRICK_LINES : TRICK_NAMES)[next.trick]
