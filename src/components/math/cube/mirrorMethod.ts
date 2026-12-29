/**
 * The method, as it is SEEN (PRD 02 §4.1) — pure.
 *
 * The child looks at the screen, and the picture there is a mirror. A trick given to the real cube as `R U R' U'` is seen
 * as `L' U' L U`, with the wrong hand: it would be learnt backwards, and fail the first time without the app. So the method
 * is solved for the cube IN THE MIRROR, and its turns are given back for the real one. What is seen on the screen is then the
 * ordinary right-hand trick, the same picture the child has when looking straight at the cube without the app.
 *
 * Never mirror the picture that is READ (games-cube.md): this mirrors a cube that is known.
 */
import type { Face } from '../../../config/cube/cubeColors.ts'
import { FACELETS, faceletAt, makeTurn, turnFace, turnQuarters, type CubeState, type Hold, type Turn, type Vec } from './cubeModel.ts'
import type { MethodStep } from './methodSolver.ts'

const across = ([x, y, z]: Vec): Vec => [x === 0 ? 0 : -x, y, z]
/** Red is where orange was: the colours of a mirrored cube change places with the sides, or it is no cube. */
export const mirrorFace = (f: Face): Face => (f === 'R' ? 'L' : f === 'L' ? 'R' : f)
/** Where each sticker is in the mirror. Its own reverse. */
export const MIRRORED: readonly number[] = FACELETS.map((f) => faceletAt(across(f.pos), across(f.normal)))

/** All of these are their own reverse. */
export const mirrorCube = (cube: CubeState): CubeState => MIRRORED.map((i) => mirrorFace(cube[i] as Face)).join('')
export const mirrorTurn = (t: Turn): Turn => makeTurn(mirrorFace(turnFace(t)), (4 - turnQuarters(t)) as 1 | 2 | 3)
export const mirrorHold = ({ up, front }: Hold): Hold => ({ up: mirrorFace(up), front: mirrorFace(front) })
export const mirrorStep = (s: MethodStep): MethodStep => ({ ...s, hold: mirrorHold(s.hold), turns: s.turns.map(mirrorTurn) })
