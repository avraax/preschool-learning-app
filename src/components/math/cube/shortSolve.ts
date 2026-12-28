/**
 * The short way home for a real cube (cube PRD §4.3, §4.6): `min2phase.js` finds routes of ≤ 22 turns, and
 * this picks the one that is easiest to be shown.
 *
 * A cube is held with one side to the camera, and a turn of that side, or of the one behind it, cannot be seen: the
 * whole cube has to come round first. So the best of several routes has few turns of one pair of opposite sides.
 *
 * Slow the first time (tables): run it through `shortSolve.worker.ts`.
 */
import min2phase from 'min2phase.js'
import { cubeProblem, isSolved, simplifyTurns, turnAll, turnFace, type CubeState, type Turn } from './cubeModel.ts'

export const MAX_TURNS = 22
/** Search effort: bounded, so no cube can hang the worker. The first route has to be found; a nicer one only if it is quick. */
const PROBES = 20000, QUICK = 1500
/** A child is waiting: with one good route in hand, stop looking for nicer ones after this. */
const ENOUGH_MS = 1500

const parse = (text: string): Turn[] => (text.match(/[URFDLB][2']?/g) ?? []) as Turn[]

/** Several different routes. Every one is checked against our own cube before it is offered. */
export function shortRoutes(cube: CubeState, now: () => number = Date.now): Turn[][] {
  const problem = cubeProblem(cube)
  if (problem) throw new Error(`not a solvable cube: ${problem}`)
  if (isSolved(cube)) return [[]]
  const found = new Map<string, Turn[]>()
  let shortest = MAX_TURNS + 1
  const search = (depth: number, probes: number, [first, last]: readonly [number, number]): void => {
    const text = new min2phase.Search().solution(cube, depth, probes, 0, 0, first, last)
    if (text.startsWith('Error')) return
    const turns = simplifyTurns(parse(text))
    if (turns.length > MAX_TURNS || !isSolved(turnAll(cube, turns))) return
    found.set(turns.join(' '), turns)
    shortest = Math.min(shortest, turns.length)
  }
  for (const f of FILTERS) { search(MAX_TURNS, PROBES, f); if (found.size) break }
  if (found.size === 0) throw new Error('no short route found')
  // The clock starts here: the first search also makes the tables.
  const until = now() + ENOUGH_MS
  for (const f of FILTERS) { if (now() > until) break; search(20, QUICK, f) }
  // Then always one turn shorter than the best so far. Without this a cube mixed by 12 turns got 31 arrows on a busy machine.
  for (let was = 0; was !== shortest && shortest > 1;) {
    was = shortest
    for (const f of FILTERS) { if (now() > until) return [...found.values()]; search(was - 1, QUICK, f); if (shortest < was) break }
  }
  return [...found.values()]
}
/** Which axis the route may not begin or end on: the cheap way to get different routes. */
const FILTERS: readonly (readonly [number, number])[] = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]]

/** Turns of the pair of opposite sides that is turned least: those the child has to bring the whole cube round for. */
export const awkwardTurns = (turns: readonly Turn[]): number =>
  Math.min(...['FB', 'RL', 'UD'].map((pair) => turns.filter((t) => pair.includes(turnFace(t))).length))

export function chooseRoute(routes: readonly Turn[][]): Turn[] {
  // Counted in quarters, as the child counts them. It may be a little longer if it saves the hands more than that.
  const score = (r: readonly Turn[]) => awkwardTurns(r) + r.reduce((n, t) => n + (t[1] === '2' ? 2 : 1), 0)
  return routes.reduce((best, r) => (score(r) < score(best) ? r : best))
}

export const shortSolve = (cube: CubeState): Turn[] => chooseRoute(shortRoutes(cube))
