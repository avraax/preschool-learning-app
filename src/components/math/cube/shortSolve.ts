/**
 * The short way home for a real cube (cube PRD §4.3, §4.6): `min2phase.js` finds routes of ≤ 22 turns, and
 * this picks the ROUTE and the HOLD together.
 *
 * The child holds the front towards himself and the camera sees the back. A turn of the front can't be seen,
 * and a turn of the back is hard for small hands, so the best of several routes over all 24 holds is the one
 * with the fewest front/back turns. The hold is kept the whole way.
 *
 * Slow the first time (tables): run it through `shortSolve.worker.ts`.
 */
import min2phase from 'min2phase.js'
import { ALL_HOLDS, cubeProblem, heldFaces, isSolved, simplifyTurns, turnAll, turnFace, type CubeState, type Hold, type Turn } from './cubeModel.ts'

export const MAX_TURNS = 22
/** Search effort per try: bounded, so no cube can hang the worker. */
const PROBES = 20000
/** A child is waiting: with one good route in hand, stop looking for nicer ones after this. */
const ENOUGH_MS = 1500

export interface ShortRoute { hold: Hold; turns: Turn[] }

const parse = (text: string): Turn[] => (text.match(/[URFDLB][2']?/g) ?? []) as Turn[]

/** Several different routes. Every one is checked against our own cube before it is offered. */
export function shortRoutes(cube: CubeState): Turn[][] {
  const problem = cubeProblem(cube)
  if (problem) throw new Error(`not a solvable cube: ${problem}`)
  if (isSolved(cube)) return [[]]
  const found = new Map<string, Turn[]>()
  const until = Date.now() + ENOUGH_MS
  for (const depth of [MAX_TURNS, 20]) {
    for (const [first, last] of FILTERS) {
      if (found.size > 0 && Date.now() > until) break
      const text = new min2phase.Search().solution(cube, depth, PROBES, 0, 0, first, last)
      if (text.startsWith('Error')) continue
      const turns = simplifyTurns(parse(text))
      if (turns.length <= MAX_TURNS && isSolved(turnAll(cube, turns))) found.set(turns.join(' '), turns)
    }
  }
  if (found.size === 0) throw new Error('no short route found')
  return [...found.values()]
}
/** Which axis the route may not begin or end on: the cheap way to get different routes. */
const FILTERS: readonly (readonly [number, number])[] = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]]

/** Turns of the two sides that are awkward in this hold. */
export const awkwardTurns = (turns: readonly Turn[], hold: Hold): number => {
  const held = heldFaces(hold)
  return turns.filter((t) => turnFace(t) === held.F || turnFace(t) === held.B).length
}

/** Among equally good holds the plain one: white up, then yellow up. */
const plainness = (hold: Hold): number => (hold.up === 'U' ? 0 : hold.up === 'D' ? 1 : 2) + (hold.front === 'F' ? 0 : 0.5)

export function chooseRoute(routes: readonly Turn[][], holds: readonly Hold[] = ALL_HOLDS): ShortRoute {
  // A route may be a little longer if it saves the hands more than that.
  const score = (r: ShortRoute) => awkwardTurns(r.turns, r.hold) * 2 + r.turns.length + plainness(r.hold) / 10
  return routes.flatMap((turns) => holds.map((hold): ShortRoute => ({ hold, turns })))
    .reduce((best, r) => (score(r) < score(best) ? r : best))
}

export const shortSolve = (cube: CubeState): ShortRoute => chooseRoute(shortRoutes(cube))
