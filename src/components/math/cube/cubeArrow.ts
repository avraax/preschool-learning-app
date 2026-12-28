/**
 * What to do, as one arrow on the REAL cube in the camera's picture (cube PRD §4.7) — pure: a pose and a turn in, SVG in
 * the picture's own measure out.
 *
 * Two arrows that cannot be mistaken for each other (owner, 2026-12-27): a row to turn has a straight arrow LYING on it,
 * with its shadow on the stickers; the whole cube to turn has a ring all the way round it, coming out from behind, and
 * the colour that is wanted beside it. Both are drawn in the layer that is flipped with the picture, so they go the way
 * it will be seen to go. Nothing else is painted: a second cube over the real one was in the way.
 */
import { CUBE_LOOK, FACES, type Face } from '../../../config/cube/cubeColors.ts'
import { NORMAL, cross, turnFace, turnQuarters, type Turn, type Vec } from './cubeModel.ts'
import { placeOf, toPicture, turnBetween, turnBy, type Lens, type Pose } from './scan/cubePose.ts'

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (v: Vec): Vec => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
/** a·i + b·j + … */
const sum = (...parts: readonly (readonly [Vec, number])[]): Vec => parts.reduce<Vec>((s, [v, k]) => [s[0] + v[0] * k, s[1] + v[1] * k, s[2] + v[2] * k], [0, 0, 0])

/** 1 = the camera sees this side straight on, 0 edge-on, below that it is hidden. */
export function facingOf(pose: Pose, side: Face): number {
  const n = NORMAL[side], p = placeOf(pose, sum([n, 1.5])), m = turnBy(pose.r, n)
  return -dot(m, p) / Math.hypot(...p)
}

const beside = (turn: Turn) => FACES.filter((f) => dot(NORMAL[f], NORMAL[turnFace(turn)]) === 0)
/** The side the arrow lies on: of those beside the turning one, the one that is seen best. */
export const sideForArrow = (pose: Pose, turn: Turn): Face => beside(turn).map((f) => ({ f, v: facingOf(pose, f) })).reduce((a, b) => (b.v > a.v ? b : a)).f

// A side that faces the camera, or away from it, turns like a wheel, and one of the two cannot see it. Held a little
// round, the same turn is a row. Two limits, so a shaking hand does not go back and forth: how well the side with the
// arrow has to be seen.
const ROW = 0.38
const ROUND = 0.55
/** Turning it to one side is easier for two hands than tipping it. */
const LEVEL = 0.15
/** The side that has to come round to the camera before this turn can be shown, or null. `asked`: the one asked for until now. */
export function sideToBring(pose: Pose, turn: Turn, asked: Face | null): Face | null {
  const ways = beside(turn).map((f) => ({ f, v: facingOf(pose, f), level: Math.abs(turnBy(pose.r, NORMAL[f])[0]) }))
  const best = Math.max(...ways.map((w) => w.v))
  if (best >= (asked ? ROUND : ROW)) return null
  // It was turned the other way, and there is a row as good: never ask for the far side while an arrow can be shown.
  if (asked && best >= ROW && facingOf(pose, asked) < 0) return null
  // The one that was asked for stays the one, however the cube is turned meanwhile: any other that comes round will do
  // too, but three sides named in five seconds helped nobody (owner's try, 2026-12-27).
  if (asked && ways.some((w) => w.f === asked)) return asked
  const worth = (w: (typeof ways)[number]) => w.v + LEVEL * w.level
  return ways.reduce((a, b) => (worth(b) > worth(a) ? b : a)).f
}

// It grows from tail to tip, and stands: the way is seen also when the picture shakes a little.
const GROW_MS = 850
const REST_MS = 1100
const LEAST = 0.4
const grown = (now: number) => { const t = Math.min(1, (now % (GROW_MS + REST_MS)) / GROW_MS); return LEAST + (1 - LEAST) * (1 - (1 - t) ** 3) }

type Spot = { x: number; y: number }
type Flat = readonly [number, number]
const pathOf = (points: readonly Spot[]) => `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}Z`

/** A flat shape with its corners rounded, each by its own radius. */
function rounded(shape: readonly (readonly [number, number, number])[]): Flat[] {
  return shape.flatMap(([x, y, r], i) => {
    const near = (to: readonly number[]): Flat => { const l = Math.hypot(to[0] - x, to[1] - y) || 1, k = Math.min(r, l / 2) / l; return [x + (to[0] - x) * k, y + (to[1] - y) * k] }
    const a = near(shape[(i + shape.length - 1) % shape.length]), b = near(shape[(i + 1) % shape.length])
    return Array.from({ length: 6 }, (_, k): Flat => { const t = k / 5, s = 1 - t; return [s * s * a[0] + 2 * s * t * x + t * t * b[0], s * s * a[1] + 2 * s * t * y + t * t * b[1]] })
  })
}
/** Tail at 0, tip at `long`, along the first direction. */
const arrowShape = (long: number, half: number, head: number, headLong: number): Flat[] => {
  const neck = long - headLong
  return rounded([[0, half, half], [neck, half, 0.05], [neck - 0.1, head, 0.12], [long, 0, 0.14], [neck - 0.1, -head, 0.12], [neck, -half, 0.05], [0, -half, half]])
}

