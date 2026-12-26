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

/** The arrow floats this far from the middle (a side's stickers are at 1.5) with this radius. */
const ARC_HEIGHT = 1.62
const ARC_RADIUS = 1.06

/**
 * Points along a curved arrow on a side, in cube space. `top` is the tangent that reads as "up" on screen
 * now; the arrow starts just beside it and runs clockwise for `quarters` 1, further for 2, back for 3.
 */
export function arcPoints(side: Face, quarters: 1 | 2 | 3, top: Vec, steps = 18): Vec[] {
  const n = NORMAL[side]
  const s = rotateCw(top, n)
  const [from, to] = quarters === 1 ? [8, 128] : quarters === 2 ? [8, 218] : [-8, -128]
  return Array.from({ length: steps + 1 }, (_, i): Vec => {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180
    const c = Math.cos(a) * ARC_RADIUS, d = Math.sin(a) * ARC_RADIUS
    return [
      n[0] * ARC_HEIGHT + top[0] * c + s[0] * d,
      n[1] * ARC_HEIGHT + top[1] * c + s[1] * d,
      n[2] * ARC_HEIGHT + top[2] * c + s[2] * d,
    ]
  })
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
