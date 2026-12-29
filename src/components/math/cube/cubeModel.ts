/**
 * The cube, as a pure value. `CubeState` is 54 letters in URFDLB order — each letter the colour (= the
 * centre) that sticker belongs to — and everything that draws, teaches or scans a cube agrees through it.
 *
 * Every permutation is DERIVED from geometry (a sticker is a position plus a normal, a turn rotates
 * both), so there is no hand-typed turn table to get wrong, and the 3D scene can use the same positions.
 *
 * Axes: x right, y up, z towards the child. Centres never move: the cube is always described white-up,
 * green-front, and how it is HELD is a separate `Hold` that maps "the right side" to a colour.
 */
import { FACES, OPPOSITE, type Face } from '../../../config/cube/cubeColors.ts'

export type CubeState = string
export type Vec = readonly [number, number, number]
/** `R` = a quarter turn clockwise seen from outside that side, `R'` the other way, `R2` a half. */
export type Turn = `${Face}${'' | '2' | "'"}`

export const NORMAL: Readonly<Record<Face, Vec>> = {
  U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1],
}

export interface Facelet { index: number; face: Face; pos: Vec; normal: Vec }

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0],
]
const add = (...vs: Vec[]): Vec => [
  vs.reduce((s, v) => s + v[0], 0), vs.reduce((s, v) => s + v[1], 0), vs.reduce((s, v) => s + v[2], 0),
]
const scale = (v: Vec, k: number): Vec => [v[0] * k, v[1] * k, v[2] * k]
// `+ 0` turns -0 into 0, so the key of a position never depends on how it was reached.
const keyOf = (pos: Vec, normal: Vec) => [...pos, ...normal].map((n) => n + 0).join()

/** Reading direction of each side in the 54-string: which way columns and rows run. */
const READ: Readonly<Record<Face, { col: Vec; row: Vec }>> = {
  U: { col: [1, 0, 0], row: [0, 0, 1] },
  R: { col: [0, 0, -1], row: [0, -1, 0] },
  F: { col: [1, 0, 0], row: [0, -1, 0] },
  D: { col: [1, 0, 0], row: [0, 0, -1] },
  L: { col: [0, 0, 1], row: [0, -1, 0] },
  B: { col: [-1, 0, 0], row: [0, -1, 0] },
}

/** The two directions a side's rows run in. */
export const tangentPair = (side: Face): [Vec, Vec] => [READ[side].col, READ[side].row]

export const FACELETS: readonly Facelet[] = FACES.flatMap((face, f) =>
  Array.from({ length: 9 }, (_, i) => ({
    index: f * 9 + i,
    face,
    normal: NORMAL[face],
    pos: add(NORMAL[face], scale(READ[face].col, (i % 3) - 1), scale(READ[face].row, Math.floor(i / 3) - 1)),
  })))

const INDEX_AT = new Map(FACELETS.map((f) => [keyOf(f.pos, f.normal), f.index]))

/** The sticker at a position, looking along a normal; -1 when there is none. */
export const faceletAt = (pos: Vec, normal: Vec): number => INDEX_AT.get(keyOf(pos, normal)) ?? -1

/** A quarter turn clockwise, seen from outside the side with outward normal `n`. */
export const rotateCw = (v: Vec, n: Vec): Vec => add(scale(n, dot(n, v)), cross(v, n))

const compose = (a: readonly number[], b: readonly number[]) => a.map((i) => b[i])

/** `PERM[turn][to] = from`. */
const PERM = {} as Record<Turn, readonly number[]>
for (const face of FACES) {
  const n = NORMAL[face]
  const quarter = FACELETS.map((f) => f.index)
  for (const f of FACELETS) {
    if (dot(f.pos, n) === 1) quarter[faceletAt(rotateCw(f.pos, n), rotateCw(f.normal, n))] = f.index
  }
  const half = compose(quarter, quarter)
  PERM[face] = quarter
  PERM[`${face}2`] = half
  PERM[`${face}'`] = compose(half, quarter)
}

export const ALL_TURNS: readonly Turn[] = FACES.flatMap((f): Turn[] => [f, `${f}'`, `${f}2`])

export const SOLVED: CubeState = FACES.map((f) => f.repeat(9)).join('')

export function turnCube(state: CubeState, turn: Turn): CubeState {
  let out = ''
  for (const from of PERM[turn]) out += state[from]
  return out
}

