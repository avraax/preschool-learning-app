/**
 * The next turn as an arrow lying on the REAL cube in the camera's picture (cube PRD §4.7) — pure: a pose and a
 * turn in, SVG in the picture's own measure out. It grows from tail to tip, again and again, so the way is seen
 * also when the picture shakes a little.
 */
import { CUBE_LOOK, FACES, type Face } from '../../../config/cube/cubeColors.ts'
import { NORMAL, turnFace, turnQuarters, type Turn, type Vec } from './cubeModel.ts'
import { band, ribbon, tangentsOf } from './cubeView.ts'
import { placeOf, toPicture, turnBetween, turnBy, type Lens, type Pose } from './scan/cubePose.ts'

/** 1 = this side is seen straight on, 0 edge-on, below that it is hidden. */
export function facingOf(pose: Pose, side: Face): number {
  const n = NORMAL[side], p = placeOf(pose, n.map((v) => v * 1.5) as unknown as Vec), m = turnBy(pose.r, n)
  return -(m[0] * p[0] + m[1] * p[1] + m[2] * p[2]) / Math.hypot(...p)
}
/** Seen better than this a side can carry an arrow; the turning side itself has to be seen a little better. */
const ROOM = 0.3
const OWN = 0.5

/** The side the arrow lies on: the turning one, or the one beside it that is seen best. Null = none of them is in sight. */
export function sideForArrow(pose: Pose, turn: Turn): Face | null {
  const own = turnFace(turn)
  if (facingOf(pose, own) > OWN) return own
  const n = NORMAL[own]
  const best = FACES.filter((f) => NORMAL[f].reduce((s, v, i) => s + v * n[i], 0) === 0).map((f) => ({ f, v: facingOf(pose, f) })).reduce((a, b) => (b.v > a.v ? b : a))
  return best.v > ROOM ? best.f : null
}

const GROW_MS = 850
const REST_MS = 900

export function arrowOn(pose: Pose, lens: Lens, turn: Turn, now: number): string {
  const side = sideForArrow(pose, turn)
  if (!side) return ''
  const own = turnFace(turn), quarters = turnQuarters(turn) as 1 | 2 | 3
  const t = Math.min(1, (now % (GROW_MS + REST_MS)) / GROW_MS), part = 0.4 + 0.6 * (1 - (1 - t) ** 3)
  const up = (v: Vec) => turnBy(pose.r, v)[1]
  const edge = side === own
    // The middle of the arrow at the top of the side as it is held now.
    ? ribbon(side, quarters, tangentsOf(side).reduce((a, v) => (up(v) < up(a) ? v : a)), 'hint', part).edge
    : band(side, own, quarters, part)
  const d = `M${edge.map((p) => { const q = toPicture(lens, placeOf(pose, p)); return `${q.x.toFixed(1)} ${q.y.toFixed(1)}` }).join('L')}Z`
  return `<path data-cube-real-arrow="${turn}" d="${d}" fill="${CUBE_LOOK.arrow}" stroke="${CUBE_LOOK.arrowCasing}" stroke-width="1.6" stroke-linejoin="round" paint-order="stroke"/>`
}

/** A hand shakes, and so does the reading: half of the new place, half of the last, unless it really moved. */
export function steadied(last: Pose | null, next: Pose): Pose {
  if (!last || turnBetween(last, next) > 14 || Math.hypot(last.t[0] - next.t[0], last.t[1] - next.t[1]) > 0.6) return next
  const mix = next.r.map((v, i) => (v + last.r[i]) / 2)
  const unit = (v: readonly number[]) => { const l = Math.hypot(...v); return v.map((x) => x / l) }
  const a = unit(mix.slice(0, 3)), k = a[0] * mix[3] + a[1] * mix[4] + a[2] * mix[5], b = unit([mix[3] - k * a[0], mix[4] - k * a[1], mix[5] - k * a[2]])
  const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  return { r: [...a, ...b, ...c], t: next.t.map((v, i) => (v + last.t[i]) / 2) as unknown as Vec }
}
