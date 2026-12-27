/** When a solved cube of the child's own is a job done (cube PRD D10) — pure. */
import { ALL_TURNS, SOLVED, turnCube, type CubeState } from './cubeModel.ts'

/**
 * At least four turns from done? Fewer earn nothing, or one turn back and forth would be a job. Two turns from here never
 * meet one turn from a whole cube.
 */
export function isMixed(cube: CubeState): boolean {
  const ring = (from: ReadonlySet<CubeState>) => new Set([...from, ...[...from].flatMap((c) => ALL_TURNS.map((t) => turnCube(c, t)))])
  const near = ring(new Set([SOLVED]))
  return ![...ring(ring(new Set([cube])))].some((c) => near.has(c))
}
