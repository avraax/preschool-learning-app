/**
 * The child's OWN side of the real cube, painted over it in the mirrored picture (cube PRD §4.7) — pure: a pose, a
 * cube and a turn in, SVG in the picture's own measure out.
 *
 * The camera sees the back of what the child looks at, so an arrow on the side in the picture has to be made the other
 * way round in the hands (the owner's first solve, 2026-12-27), and no flipping of the picture mends it. As if the
 * cube were made of glass: depth is turned round and nothing else, so what is left, up and near in the hands is left,
 * up and near on the screen. The turning row sets off and goes back, with the arrow on it.
 */
import { CUBE_COLORS, CUBE_LOOK, FACES, type Face } from '../../../config/cube/cubeColors.ts'
import { FACELETS, NORMAL, cross, turnFace, turnQuarters, type CubeState, type Turn, type Vec } from './cubeModel.ts'
import { band } from './cubeView.ts'
import { placeOf, toPicture, turnBetween, turnBy, type Lens, type Pose } from './scan/cubePose.ts'

/** The same cube in the same place, seen from the other side of it. */
export const glassOf = ({ r, t }: Pose): Pose => ({ r: [r[0], r[1], r[2], r[3], r[4], r[5], -r[6], -r[7], -r[8]], t })

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const along = (a: Vec, k: number, b: Vec, j: number, c: Vec, i: number): Vec => [0, 1, 2].map((x) => a[x] * k + b[x] * j + c[x] * i) as unknown as Vec

/** 1 = this side is seen straight on, 0 edge-on, below that it is hidden. */
export function facingOf(pose: Pose, side: Face): number {
  const n = NORMAL[side], p = placeOf(pose, n.map((v) => v * 1.5) as unknown as Vec), m = turnBy(pose.r, n)
  return -dot(m, p) / Math.hypot(...p)
}

// A side that faces the child, or the camera, turns like a wheel: one of them cannot see it. Held a little round, the
// same turn is a row that both can see. Two limits, so a shaking hand does not go back and forth: how well the child
// has to see the side with the arrow.
const ROW = 0.3
const ROUND = 0.5
/** Has the whole cube to be turned a little first? `asked`: it is being asked for now. */
export function wantsRound(pose: Pose, turn: Turn, asked: boolean): boolean {
  return facingOf(glassOf(pose), sideForArrow(pose, turn)) < (asked ? ROUND : ROW)
}

/** The side the arrow lies on: of those beside the turning one, the one the child sees best. */
export function sideForArrow(pose: Pose, turn: Turn): Face {
  const n = NORMAL[turnFace(turn)], glass = glassOf(pose)
  return FACES.filter((f) => dot(NORMAL[f], n) === 0).map((f) => ({ f, v: facingOf(glass, f) })).reduce((a, b) => (b.v > a.v ? b : a)).f
}

// One showing: off it goes, stands, and comes back.
const SHOW = { out: 800, stand: 420, home: 380, rest: 300 }
const ROUNDS = SHOW.out + SHOW.stand + SHOW.home + SHOW.rest
const ease = (t: number) => t * t * (3 - 2 * t)
/** How far out it is, 0–1, and how much of the arrow is drawn. */
export function showing(now: number): { out: number; part: number } {
  const t = now % ROUNDS, back = SHOW.out + SHOW.stand
  if (t < SHOW.out) { const p = ease(t / SHOW.out); return { out: p, part: 0.35 + 0.65 * p } }
  return { out: t < back ? 1 : Math.max(0, 1 - ease(Math.min(1, (t - back) / SHOW.home))), part: 1 }
}
const LEAN = { quarter: (32 * Math.PI) / 180, half: (62 * Math.PI) / 180, whole: (20 * Math.PI) / 180 }

export interface GlassTask { turn: Turn; /** Ask for the whole cube to be turned a little, not for the turn. */ round: boolean }

