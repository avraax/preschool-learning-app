/**
 * Six sides, shown in ANY order and ANY way up, back into one cube (cube PRD §4.5) — pure.
 *
 * A side is known by its centre; how it was turned is not known, so all 4⁶ ways are tried and the ones that
 * make a cube that can exist are kept. On a well-mixed cube that is exactly one. A nearly solved cube can
 * give several: then ONE side is asked for again, white up — never guessed.
 */
import { FACES, type Face } from '../../../../config/cube/cubeColors.ts'
import {
  CORNER_SLOTS, EDGE_SLOTS, FACELETS, NORMAL, cubeProblem, heldFaces, slotFacelet, type CubeState, type Vec,
} from '../cubeModel.ts'
import { turnSide, type ReadSide } from './facelets.ts'

export type SideColors = Pick<ReadSide, 'centre' | 'colors'>

/** Which real piece a pair or a trio of colours is, or null: the quick no that makes 4096 tries cheap. */
const EDGE_KEYS = new Set(EDGE_SLOTS.map((s) => [...s].sort().join('')))
const CORNER_KEYS = new Set(CORNER_SLOTS.map((s) => [...s].sort().join('')))
const keyOf = (state: readonly string[], slot: readonly Face[]) => slot.map((f) => state[slotFacelet(slot, f)]).sort().join('')

export function assemble(sides: readonly SideColors[]): CubeState[] {
  const by = new Map(sides.map((s) => [s.centre, s]))
  if (by.size !== 6) return []
  const all = sides.flatMap((s) => s.colors)
  if (FACES.some((c) => all.filter((x) => x === c).length !== 9)) return []
  const turned = FACES.map((c) => [0, 1, 2, 3].map((q) => turnSide(by.get(c)!.colors, q)))
  const state: string[] = Array<string>(54).fill('?')
  const found = new Set<CubeState>()
  // Side by side; a pair of sides that cannot meet ends the branch at once.
  const touching = FACES.map((_, k) => {
    const done = FACES.slice(0, k + 1)
    const ready = (s: readonly Face[]) => s.includes(FACES[k]) && s.every((f) => done.includes(f))
    return { edges: EDGE_SLOTS.filter(ready), corners: CORNER_SLOTS.filter(ready) }
  })
  const place = (k: number): void => {
    if (k === 6) {
      const cube = state.join('')
      if (cubeProblem(cube) === null) found.add(cube)
      return
    }
    for (const side of turned[k]) {
      side.forEach((c, i) => { state[k * 9 + i] = c })
      if (touching[k].edges.every((s) => EDGE_KEYS.has(keyOf(state, s))) && touching[k].corners.every((s) => CORNER_KEYS.has(keyOf(state, s)))) place(k + 1)
    }
  }
  place(0)
  return [...found]
}

/**
 * Cubes are also sold with the colours in other places. Letters are POSITIONS once a cube is put together;
 * `layout` says which colour stands on each, white always up. Null = no arrangement of these sides is a cube.
 */
export type Layout = Readonly<Record<Face, Face>>
export const STANDARD: Layout = { U: 'U', R: 'R', F: 'F', D: 'D', L: 'L', B: 'B' }
export const isStandard = (l: Layout): boolean => FACES.every((f) => l[f] === f)

export function assembleAnyLayout(sides: readonly SideColors[]): { cubes: CubeState[]; layout: Layout } | null {
  const plain = assemble(sides)
  if (plain.length > 0) return { cubes: plain, layout: STANDARD }
  const order = (xs: readonly Face[]): Face[][] => (xs.length < 2 ? [[...xs]] : xs.flatMap((x, i) => order([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])))
  const others = FACES.filter((f) => f !== 'U')
  const seen = new Set<string>()
  for (const down of others) {
    for (const [f, r, b, l] of order(others.filter((x) => x !== down))) {
      // Turning the whole cube round is not a new layout: start each ring at its first colour.
      if (f !== others.filter((x) => x !== down)[0]) continue
      const layout: Layout = { U: 'U', D: down, F: f, R: r, B: b, L: l }
      const key = FACES.map((x) => layout[x]).join('')
      if (seen.has(key) || isStandard(layout)) continue
      seen.add(key)
      const place = Object.fromEntries(FACES.map((p) => [layout[p], p])) as Record<Face, Face>
      const cubes = assemble(sides.map((s) => ({ centre: place[s.centre], colors: s.colors.map((c) => place[c]) })))
      if (cubes.length > 0) return { cubes, layout }
    }
  }
  return null
}

// ── Asking for one side again ───────────────────────────────────────────────────────────────────────

/** The nine places of a side, in the order the camera reads them when `up` points up. */
export function placesWithUp(side: Face, up: Face): number[] {
  const n = NORMAL[side], u = NORMAL[up]
  const right = NORMAL[heldFaces({ up, front: side }).R]
  return Array.from({ length: 9 }, (_, i) => {
    const x = (i % 3) - 1, y = 1 - Math.floor(i / 3)
    const pos = [0, 1, 2].map((d) => n[d] + right[d] * x + u[d] * y) as unknown as Vec
    return FACELETS.find((f) => f.face === side && f.pos.every((v, d) => v === pos[d]))!.index
  })
}
/** A side as the camera sees it when `up` points up. */
export const sideWithUp = (cube: CubeState, side: Face, up: Face): Face[] => placesWithUp(side, up).map((i) => cube[i] as Face)

/** Which way up each side is asked for: white, and green for the white and the yellow side. */
export const upFor = (side: Face): Face => (side === 'U' || side === 'D' ? 'F' : 'U')

/** The side that tells these cubes apart best. */
export function sideToAsk(cubes: readonly CubeState[]): Face {
  const kinds = (side: Face) => new Set(cubes.map((c) => sideWithUp(c, side, upFor(side)).join(''))).size
  // The four round the middle first: "med hvid opad" is the easier thing to ask.
  return (['F', 'R', 'B', 'L', 'D', 'U'] as Face[]).reduce((best, s) => (kinds(s) > kinds(best) ? s : best))
}

/** Keep the cubes that look like this from there. */
export const narrow = (cubes: readonly CubeState[], side: Face, seen: readonly Face[]): CubeState[] =>
  cubes.filter((c) => sideWithUp(c, side, upFor(side)).join('') === seen.join(''))
