/**
 * The child's own cube, pure (cube PRD D7, D10, §4.3): stickers filled in one side at a time, checked, and
 * then taken home by a list of turns — the short route, or the method one stage at a time.
 *
 * A PAINTED cube is 54 colours by PLACE, held white up and green in front, `?` where nothing is known yet.
 * The real cube is never seen in Knap mode, so the screen always shows how it SHOULD look.
 */
import { FACES, type Face } from '../../../config/cube/cubeColors.ts'
import type { OwnSave } from '../../../services/cubeSession.ts'
import {
  ALL_HOLDS, ALL_TURNS, CORNER_SLOTS, EDGE_SLOTS, FACELETS, SOLVED, colorsIn, cubeProblem, isSolved, isValidCube, slotFacelet, turnAll, turnCube, turnFace,
  type CubeState, type Hold, type Turn,
} from './cubeModel.ts'
import { viewShowing } from './cubeView.ts'
import { guideStage, type PlanTurn } from './lessons.ts'
import { currentStage, type Stage } from './methodSolver.ts'
import { STANDARD, assembleAnyLayout, type Layout } from './scan/assemble.ts'
import type { ShortRoute } from './shortSolve.ts'

// ── Filling it in ───────────────────────────────────────────────────────────────────────────────────

export type Painted = string
export const BLANK: Painted = FACES.map((f) => `????${f}????`).join('')

const isCentre = (index: number) => index % 9 === 4
export const sideOf = (index: number): Face => FACES[Math.floor(index / 9)]
/** Round the middle in one direction, then the bottom: the cube turns one quarter between most sides. */
export const SIDE_ORDER: readonly Face[] = ['U', 'F', 'R', 'B', 'L', 'D']

/** A centre is the name of its side and is never painted over. */
export const paintSticker = (p: Painted, index: number, color: Face): Painted =>
  isCentre(index) ? p : p.slice(0, index) + color + p.slice(index + 1)

const cellsOf = (p: Painted, side: Face) => p.slice(FACES.indexOf(side) * 9, FACES.indexOf(side) * 9 + 9)
export const sideFull = (p: Painted, side: Face): boolean => !cellsOf(p, side).includes('?')
export const countOf = (p: Painted, color: Face): number => [...p].filter((c) => c === color).length
/** The next side with something missing, going round from `from`; null when nothing is. */
export function nextOpenSide(p: Painted, from: Face): Face | null {
  const at = SIDE_ORDER.indexOf(from)
  return SIDE_ORDER.map((_, i) => SIDE_ORDER[(at + i) % 6]).find((s) => !sideFull(p, s)) ?? null
}

export type Reading =
  | { ok: true; cube: CubeState; layout: Layout }
  /** `missing` a sticker; not `nine` of each; `odd` pieces no cube has; `apart`: every piece is real, but it cannot be solved. */
  | { ok: false; why: 'missing' | 'nine' | 'odd' | 'apart' | 'solved'; marks: ReadonlySet<number> }

const no = (why: 'missing' | 'nine' | 'odd' | 'apart' | 'solved', marks: Iterable<number> = []): Reading => ({ ok: false, why, marks: new Set(marks) })

export function readPainted(p: Painted): Reading {
  const holes = FACELETS.filter((f) => p[f.index] === '?').map((f) => f.index)
  if (holes.length) return no('missing', holes)
  if (FACES.some((c) => countOf(p, c) !== 9)) return no('nine')
  const problem = cubeProblem(p)
  if (problem === null) return isSolved(p) ? no('solved') : { ok: true, cube: p, layout: STANDARD }
  // A side filled in the wrong way up, or a cube sold with the colours in other places (then the hold that
  // was asked for may not even exist): put the sides together by their centres, any way up, like the scan.
  const sides = FACES.map((f) => ({ centre: cellsOf(p, f)[4] as Face, colors: [...cellsOf(p, f)] as Face[] }))
  const got = assembleAnyLayout(sides)
  if (got) {
    // Several cubes fit a nearly solved one: the one with most sides the way they were asked for.
    const asked = (cube: CubeState) => FACES.filter((f) => cellsOf(inColors(cube, got.layout), f) === sides.find((s) => s.centre === got.layout[f])!.colors.join('')).length
    const [first, second] = got.cubes.map((cube) => ({ cube, n: asked(cube) })).sort((a, b) => b.n - a.n)
    if (!second || first.n > second.n) return isSolved(first.cube) ? no('solved') : { ok: true, cube: first.cube, layout: got.layout }
  }
  const odd = oddStickers(p)
  return odd.size ? no('odd', odd) : no('apart')
}

