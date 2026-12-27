/**
 * How the cube is looked at, and where its arrows go — pure, so the promise "the side being taught is on
 * screen" is a test and not a screenshot.
 *
 * A pose is a HOLD (which colour is up, which faces the child) seen from a VIEW: a camera a little to one
 * side and a little above or below. The hold is what the voice talks about; the view only has to show it.
 */
import type { Face } from '../../../config/cube/cubeColors.ts'
import { NORMAL, cross, heldFaces, rotateCw, type Hold, type Vec } from './cubeModel.ts'

/** Degrees: `az` > 0 looks from the right, `el` > 0 from above. */
export interface View { az: number; el: number }

export const HOME_VIEW: View = { az: 36, el: 28 }
/** In the order they are preferred: stay home, look round the left, look under, look behind. */
export const VIEWS: readonly View[] = [
  HOME_VIEW, { az: -36, el: 28 }, { az: 36, el: -30 }, { az: -36, el: -30 }, { az: 142, el: 28 }, { az: -142, el: 28 },
]

/** From the cube's middle to the eye, in HELD directions (x right, y up, z to the child). */
export const eyeOf = ({ az, el }: View): Vec => {
  const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180
  return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]
}

/** How squarely a held side is seen: 1 straight on, 0 edge-on, negative = hidden. */
export const facing = (view: View, slot: Face): number => {
  const eye = eyeOf(view), n = NORMAL[slot]
  return eye[0] * n[0] + eye[1] * n[1] + eye[2] * n[2]
}
/** Below this a side is a sliver no child can read an arrow on. */
export const SEEN = 0.3

/** Which held slot a coloured side sits in. */
export const slotOf = (hold: Hold, side: Face): Face => {
  const held = heldFaces(hold)
  return (Object.keys(held) as Face[]).find((slot) => held[slot] === side)!
}

/** The first view that shows every one of these coloured sides (else the one showing most of them);
 *  `prefer` is kept when it is as good, so the cube does not swing about for nothing. */
export function viewShowing(hold: Hold, sides: readonly Face[], prefer: View = HOME_VIEW): View {
  const slots = [...new Set(sides)].map((s) => slotOf(hold, s))
  const score = (v: View) => slots.filter((s) => facing(v, s) >= SEEN).length
  return VIEWS.reduce((best, v) => (score(v) > score(best) ? v : best), prefer)
}

// ── Arrows ──────────────────────────────────────────────────────────────────────────────────────────

/** The arrow lies just above the stickers (they are at 1.5), round the middle of its side. `notch`: how far the head sweeps back. */
const RIBBON = { height: 1.52, radius: 1, half: 0.125, head: 0.32, headDeg: 33, notch: 0.18 }
/**
 * Degrees round the side, 0 = `top`. The one to follow is centred on the top, and a half turn goes twice as
 * far round. The two to choose from have a half each, so neither lies on the other.
 */
const SWEEP = {
  hint: { 1: [-66, 66], 2: [-126, 126], 3: [66, -66] },
  choice: { 1: [24, 156], 2: [-126, 126], 3: [-24, -156] },
} as const
export type ArrowKind = keyof typeof SWEEP

export interface Ribbon {
  /** Along its middle, tail to tip. */
  line: Vec[]
  /** All the way round it. */
  edge: Vec[]
  /** The side's own middle, and one step along its two directions. */
  plane: readonly [Vec, Vec, Vec]
  /** In those two directions: from where it is nothing to where it is whole. The tail fades in. */
  fade: readonly [number, number, number, number]
}

/**
 * A flat curved arrow LYING on a side, in cube space: projected, it leans and narrows as the side does.
 * `top` is the tangent that reads as "up" on screen now. `part`: how much of the way it has grown.
 */