/** Shade with a soft edge. No filter: it is drawn again for every picture. */
const shade = (d: string, size: number) => [0.34, 0.22, 0.1, 0].map((w) =>
  `<path d="${d}" fill="${CUBE_LOOK.arrowShade}" fill-opacity="0.11" stroke="${CUBE_LOOK.arrowShade}" stroke-opacity="0.11" stroke-width="${(w * size).toFixed(1)}" stroke-linejoin="round"/>`).join('')
const ink = (d: string, size: number) =>
  `<path data-cube-real-arrow="" d="${d}" fill="${CUBE_LOOK.arrow}" stroke="${CUBE_LOOK.arrowCasing}" stroke-width="${Math.max(1.1, size * 0.07).toFixed(1)}" stroke-linejoin="round" paint-order="stroke"/>`

export interface ArrowAsk {
  pose: Pose
  lens: Lens
  turn: Turn
  now: number
  /** Bring this side to the camera first, by turning the whole cube. */
  bring?: Face | null
  /** Its colour. */
  color?: string
  /** 0–1: how much of it is still there when the cube is out of sight. */
  fade?: number
}
export function arrowOn({ pose, lens, turn, now, bring = null, color = '', fade = 1 }: ArrowAsk): string {
  const part = grown(now), size = lens.f / pose.t[2]
  const drawn = bring ? ring(pose, lens, bring, color, part, size) : row(pose, lens, turn, part, size)
  return `<g data-cube-ask="${bring ? 'bring' : 'row'}"${fade < 1 ? ` opacity="${fade.toFixed(2)}"` : ''}>${drawn}</g>`
}

/** A half turn is asked for one quarter at a time; the first may go either way. */
const ROW_ARROW = { reach: 1.32, half: 0.2, head: 0.47, headLong: 0.74, height: 0.13 }
/** On a side that leans away the row gets narrow, and an arrow with it: made broader, so it stays an arrow. `seen`: in parts of a sticker. */
const BROAD = { seen: 0.66, most: 1.45 }
function row(pose: Pose, lens: Lens, turn: Turn, part: number, size: number): string {
  const { reach, headLong, height } = ROW_ARROW
  const m = NORMAL[sideForArrow(pose, turn)], n = NORMAL[turnFace(turn)], along = sum([cross(m, n), turnQuarters(turn) === 3 ? -1 : 1])
  const spot = (u: number, w: number) => toPicture(lens, placeOf(pose, sum([m, 1.5], [n, 1 + w], [along, u])))
  const [mid, ahead, aside] = [spot(0, 0), spot(0.5, 0), spot(0, 0.5)], a = { x: ahead.x - mid.x, y: ahead.y - mid.y }, b = { x: aside.x - mid.x, y: aside.y - mid.y }
  const wide = (2 * Math.abs(a.x * b.y - a.y * b.x)) / (Math.hypot(a.x, a.y) || 1) / size, broad = Math.min(BROAD.most, Math.max(1, BROAD.seen / wide))
  const shape = arrowShape(Math.max(headLong + 0.2, 2 * reach * part), ROW_ARROW.half * broad, ROW_ARROW.head * broad, headLong)
  const at = (lift: number) => pathOf(shape.map(([u, w]) => toPicture(lens, placeOf(pose, sum([m, 1.5 + lift], [n, 1 + w], [along, u - reach])))))
  // The light comes from above, so the shade lies a little lower in the picture, on the stickers.
  return `<g transform="translate(0 ${(size * 0.07).toFixed(1)})">${shade(at(0), size)}</g>${ink(at(height), size)}`
}

/**
 * The ring lies round the cube like the rim of a turntable that is tipped a little towards the camera: out from behind
 * it on the side where the wanted colour is, below it (above, when there is no room), and up on the other side.
 */