/** Stickers of pieces no cube has, or that this one has twice. */
function oddStickers(p: Painted): Set<number> {
  const marks = new Set<number>()
  for (const slots of [EDGE_SLOTS, CORNER_SLOTS]) {
    const key = (colors: readonly string[]) => [...colors].sort().join('')
    const real = new Set(slots.map(key))
    const met = new Map<string, number>()
    slots.forEach((s) => { const k = key(colorsIn(p, s)); met.set(k, (met.get(k) ?? 0) + 1) })
    for (const s of slots) {
      const k = key(colorsIn(p, s))
      if (!real.has(k) || met.get(k)! > 1) s.forEach((f) => marks.add(slotFacelet(s, f)))
    }
  }
  return marks
}

/** The colours to show for a cube of places. */
export const inColors = (cube: CubeState, layout: Layout): string => [...cube].map((c) => layout[c as Face] ?? c).join('')

// ── Taking it home ──────────────────────────────────────────────────────────────────────────────────

export interface OwnRun {
  kind: 'solve' | 'learn'
  /** The cube before the first turn of `plan`. */
  start: CubeState
  layout: Layout
  plan: PlanTurn[]
  /** Lær den: the stage being taught. */
  stage?: Stage
  /** Off for a cube that was nearly done when it was shown: celebrated, not paid. */
  pays: boolean
}

/** Fewer turns from done than this earns nothing (else one turn back and forth would be a job). */
export const MIN_PAID_TURNS = 4

/** At least that far from done? Two turns from here never meet one turn from a whole cube. */
export function isMixed(cube: CubeState): boolean {
  const ring = (from: ReadonlySet<CubeState>) => new Set([...from, ...[...from].flatMap((c) => ALL_TURNS.map((t) => turnCube(c, t)))])
  const near = ring(new Set([SOLVED]))
  return ![...ring(ring(new Set([cube])))].some((c) => near.has(c))
}

export function solveRun(cube: CubeState, route: ShortRoute, layout: Layout, pays: boolean): OwnRun {
  let view = viewShowing(route.hold, [])
  const plan = route.turns.map((turn): PlanTurn => {
    view = viewShowing(route.hold, [turnFace(turn)], view)
    return { turn, hold: route.hold, view }
  })
  return { kind: 'solve', start: cube, layout, plan, pays }
}

/** The stage this cube is at now, or null when it is done. */
export function learnRun(cube: CubeState, pays: boolean): OwnRun | null {
  const stage = currentStage(cube)
  return stage ? { kind: 'learn', start: cube, layout: STANDARD, stage, plan: guideStage(cube, stage).plan, pays } : null
}

export const cubeAt = (run: OwnRun, at: number): CubeState => turnAll(run.start, run.plan.slice(0, at).map((p) => p.turn))

export const saveOf = (run: OwnRun, at: number): OwnSave => ({
  kind: run.kind, start: run.start, at, pays: run.pays,
  layout: FACES.map((f) => run.layout[f]).join(''),
  ...(run.kind === 'solve' ? { hold: `${run.plan[0]?.hold.up ?? 'U'}${run.plan[0]?.hold.front ?? 'F'}`, turns: run.plan.map((p) => p.turn).join(' ') } : {}),
})

/** Yesterday's cube, or null for anything that no longer makes sense. */
export function resumeRun(save: OwnSave | null): { run: OwnRun; at: number } | null {
  if (!save || !isValidCube(save.start) || isSolved(save.start)) return null
  if ([...save.layout].sort().join('') !== [...FACES].sort().join('')) return null
  const layout = Object.fromEntries(FACES.map((f, i) => [f, save.layout[i]])) as unknown as Layout
  let run: OwnRun | null
  if (save.kind === 'learn') run = learnRun(save.start, save.pays)
  else {
    const turns = (save.turns ?? '').split(' ').filter((t) => /^[URFDLB][2']?$/.test(t)) as Turn[]
    const hold = { up: save.hold?.[0], front: save.hold?.[1] } as Hold
    if (!FACES.includes(hold.up) || !FACES.includes(hold.front) || !ALL_HOLDS.some((h) => h.up === hold.up && h.front === hold.front) || !isSolved(turnAll(save.start, turns))) return null
    run = solveRun(save.start, { hold, turns }, layout, save.pays)
  }
  return run && save.at >= 0 && save.at < run.plan.length ? { run, at: save.at } : null
}
