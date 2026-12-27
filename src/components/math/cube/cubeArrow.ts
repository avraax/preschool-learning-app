/**
 * The next turn as one arrow lying on the REAL cube in the camera's picture (cube PRD §4.7) — pure: a pose and a turn
 * in, SVG in the picture's own measure out.
 *
 * It lies on the side the camera sees, and is drawn in the layer that is flipped with the picture, so it always goes the
 * way that row will be seen to go. Nothing else is painted: a second cube over the real one was in the way (owner,
 * 2026-12-27).
 */
import { CUBE_LOOK, FACES, type Face } from '../../../config/cube/cubeColors.ts'
import { NORMAL, cross, turnFace, turnQuarters, type Turn, type Vec } from './cubeModel.ts'
import { band } from './cubeView.ts'
import { placeOf, toPicture, turnBetween, turnBy, type Lens, type Pose } from './scan/cubePose.ts'

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** 1 = the camera sees this side straight on, 0 edge-on, below that it is hidden. */
export function facingOf(pose: Pose, side: Face): number {
  const n = NORMAL[side], p = placeOf(pose, n.map((v) => v * 1.5) as unknown as Vec), m = turnBy(pose.r, n)
  return -dot(m, p) / Math.hypot(...p)
}

// A side that faces the camera, or away from it, turns like a wheel, and one of the two cannot see it. Held a little
// round, the same turn is a row. Two limits, so a shaking hand does not go back and forth: how well the side with the
// arrow has to be seen.
const ROW = 0.3
const ROUND = 0.5
/** Has the whole cube to be turned a little first? `asked`: it is being asked for now. */
export function wantsRound(pose: Pose, turn: Turn, asked: boolean): boolean {
  return facingOf(pose, sideForArrow(pose, turn)) < (asked ? ROUND : ROW)
}

/** The side the arrow lies on: of those beside the turning one, the one that is seen best. */
export function sideForArrow(pose: Pose, turn: Turn): Face {
  const n = NORMAL[turnFace(turn)]
  return FACES.filter((f) => dot(NORMAL[f], n) === 0).map((f) => ({ f, v: facingOf(pose, f) })).reduce((a, b) => (b.v > a.v ? b : a)).f
}

// It grows from tail to tip, and stands: the way is seen also when the picture shakes a little.
const GROW_MS = 850
const REST_MS = 900
const LEAST = 0.35
const grown = (now: number) => { const t = Math.min(1, (now % (GROW_MS + REST_MS)) / GROW_MS); return LEAST + (1 - LEAST) * (1 - (1 - t) ** 3) }

/** `round`: ask for the whole cube to be turned a little, not for the turn. */
export function arrowOn(pose: Pose, lens: Lens, turn: Turn, round: boolean, now: number): string {
  const part = grown(now)
  if (round) return pathOf(hoop(pose, lens, part))
  // A half turn is asked for one quarter at a time; the first may go either way.
  const quarters = turnQuarters(turn) === 3 ? 3 : 1
  return pathOf(band(sideForArrow(pose, turn), turnFace(turn), quarters, part).map((p) => { const q = toPicture(lens, placeOf(pose, p)); return `${q.x.toFixed(1)} ${q.y.toFixed(1)}` }))
}

const pathOf = (points: readonly string[]) =>
  `<path data-cube-real-arrow="" d="M${points.join('L')}Z" fill="${CUBE_LOOK.arrow}" stroke="${CUBE_LOOK.arrowCasing}" stroke-width="1.8" stroke-linejoin="round" paint-order="stroke"/>`

/**
 * The whole cube, not a row of it: an arrow lying FLAT in the air under the cube, like the rim of a turntable, and over it
 * when there is no room below. Across the front it would be read as the middle row.
 */
function hoop({ t }: Pose, lens: Lens, part: number): string[] {
  const inner = 2.35, outer = 3.05, tip = 0.42, from = -62, to = from + 124 * part, neck = to - 24
  const rim = 2 + 0.12 * (outer + tip), under = toPicture(lens, [0, t[1] + rim, t[2] - outer]).y < lens.cy * 2 - 3, y = t[1] + (under ? 2 : -2)
  const spot = (deg: number, r: number) => { const a = (deg * Math.PI) / 180; return toPicture(lens, [t[0] - r * Math.sin(a), y + (under ? 0.12 : -0.12) * r, t[2] - r * Math.cos(a)]) }
  // The tip says which way, so all of it stays in the picture when the cube is held out at its edge.
  const low = spot(62, outer + tip).x - 3, high = spot(-62, outer + tip).x - lens.cx * 2 + 3, aside = Math.max(0, -low) - Math.max(0, high)
  const at = (deg: number, r: number): string => { const q = spot(deg, r); return `${(q.x + aside).toFixed(1)} ${q.y.toFixed(1)}` }
  const run = Array.from({ length: 15 }, (_, i) => from + ((neck - from) * i) / 14)
  return [...run.map((d) => at(d, outer)), at(neck - 2, outer + tip), at(to, (inner + outer) / 2), at(neck - 2, inner - tip), ...run.reverse().map((d) => at(d, inner))]
}

/** A hand shakes, and so does the reading: half of the new place, half of the last, unless it really moved. */
export function steadied(last: Pose | null, next: Pose): Pose {
  if (!last || turnBetween(last, next) > 14 || Math.hypot(last.t[0] - next.t[0], last.t[1] - next.t[1]) > 0.6) return next
  const mix = next.r.map((v, i) => (v + last.r[i]) / 2)
  const long = (v: readonly number[]) => { const l = Math.hypot(...v); return v.map((x) => x / l) as unknown as Vec }
  const a = long(mix.slice(0, 3)), k = dot(a, mix.slice(3, 6) as unknown as Vec), b = long([mix[3] - k * a[0], mix[4] - k * a[1], mix[5] - k * a[2]])
  return { r: [...a, ...b, ...cross(a, b)], t: next.t.map((v, i) => (v + last.t[i]) / 2) as unknown as Vec }
}