export function ribbon(side: Face, quarters: 1 | 2 | 3, top: Vec, kind: ArrowKind, part = 1): Ribbon {
  const n = NORMAL[side], s = rotateCw(top, n)
  const [from, to] = SWEEP[kind][quarters]
  const { height, radius, half, head, headDeg, notch } = RIBBON
  const length = Math.abs(to - from) * part, way = Math.sign(to - from)
  const at = (x: number, y: number): Vec => [0, 1, 2].map((i) => n[i] * height + s[i] * x + top[i] * y) as unknown as Vec
  const point = (along: number, r: number): Vec => {
    const a = ((from + way * along) * Math.PI) / 180
    return at(Math.sin(a) * r, Math.cos(a) * r)
  }
  const steps = (first: number, last: number, count: number) => Array.from({ length: count + 1 }, (_, i) => first + ((last - first) * i) / count)
  const body = steps(0, length - headDeg * (1 - notch), 28).map((a) => [a, half])
  const tip = steps(length - headDeg, length, 8).map((a) => [a, (head * (length - a)) / headDeg])
  const outline = [...body, ...tip]
  // Fading along a slanted line: every part of the arc lies further on than the part before it.
  const f = (from * Math.PI) / 180, x = Math.sin(f), y = Math.cos(f)
  const [dx, dy] = quarters === 2 ? [0.9, 0.6] : [0.75, 0.45]
  const turned = kind === 'choice' ? f + (way * 66 * Math.PI) / 180 : 0
  const fx = way * dx * Math.cos(turned) + dy * Math.sin(turned), fy = dy * Math.cos(turned) - way * dx * Math.sin(turned)
  return {
    line: steps(0, length, 16).map((a) => point(a, radius)),
    edge: [...outline.map(([a, w]) => point(a, radius + w)), ...outline.reverse().map(([a, w]) => point(a, radius - w))],
    plane: [at(0, 0), at(1, 0), at(0, 1)],
    fade: [x, y, x + fx, y + fy],
  }
}

/** A straight arrow lying on the side `on`, along the row that goes with `turning`, the way that row moves. */
const BAND = { half: 0.14, head: 0.36, headLength: 0.62, reach: { 1: 1.15, 2: 1.45, 3: 1.15 } } as const
export function band(on: Face, turning: Face, quarters: 1 | 2 | 3, part = 1): Vec[] {
  const m = NORMAL[on], n = NORMAL[turning], c = cross(m, n), way = quarters === 3 ? -1 : 1
  const { half, head, headLength, reach } = BAND
  const from = -reach[quarters], to = from + 2 * reach[quarters] * part, neck = to - headLength
  return ([[from, half], [neck, half], [neck - 0.08, head], [to, 0], [neck - 0.08, -head], [neck, -half], [from, -half]] as const)
    .map(([along, across]) => [0, 1, 2].map((i) => m[i] * RIBBON.height + n[i] * (1 + across) + c[i] * way * along) as unknown as Vec)
}

/** The four directions along a side. */
export const tangentsOf = (side: Face): Vec[] =>
  (Object.values(NORMAL) as Vec[]).filter((v) => v[0] * NORMAL[side][0] + v[1] * NORMAL[side][1] + v[2] * NORMAL[side][2] === 0)

// ── Dragging a row ──────────────────────────────────────────────────────────────────────────────────

export interface DragRow {
  side: Face
  /** +1 when pulling along the drag direction turns `side` clockwise. */
  sign: 1 | -1
}

/**
 * Pulling a sticker at `pos` on `face` along the cube direction `along`: which side turns, and which way.
 * Null for a middle row — it has no side of its own, and turning it would move the centres.
 */
export function dragRow(pos: Vec, face: Face, along: Vec): DragRow | null {
  const axis = cross(NORMAL[face], along)
  const layer = pos[0] * axis[0] + pos[1] * axis[1] + pos[2] * axis[2]
  if (layer === 0) return null
  const side = (Object.keys(NORMAL) as Face[]).find((f) => NORMAL[f].every((v, i) => v === axis[i] * layer))!
  // Right-handed about `axis` moves the sticker along; clockwise from outside is LEFT-handed about the normal.
  return { side, sign: layer > 0 ? -1 : 1 }
}