/** `cube`: in colours, as the child sees them. Without a task it only stands there. */
export function glassCube(pose: Pose, lens: Lens, cube: CubeState, now: number, task: GlassTask | null = null): string {
  const show = showing(now)
  let glass = glassOf(pose)
  if (task?.round) glass = yawed(glass, show.out * LEAN.whole)
  const seen = (p: Vec) => { const q = toPicture(lens, placeOf(glass, p)); return `${q.x.toFixed(1)} ${q.y.toFixed(1)}` }
  const shape = (points: readonly Vec[], fill: string, line: number, more = '') =>
    `<path d="M${points.map(seen).join('L')}Z" fill="${fill}" stroke="${fill}" stroke-width="${line.toFixed(1)}" stroke-linejoin="round"${more}/>`
  const unit = lens.f / glass.t[2]

  const own = task && !task.round ? turnFace(task.turn) : null, n = NORMAL[own ?? 'U'], quarters = task ? turnQuarters(task.turn) : 1
  const angle = own ? show.out * (quarters === 2 ? LEAN.half : LEAN.quarter) * (quarters === 3 ? -1 : 1) : 0
  const s = Math.sin(angle), c = Math.cos(angle)
  /** Clockwise seen from outside, like every turn. */
  const swung = (v: Vec): Vec => along(n, dot(n, v) * (1 - c), v, c, cross(v, n), s)
  /** One slab of the cube: what of it faces the child. Nothing in it hides anything else of it. */
  const slab = (low: number, high: number, moves: boolean): string => {
    const at = moves ? swung : (v: Vec) => v
    let out = ''
    for (const f of FACES) {
      const m = NORMAL[f], level = dot(m, n), [u, v] = pairOf(m)
      // Its own middle and reach along each edge: the cut runs across the turning direction only.
      const mid = (low + high) / 2, half = (high - low) / 2
      const ends = (d: Vec): [Vec, Vec] => (dot(d, n) === 0 ? [along(d, 1.5, n, 0, n, 0), along(d, -1.5, n, 0, n, 0)] : [along(d, dot(d, n) * mid + half, n, 0, n, 0), along(d, dot(d, n) * mid - half, n, 0, n, 0)])
      const height = level === 0 ? 1.5 : level > 0 ? high : -low
      const outer = height === 1.5
      const [u1, u2] = ends(u), [v1, v2] = ends(v), foot = m.map((x) => x * height) as unknown as Vec
      const corner = (a: Vec, b: Vec) => at(along(foot, 1, a, 1, b, 1))
      const face = [corner(u1, v1), corner(u1, v2), corner(u2, v2), corner(u2, v1)]
      const heart = placeOf(glass, [0, 1, 2].map((i) => (face[0][i] + face[2][i]) / 2) as unknown as Vec), facing = -dot(turnBy(glass.r, at(m)), heart) / Math.hypot(...heart)
      if (facing <= 0) continue
      out += shape(face, CUBE_LOOK.body, unit * 0.1)
      if (!outer) continue
      for (const cell of FACELETS) {
        if (cell.face !== f || dot(cell.pos, n) < low || dot(cell.pos, n) > high) continue
        const a = (i: number, j: number) => at(along(cell.pos, 1, m, 0.5, along(u, i * 0.35, v, j * 0.35, m, 0), 1))
        out += shape([a(1, 1), a(1, -1), a(-1, -1), a(-1, 1)], lit(CUBE_COLORS[cube[cell.index] as Face].hex, facing), unit * 0.14)
      }
    }
    return out
  }

  const arrow = !task ? '' : task.round ? hoop(glass, lens, show.part) : pathOf(band(sideForArrow(pose, task.turn), turnFace(task.turn), quarters as 1 | 2 | 3, show.part).map(seen))
  if (!own) return slab(-1.5, 1.5, false) + arrow
  // The slab on the child's side of the cut hides the other.
  const eye = turnBack(glass.r, glass.t.map((v) => -v) as unknown as Vec), rest = slab(-1.5, 0.5, false), row = slab(0.5, 1.5, true)
  return (dot(n, eye) > 0.5 ? rest + row : row + rest) + arrow
}