const RING = { radius: 2.95, half: 0.27, head: 0.66, headLong: 1.05, tip: 34, from: 158, to: -58 }
const DEG = Math.PI / 180
function ring(pose: Pose, lens: Lens, bring: Face, color: string, part: number, size: number): string {
  const { radius, half, head, headLong, tip, from, to } = RING, { t } = pose
  const eye = unit(sum([t, -1])), n = turnBy(pose.r, NORMAL[bring]), side = unit(sum([n, 1], [eye, -dot(n, eye)])), up = cross(eye, side)
  const spot = (tilt: number, deg: number, r: number, lift = 0): Spot => {
    const a = deg * DEG, e = tilt * DEG, front = sum([eye, Math.cos(e)], [up, Math.sin(e)]), over = sum([up, Math.cos(e)], [eye, -Math.sin(e)])
    return toPicture(lens, sum([t, 1], [front, Math.cos(a) * r], [side, Math.sin(a) * r], [over, lift]))
  }
  const width = lens.cx * 2, height = lens.cy * 2
  /** How far the front of the ring is outside the picture. */
  const out = (tilt: number) => Math.max(...[60, 30, 0, -30, to].map((d) => { const p = spot(tilt, d, radius + half); return Math.max(-p.x, p.x - width, -p.y, p.y - height) }))
  // Under the cube rather than over it, where the picture has room for it.
  const down = spot(tip, 0, radius).y > spot(-tip, 0, radius).y ? tip : -tip, tilt = out(down) > 2 && out(-down) < out(down) ? -down : down
  const whole = (from - to) * DEG * radius, shape = arrowShape(Math.max(2.6, whole * part), half, head, headLong)
  const fine = shape.flatMap((p, i): Flat[] => {
    const q = shape[(i + 1) % shape.length], k = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.3))
    return Array.from({ length: k }, (_, j): Flat => [p[0] + ((q[0] - p[0]) * j) / k, p[1] + ((q[1] - p[1]) * j) / k])
  })
  const d = pathOf(fine.map(([u, w]) => spot(tilt, from - u / radius / DEG, radius + w)))
  // Seen everywhere but where the cube is in front of the far half of the ring.
  const mid = toPicture(lens, t), front = spot(tilt, 0, radius), behind = (p: Spot) => (mid.x - p.x) * (front.x - mid.x) + (mid.y - p.y) * (front.y - mid.y)
  const cube = outline(Array.from({ length: 8 }, (_, i) => toPicture(lens, placeOf(pose, [i & 1 ? 1.5 : -1.5, i & 2 ? 1.5 : -1.5, i & 4 ? 1.5 : -1.5]))))
  const hides = cube.flatMap((p, i) => {
    const q = cube[(i + 1) % cube.length], v = behind(p), w = behind(q)
    return [...(v >= 0 ? [p] : []), ...(v * w < 0 ? [{ x: p.x + ((q.x - p.x) * v) / (v - w), y: p.y + ((q.y - p.y) * v) / (v - w) }] : [])]
  })
  const clip = `<clipPath id="cube-behind"><path clip-rule="evenodd" d="M-999-999H1999V1999H-999Z${pathOf(hides)}"/></clipPath>`
  return `${clip}<g clip-path="url(#cube-behind)"><g transform="translate(0 ${(size * 0.12).toFixed(1)})">${shade(d, size)}</g>${ink(d, size)}</g>${chip(spot(tilt, 112, radius + 0.95), color, size, width, height)}`
}

/** One sticker of the colour that is wanted, where it will come from. */
function chip(at: Spot, color: string, size: number, width: number, height: number): string {
  const s = Math.min(34, Math.max(20, size * 1.15)), r = s / 2, x = Math.min(width - r - 3, Math.max(r + 3, at.x)), y = Math.min(height - r - 3, Math.max(r + 3, at.y))
  const box = (k: number, fill: string, more = '') => `<rect x="${(-r * k).toFixed(1)}" y="${(-r * k).toFixed(1)}" width="${(s * k).toFixed(1)}" height="${(s * k).toFixed(1)}" rx="${(s * k * 0.2).toFixed(1)}" fill="${fill}"${more}/>`
  return `<g data-cube-chip="" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${box(1, CUBE_LOOK.body, ` stroke="${CUBE_LOOK.arrowCasing}" stroke-width="1.6"`)}${box(0.72, color)}</g>`
}

/** The outer edge of these points, once round. */
function outline(points: readonly Spot[]): Spot[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  const half = (list: readonly Spot[]) => {
    const out: Spot[] = []
    for (const p of list) {
      while (out.length > 1) {
        const [o, q] = [out[out.length - 2], out[out.length - 1]]
        if ((q.x - o.x) * (p.y - o.y) - (q.y - o.y) * (p.x - o.x) > 0) break
        out.pop()
      }
      out.push(p)
    }
    return out.slice(0, -1)
  }
  return [...half(sorted), ...half([...sorted].reverse())]
}

/** A hand shakes, and so does the reading: a small step is taken a part of the way, a real move all of it. */
const SHAKE = { degrees: 7, step: 0.22, least: 0.3 }
export function steadied(last: Pose | null, next: Pose): Pose {
  if (!last) return next
  const moved = Math.max(turnBetween(last, next) / SHAKE.degrees, Math.hypot(last.t[0] - next.t[0], last.t[1] - next.t[1]) / SHAKE.step)
  if (moved >= 1) return next
  const k = SHAKE.least + (1 - SHAKE.least) * moved, mix = next.r.map((v, i) => last.r[i] + (v - last.r[i]) * k)
  const a = unit(mix.slice(0, 3) as unknown as Vec), b0 = mix.slice(3, 6) as unknown as Vec, b = unit(sum([b0, 1], [a, -dot(a, b0)]))
  return { r: [...a, ...b, ...cross(a, b)], t: next.t.map((v, i) => last.t[i] + (v - last.t[i]) * k) as unknown as Vec }
}
