/**
 * What to do, as one arrow on the REAL cube in the camera's picture (cube PRD §4.7) — pure: a pose and a turn in, SVG in
 * the picture's own measure out.
 *
 * Arrows that cannot be mistaken for each other (owner, 2026-12-27): the part that turns is lit up and has an arrow LYING
 * on it, with its shadow on the stickers, straight on a row and round on a side that faces the camera; the whole cube to
 * turn has a ring all the way round it, coming out from behind, and nothing is lit. All are drawn in the layer that is
 * flipped with the picture, so they go the way it will be seen to go. Nothing else is painted: a second cube over the real one was in the way.
 */
import { CUBE_LOOK, FACES, type Face } from '../../../config/cube/cubeColors.ts'
import { NORMAL, cross, turnFace, turnQuarters, type Turn, type Vec } from './cubeModel.ts'
import { placeOf, toPicture, turnBy, type Lens, type Pose } from './scan/cubePose.ts'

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
/**
 * How a turn can be shown from here: as a row on a side that is seen beside it, or, when the turning side itself faces the
 * camera, as a wheel on that. Only a turn of the side the CHILD looks at cannot be shown, and the whole cube has to come
 * round first: that was asked for before every other turn (owner's iPad, 2026-12-29).
 */
export interface Way { how: 'row' | 'wheel'; side: Face }
/** A row reads better than a wheel seen from the side. So much is needed to begin, less to go on, and another way has to be so much better. */
const WAY = { wheelLess: 0.12, begins: 0.42, stays: 0.28, better: 0.16 }
const worth = (pose: Pose, { how, side }: Way) => facingOf(pose, side) - (how === 'wheel' ? WAY.wheelLess : 0)
/** The way to show it, or null when there is none; `now`: how it is shown until now. */
export function wayOf(pose: Pose, turn: Turn, now: Way | null): Way | null {
  const best = [...beside(turn).map((side): Way => ({ how: 'row', side })), { how: 'wheel', side: turnFace(turn) } as Way].map((w) => ({ w, v: worth(pose, w) })).reduce((a, b) => (b.v > a.v ? b : a))
  const v = now ? worth(pose, now) : -1
  if (now && v >= WAY.stays && best.v < v + WAY.better) return now
  return best.v >= WAY.begins ? best.w : null
}

/** Turning it to one side is easier for two hands than tipping it. */
const LEVEL = 0.15
/** The side that has to come round to the camera before this turn can be shown. `asked`: the one asked for until now stays the one (three sides named in five seconds helped nobody, 2026-12-27). */
export function sideToBring(pose: Pose, turn: Turn, asked: Face | null): Face {
  const ways = beside(turn)
  if (asked && ways.includes(asked)) return asked
  const ease = (f: Face) => facingOf(pose, f) + LEVEL * Math.abs(turnBy(pose.r, NORMAL[f])[0])
  return ways.reduce((a, b) => (ease(b) > ease(a) ? b : a))
}

// It grows once from tail to tip and then lies still, with a light that runs along it: growing again and again it jumped.
const GROW_MS = 520
const LEAST = 0.35
const LIGHT = { ms: 1500, runs: 0.62, long: 0.9 }
const FADE_MS = 160
const grown = (age: number) => LEAST + (1 - LEAST) * (1 - (1 - Math.min(1, age / GROW_MS)) ** 3)

type Spot = { x: number; y: number }
type Flat = readonly [number, number]
const DEG = Math.PI / 180
const pathOf = (points: readonly Spot[]) => `M${points.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join('L')}Z`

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

type Lay = (u: number, w: number, lift: number) => Spot
/** An arrow of this length laid down by `lay`, with its shade under it and the light that runs along it. */
function laid(lay: Lay, long: number, { half, head, headLong, height }: { half: number; head: number; headLong: number; height: number }, size: number, age: number, step = Infinity): string {
  const full = grown(age) * long, fine = (shape: readonly Flat[]) => shape.flatMap((p, i): Flat[] => {
    const q = shape[(i + 1) % shape.length], k = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / step))
    return Array.from({ length: k }, (_, j): Flat => [p[0] + ((q[0] - p[0]) * j) / k, p[1] + ((q[1] - p[1]) * j) / k])
  })
  const shape = fine(arrowShape(Math.max(headLong + 0.2, full), half, head, headLong)), at = (lift: number, points = shape) => pathOf(points.map(([u, w]) => lay(u, w, lift)))
  // The light comes from above, so the shade lies a little lower in the picture, on the stickers.
  const arrow = `<g transform="translate(0 ${(size * 0.07).toFixed(2)})">${shade(at(0), size)}</g>${ink(at(height), size)}`
  const t = (((age - GROW_MS) % LIGHT.ms) + LIGHT.ms) % LIGHT.ms / LIGHT.ms / LIGHT.runs
  if (age < GROW_MS || t >= 1) return arrow
  const body = long - headLong, from = -LIGHT.long + t * (body + LIGHT.long), thin = half * 0.62
  const light = [0, 0.18, 0.34].map((k) => {
    const a = Math.max(0.05, from + k * LIGHT.long), b = Math.min(body, from + (1 - k) * LIGHT.long)
    return b - a < 0.05 ? '' : `<path d="${at(height, fine([[a, thin], [b, thin], [b, -thin], [a, -thin]]))}"/>`
  }).join('')
  return `${arrow}<g data-cube-light fill="${CUBE_LOOK.arrowCasing}" fill-opacity="0.26">${light}</g>`
}

