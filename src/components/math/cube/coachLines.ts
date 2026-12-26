/** What the coach says about a turn — pure, so "no line is composed outside `allCubeLines()`" is a test. */
import {
  TRICK_LINES, downLine, findLine, followLine, holdLine, turnLine, twiceLine, upLine,
} from '../../../config/cube/cubePhrases.ts'
import { turnFace, turnQuarters, type Turn } from './cubeModel.ts'
import type { Face } from '../../../config/cube/cubeColors.ts'
import { hintOf, upOrDown, type Guide, type PlanTurn } from './lessons.ts'

/** One turn in words: "op"/"ned" on the side faces, "to gange" for a half, else the arrow tells the way. */
/** `named`: which colour stands on a side, for a cube with its colours in other places. */
export function sideLine(turn: Turn, p: Pick<PlanTurn, 'hold'>, arrow: boolean, named: (f: Face) => Face = (f) => f): string {
  const side = named(turnFace(turn))
  if (turnQuarters(turn) === 2) return twiceLine(side)
  const way = upOrDown(turn, p.hold)
  if (way) return way === 'op' ? upLine(side) : downLine(side)
  return arrow ? followLine(side) : turnLine(side)
}

const sameHold = (a: PlanTurn | undefined, b: PlanTurn) => !!a && a.hold.up === b.hold.up && a.hold.front === b.hold.front

/** What to say BEFORE a turn of the plan. Null while a rhyme runs on by itself. */
export function cueFor(p: PlanTurn, before: PlanTurn | undefined, arrow: boolean): string | null {
  if (!sameHold(before, p) && before) return holdLine(p.hold.up, p.hold.front)
  if (p.trick) return p.trick !== before?.trick ? TRICK_LINES[p.trick] : p.word ? null : sideLine(p.turn, p, arrow)
  if (p.anyWay) return findLine(turnFace(p.turn))
  return sideLine(p.turn, p, arrow)
}

/** "Hør igen": the turn to make now, whatever else was said. */
export function nowLine(g: Guide): string | null {
  const p = g.plan[g.at], hint = hintOf(g)
  if (!p || !hint) return null
  return p.anyWay ? findLine(turnFace(hint)) : sideLine(hint, p, true)
}