export const turnAll = (state: CubeState, turns: readonly Turn[]): CubeState => turns.reduce(turnCube, state)

/** Every side one colour — never "the scripted turns were done": the child may find another way. */
export const isSolved = (state: CubeState): boolean => state === SOLVED

// ── Turns ───────────────────────────────────────────────────────────────────────────────────────────

export const turnFace = (turn: Turn): Face => turn[0] as Face
/** Clockwise quarters: 1, 2 or 3. */
export const turnQuarters = (turn: Turn): 1 | 2 | 3 => (turn[1] === '2' ? 2 : turn[1] === "'" ? 3 : 1)
export const makeTurn = (face: Face, quarters: 1 | 2 | 3): Turn =>
  quarters === 1 ? face : quarters === 2 ? `${face}2` : `${face}'`
export const invertTurn = (turn: Turn): Turn =>
  makeTurn(turnFace(turn), (4 - turnQuarters(turn)) as 1 | 2 | 3)

/** Every half turn as two quarters: one arrow each. */
export const quartersOf = (turns: readonly Turn[]): Turn[] =>
  turns.flatMap((t) => (turnQuarters(t) === 2 ? [makeTurn(turnFace(t), 1), makeTurn(turnFace(t), 1)] : [t]))

/**
 * The same result in fewer turns: neighbours on one side merge, and a pair of OPPOSITE sides commutes,
 * so `R L R'` is just `L`.
 */
export function simplifyTurns(turns: readonly Turn[]): Turn[] {
  const out: Turn[] = []
  for (const turn of turns) {
    let at = out.length - 1
    while (at >= 0 && turnFace(out[at]) === OPPOSITE[turnFace(turn)]) at--
    if (at >= 0 && turnFace(out[at]) === turnFace(turn)) {
      const quarters = (turnQuarters(out[at]) + turnQuarters(turn)) % 4
      if (quarters === 0) out.splice(at, 1)
      else out[at] = makeTurn(turnFace(turn), quarters as 1 | 2 | 3)
    } else out.push(turn)
  }
  return out
}

/** The way back from the child's OWN history — not from the turns a lesson scripted. */
export const undoPath = (history: readonly Turn[]): Turn[] =>
  simplifyTurns(history.map(invertTurn).reverse())

/** Random turns that never waste one: no side twice running, and an opposite pair at most once each. */
export function scrambleTurns(count: number, rng: () => number = Math.random, faces: readonly Face[] = FACES): Turn[] {
  const out: Turn[] = []
  while (out.length < count) {
    const last = out.length > 0 ? turnFace(out[out.length - 1]) : null
    const before = out.length > 1 ? turnFace(out[out.length - 2]) : null
    const allowed = faces.filter((f) => f !== last && !(last && f === before && OPPOSITE[f] === last))
    const face = allowed[Math.floor(rng() * allowed.length)]
    out.push(makeTurn(face, (1 + Math.floor(rng() * 3)) as 1 | 2 | 3))
  }
  return out
}

// ── Holding the cube ────────────────────────────────────────────────────────────────────────────────

/** Which colour points up and which one faces the child. */
export interface Hold { up: Face; front: Face }

const faceOfNormal = (n: Vec): Face => FACES.find((f) => dot(NORMAL[f], n) === 1)!

/** For a hold: which real (colour) side sits up, right, in front, down, left, behind. */
export function heldFaces({ up, front }: Hold): Record<Face, Face> {
  if (dot(NORMAL[up], NORMAL[front]) !== 0) throw new Error(`impossible hold: ${up} up, ${front} front`)
  const right = faceOfNormal(cross(NORMAL[up], NORMAL[front]))
  return { U: up, R: right, F: front, D: OPPOSITE[up], L: OPPOSITE[right], B: OPPOSITE[front] }
}

/** All 24 ways to hold a cube. */
export const ALL_HOLDS: readonly Hold[] = FACES.flatMap((up) =>
  FACES.filter((front) => front !== up && front !== OPPOSITE[up]).map((front) => ({ up, front })))

/** The four holds with one colour up, each a quarter further round. */
export const holdsWithUp = (up: Face): Hold[] => ALL_HOLDS.filter((h) => h.up === up)