export interface ArrowAsk {
  pose: Pose
  lens: Lens
  turn: Turn
  /** How the turn is shown; not needed with `bring`. */
  way: Way | null
  /** For so many ms it has been there. */
  age: number
  /** Bring this side to the camera first, by turning the whole cube. */
  bring?: Face | null
  /** 0–1: how much of it is still there when the cube is out of sight. */
  fade?: number
}
export function arrowOn({ pose, lens, turn, way, age, bring = null, fade = 1 }: ArrowAsk): string {
  const size = lens.f / pose.t[2], there = fade * Math.max(0, Math.min(1, age / FADE_MS))
  const drawn = bring ? ring(pose, lens, bring, size, age) : !way ? '' : layerOf(pose, lens, turn, size) + (way.how === 'row' ? row : wheel)(pose, lens, turn, way.side, size, age)
  return `<g data-cube-ask="${bring ? 'bring' : way?.how ?? ''}"${there < 1 ? ` opacity="${there.toFixed(2)}"` : ''}>${drawn}</g>`
}

/** The part of the cube that turns, lit up: the voice says "den del, der lyser", for a mixed cube has no yellow side (owner, 2026-12-29). */
const LAYER = { out: 1.56, from: 0.5 }
/** Its edge, and only what is SEEN of it: at the back of the cube its outline ran over stickers that stay. */
export function litEdge(pose: Pose, lens: Lens, turn: Turn): Spot[] {
  const f = turnFace(turn), n = NORMAL[f], a = NORMAL[beside(turn)[0]], round = [a, cross(n, a), sum([a, -1]), cross(a, n)], { out, from } = LAYER
  const seen = (m: Vec) => dot(turnBy(pose.r, m), placeOf(pose, sum([m, 1.5]))) < 0
  /** The edge between side i and the one after it. */
  const corner = (i: number, far: number) => toPicture(lens, placeOf(pose, sum([round[i % 4], out], [round[(i + 1) % 4], out], [n, far])))
  // The turning side itself is seen: everything that is seen of it bulges out.
  if (seen(n)) return outline([0, 1, 2, 3].flatMap((i) => [corner(i, out), corner(i, from)]))
  const first = [0, 1, 2, 3].find((i) => seen(round[i]) && !seen(round[(i + 3) % 4]))
  if (first === undefined) return []
  const long = [0, 1, 2, 3].findIndex((k) => !seen(round[(first + k) % 4])), all = Array.from({ length: long + 1 }, (_, k) => first + 3 + k)
  return [...all.map((i) => corner(i, out)), ...all.reverse().map((i) => corner(i, from))]
}
function layerOf(pose: Pose, lens: Lens, turn: Turn, size: number): string {
  const d = pathOf(litEdge(pose, lens, turn))
  const line = (color: string, wide: number, more = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${(size * wide).toFixed(2)}" stroke-linejoin="round"${more}/>`
  return `<g data-cube-layer-lit><path d="${d}" fill="${CUBE_LOOK.arrowCasing}" fill-opacity="0.16"/>${line(CUBE_LOOK.arrow, 0.24, ' stroke-opacity="0.6"')}${line(CUBE_LOOK.arrowCasing, 0.11)}</g>`
}

/** A half turn is asked for one quarter at a time; the first may go either way. */
const ROW_ARROW = { reach: 1.32, half: 0.2, head: 0.47, headLong: 0.74, height: 0.13 }
/** On a side that leans away the row gets narrow, and an arrow with it: made broader, so it stays an arrow. `seen`: in parts of a sticker. */
const BROAD = { seen: 0.66, most: 1.45 }
function row(pose: Pose, lens: Lens, turn: Turn, side: Face, size: number, age: number): string {
  const { reach } = ROW_ARROW
  const m = NORMAL[side], n = NORMAL[turnFace(turn)], along = sum([cross(m, n), turnQuarters(turn) === 3 ? -1 : 1])
  const spot = (u: number, w: number, lift = 0) => toPicture(lens, placeOf(pose, sum([m, 1.5 + lift], [n, 1 + w], [along, u])))
  const [mid, ahead, aside] = [spot(0, 0), spot(0.5, 0), spot(0, 0.5)], a = { x: ahead.x - mid.x, y: ahead.y - mid.y }, b = { x: aside.x - mid.x, y: aside.y - mid.y }
  const wide = (2 * Math.abs(a.x * b.y - a.y * b.x)) / (Math.hypot(a.x, a.y) || 1) / size, broad = Math.min(BROAD.most, Math.max(1, BROAD.seen / wide))
  return laid((u, w, lift) => spot(u - reach, w, lift), 2 * reach, { ...ROW_ARROW, half: ROW_ARROW.half * broad, head: ROW_ARROW.head * broad }, size, age)
}

/** The side that turns faces the camera: the arrow goes most of the way round on it, open at the foot of the picture however the cube is held. */
const WHEEL = { radius: 1.02, half: 0.2, head: 0.48, headLong: 0.8, height: 0.13, degrees: 285 }
function wheel(pose: Pose, lens: Lens, turn: Turn, side: Face, size: number, age: number): string {
  const { radius, degrees } = WHEEL, n = NORMAL[side], down = turnBy([0, 3, 6, 1, 4, 7, 2, 5, 8].map((i) => pose.r[i]), [0, 1, 0]), foot = unit(sum([down, 1], [n, -dot(down, n)])), on = cross(foot, n)
  // Clockwise seen from outside, as every plain turn is.
  const way = turnQuarters(turn) === 3 ? -1 : 1, begins = ((360 - degrees) / 2) * DEG
  return laid((u, w, lift) => {
    const a = begins + u / radius, r = radius + w
    return toPicture(lens, placeOf(pose, sum([n, 1.5 + lift], [foot, Math.cos(a) * r], [on, Math.sin(a) * r * way])))
  }, degrees * DEG * radius, WHEEL, size, age, 0.2)
}

/**
 * The ring lies round the cube like the rim of a turntable that is tipped a little towards the camera: out from behind
 * it on the side that is wanted, below it (above, when there is no room), and up on the other side.
 */
const RING = { radius: 2.95, half: 0.27, head: 0.66, headLong: 1.05, height: 0, tip: 34, from: 158, to: -58 }
function ring(pose: Pose, lens: Lens, bring: Face, size: number, age: number): string {
  const { radius, half, tip, from, to } = RING, { t } = pose
  const eye = unit(sum([t, -1])), n = turnBy(pose.r, NORMAL[bring]), side = unit(sum([n, 1], [eye, -dot(n, eye)])), up = cross(eye, side)
  const spot = (tilt: number, deg: number, r: number): Spot => {
    const a = deg * DEG, e = tilt * DEG, front = sum([eye, Math.cos(e)], [up, Math.sin(e)])
    return toPicture(lens, sum([t, 1], [front, Math.cos(a) * r], [side, Math.sin(a) * r]))
  }
  const width = lens.cx * 2, height = lens.cy * 2
  /** How far the front of the ring is outside the picture. */
  const out = (tilt: number) => Math.max(...[60, 30, 0, -30, to].map((d) => { const p = spot(tilt, d, radius + half); return Math.max(-p.x, p.x - width, -p.y, p.y - height) }))
  // Under the cube rather than over it, where the picture has room for it.
  const down = spot(tip, 0, radius).y > spot(-tip, 0, radius).y ? tip : -tip, tilt = out(down) > 2 && out(-down) < out(down) ? -down : down
  const arrow = laid((u, w) => spot(tilt, from - u / radius / DEG, radius + w), (from - to) * DEG * radius, RING, size, age, 0.3)
  // Seen everywhere but where the cube is in front of the far half of the ring.
  const mid = toPicture(lens, t), front = spot(tilt, 0, radius), behind = (p: Spot) => (mid.x - p.x) * (front.x - mid.x) + (mid.y - p.y) * (front.y - mid.y)
  const cube = outline(Array.from({ length: 8 }, (_, i) => toPicture(lens, placeOf(pose, [i & 1 ? 1.5 : -1.5, i & 2 ? 1.5 : -1.5, i & 4 ? 1.5 : -1.5]))))
  const hides = cube.flatMap((p, i) => {
    const q = cube[(i + 1) % cube.length], v = behind(p), w = behind(q)
    return [...(v >= 0 ? [p] : []), ...(v * w < 0 ? [{ x: p.x + ((q.x - p.x) * v) / (v - w), y: p.y + ((q.y - p.y) * v) / (v - w) }] : [])]
  })
  return `<clipPath id="cube-behind"><path clip-rule="evenodd" d="M-999-999H1999V1999H-999Z${pathOf(hides)}"/></clipPath><g clip-path="url(#cube-behind)">${arrow}</g>`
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