const pathOf = (points: readonly string[]) =>
  `<path data-cube-real-arrow="" d="M${points.join('L')}Z" fill="${CUBE_LOOK.arrow}" stroke="${CUBE_LOOK.arrowCasing}" stroke-width="1.8" stroke-linejoin="round" paint-order="stroke"/>`
const turnBack = (r: readonly number[], v: Vec): Vec => [0, 1, 2].map((i) => r[i] * v[0] + r[3 + i] * v[1] + r[6 + i] * v[2]) as unknown as Vec
/** Two edges of a side. */
const pairOf = (m: Vec): [Vec, Vec] => { const u: Vec = m[0] === 0 ? [1, 0, 0] : [0, 1, 0]; return [u, cross(m, u)] }
/** A side that leans away is a little darker. */
const lit = (hex: string, facing: number) => {
  const k = 0.74 + 0.26 * Math.min(1, facing)
  return `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).join(' ')})`
}

/** The whole cube round its upright line, its near side towards the child's right (left in the unmirrored picture). */
const yawed = ({ r, t }: Pose, a: number): Pose => {
  const c = Math.cos(a), s = Math.sin(a), row = (i: number) => r.slice(i * 3, i * 3 + 3)
  const x = row(0), z = row(2)
  return { r: [...x.map((v, i) => v * c + z[i] * s), ...row(1), ...x.map((v, i) => z[i] * c - v * s)], t }
}
/**
 * The whole cube, not a row of it: an arrow lying FLAT in the air under the cube, like the rim of a turntable, and over it
 * when there is no room below. Across the front it would be read as the middle row.
 */
function hoop({ t }: Pose, lens: Lens, part: number): string {
  const inner = 2.35, outer = 3.05, tip = 0.42, from = -62, to = from + 124 * part, neck = to - 24
  const rim = 2 + 0.12 * (outer + tip), under = toPicture(lens, [0, t[1] + rim, t[2] - outer]).y < lens.cy * 2 - 3, y = t[1] + (under ? 2 : -2)
  const spot = (deg: number, r: number) => { const a = (deg * Math.PI) / 180; return toPicture(lens, [t[0] - r * Math.sin(a), y + (under ? 0.12 : -0.12) * r, t[2] - r * Math.cos(a)]) }
  // The tip says which way, so all of it stays in the picture when the cube is held out at its edge.
  const low = spot(62, outer + tip).x - 3, high = spot(-62, outer + tip).x - lens.cx * 2 + 3, aside = Math.max(0, -low) - Math.max(0, high)
  const at = (deg: number, r: number): string => { const q = spot(deg, r); return `${(q.x + aside).toFixed(1)} ${q.y.toFixed(1)}` }
  const run = Array.from({ length: 15 }, (_, i) => from + ((neck - from) * i) / 14)
  return pathOf([...run.map((d) => at(d, outer)), at(neck - 2, outer + tip), at(to, (inner + outer) / 2), at(neck - 2, inner - tip), ...run.reverse().map((d) => at(d, inner))])
}

/** A hand shakes, and so does the reading: half of the new place, half of the last, unless it really moved. */
export function steadied(last: Pose | null, next: Pose): Pose {
  if (!last || turnBetween(last, next) > 14 || Math.hypot(last.t[0] - next.t[0], last.t[1] - next.t[1]) > 0.6) return next
  const mix = next.r.map((v, i) => (v + last.r[i]) / 2)
  const long = (v: readonly number[]) => { const l = Math.hypot(...v); return v.map((x) => x / l) as unknown as Vec }
  const a = long(mix.slice(0, 3)), k = dot(a, mix.slice(3, 6) as unknown as Vec), b = long([mix[3] - k * a[0], mix[4] - k * a[1], mix[5] - k * a[2]])
  return { r: [...a, ...b, ...cross(a, b)], t: next.t.map((v, i) => (v + last.t[i]) / 2) as unknown as Vec }
}