/** A trick is written as the hands feel it (`R` = the right side); this makes it a turn of a colour. */
export function turnsInHold(turns: readonly Turn[], hold: Hold): Turn[] {
  const held = heldFaces(hold)
  return turns.map((t) => makeTurn(held[turnFace(t)], turnQuarters(t)))
}

// ── Pieces ──────────────────────────────────────────────────────────────────────────────────────────

/** A place on the cube, named by the sides it touches: `UF` an edge, `URF` a corner (clockwise). */
export const EDGE_SLOTS: readonly (readonly Face[])[] = [
  'UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR',
].map((s) => s.split('') as Face[])
export const CORNER_SLOTS: readonly (readonly Face[])[] = [
  'URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB',
].map((s) => s.split('') as Face[])

const posOf = (slot: readonly Face[]): Vec => add(...slot.map((f) => NORMAL[f]))

/** The sticker of `slot` that looks out on `side`. */
export const slotFacelet = (slot: readonly Face[], side: Face): number => faceletAt(posOf(slot), NORMAL[side])

/** The colours in a slot, in the slot's own side order. Equal to the slot itself = right place, right way. */
export const colorsIn = (state: CubeState, slot: readonly Face[]): Face[] =>
  slot.map((side) => state[slotFacelet(slot, side)] as Face)

const sameSet = (a: readonly Face[], b: readonly Face[]) => a.length === b.length && a.every((x) => b.includes(x))

/** Where the piece with these colours is now. */
export function findPiece(state: CubeState, colors: readonly Face[]): readonly Face[] {
  const slots = colors.length === 2 ? EDGE_SLOTS : CORNER_SLOTS
  const found = slots.find((slot) => sameSet(colorsIn(state, slot), colors))
  if (!found) throw new Error(`no piece ${colors.join('')} on this cube`)
  return found
}

export const isPlaced = (state: CubeState, slot: readonly Face[]): boolean => sameSet(colorsIn(state, slot), slot)
export const isHome = (state: CubeState, slot: readonly Face[]): boolean =>
  colorsIn(state, slot).every((c, i) => c === slot[i])

// ── Validity ────────────────────────────────────────────────────────────────────────────────────────

export type CubeProblem = 'shape' | 'centres' | 'count' | 'pieces' | 'twist' | 'flip' | 'parity'

const isOdd = (perm: readonly number[]) => {
  let swaps = 0
  for (let i = 0; i < perm.length; i++) for (let j = 0; j < i; j++) if (perm[j] > perm[i]) swaps++
  return swaps % 2 === 1
}

/** Why no sequence of turns can solve this cube, or null when one can. */
export function cubeProblem(state: CubeState): CubeProblem | null {
  if (state.length !== 54 || [...state].some((c) => !FACES.includes(c as Face))) return 'shape'
  if (FACES.some((f, i) => state[i * 9 + 4] !== f)) return 'centres'
  if (FACES.some((f) => [...state].filter((c) => c === f).length !== 9)) return 'count'

  const cornerPerm: number[] = []
  let twist = 0
  for (const slot of CORNER_SLOTS) {
    const colors = colorsIn(state, slot)
    // The white/yellow sticker's place tells the twist; the other two must follow CLOCKWISE, which is
    // what rejects a mirrored corner — same three colours, impossible piece.
    const t = colors.findIndex((c) => c === 'U' || c === 'D')
    const home = t < 0 ? -1 : CORNER_SLOTS.findIndex((s) => s.every((f, i) => f === colors[(t + i) % 3]))
    if (home < 0) return 'pieces'
    cornerPerm.push(home)
    twist += t
  }
  const edgePerm: number[] = []
  let flip = 0
  for (const slot of EDGE_SLOTS) {
    const colors = colorsIn(state, slot)
    const home = EDGE_SLOTS.findIndex((s) => sameSet(s, colors))
    if (home < 0) return 'pieces'
    edgePerm.push(home)
    if (EDGE_SLOTS[home][0] !== colors[0]) flip++
  }
  if (new Set(cornerPerm).size !== 8 || new Set(edgePerm).size !== 12) return 'pieces'
  if (twist % 3 !== 0) return 'twist'
  if (flip % 2 !== 0) return 'flip'
  if (isOdd(cornerPerm) !== isOdd(edgePerm)) return 'parity'
  return null
}

export const isValidCube = (state: CubeState): boolean => cubeProblem(state) === null
