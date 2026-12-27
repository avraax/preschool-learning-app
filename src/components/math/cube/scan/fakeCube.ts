import type { Face } from '../../../../config/cube/cubeColors.ts'
import { FACELETS, NORMAL, turnFace, type CubeState, type Turn, type Vec } from '../cubeModel.ts'
import { turnBy, type Lens, type Pose } from './cubePose.ts'
import type { Light, Pixels } from './facelets.ts'

/** A drawn picture of a cube in a room, for the tests: shaded sides, a busy room, noise, blur and fingers. */
const PAINT: Record<Face, Light> = { U: [226, 226, 218], R: [176, 26, 32], F: [18, 128, 62], D: [226, 190, 26], L: [232, 104, 20], B: [22, 62, 168] }
const BODY = [16, 16, 17], MARK = [30, 40, 110]
export interface Room { random: () => number; fingers?: readonly { x: number; y: number; rx: number; ry: number }[]; noise?: number; lamp?: Light; sticker?: number; empty?: boolean; /** The maker's mark on the white middle. */ mark?: boolean
  /** Other stickers than the usual ones, 0–255 as the camera gives them; the shade on them is then as on a real cube. */
  paint?: Readonly<Record<Face, readonly number[]>>
  /** A lamp mirrored in the cube, stronger to one side of a line through a point. */
  shine?: { much: number; angle: number; x: number; y: number; wide: number }
  /** One side is on its way round, so many degrees. */
  turning?: { turn: Turn; degrees: number } }

/** Its number, by place and outward direction. */
const AT = new Int8Array(27 * 27).fill(-1)
const spot = (x: number, y: number, z: number): number => (x + 1) * 9 + (y + 1) * 3 + z + 1
for (const f of FACELETS) AT[spot(...f.pos) * 27 + spot(...f.normal)] = f.index

/** The whole cube, or the side that is on its way round and the rest: each a block with its own directions, seen from `eye`. */
function partsOf({ r, t }: Pose, turning: Room['turning']) {
  const eyeOf = (m: readonly number[]) => [0, 1, 2].map((k) => -(m[k] * t[0] + m[3 + k] * t[1] + m[6 + k] * t[2]))
  const whole = { r, eye: eyeOf(r), low: [-1.5, -1.5, -1.5], high: [1.5, 1.5, 1.5] }
  if (!turning) return [whole]
  const n = NORMAL[turnFace(turning.turn)], axis = n.findIndex((v) => v !== 0), a = (-turning.degrees * Math.PI) / 180
  // Round `n`: what lies along it stays, the rest goes round.
  const round = (v: Vec): Vec => { const along = v[0] * n[0] + v[1] * n[1] + v[2] * n[2], c: Vec = [n[1] * v[2] - n[2] * v[1], n[2] * v[0] - n[0] * v[2], n[0] * v[1] - n[1] * v[0]]; return [0, 1, 2].map((i) => v[i] * Math.cos(a) + c[i] * Math.sin(a) + n[i] * along * (1 - Math.cos(a))) as unknown as Vec }
  const cols = ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as Vec[]).map((e) => turnBy(r, round(e))), m = [0, 1, 2].flatMap((i) => cols.map((c) => c[i]))
  const cut = (block: typeof whole, side: 'low' | 'high', at: number) => ({ ...block, [side]: block[side].map((v, k) => (k === axis ? at : v)) })
  const up = n[axis] > 0
  return [cut(whole, up ? 'high' : 'low', n[axis] * 0.5), cut({ ...whole, r: m, eye: eyeOf(m) }, up ? 'low' : 'high', n[axis] * 0.5)]
}
/** Light on top of a colour, both as the camera gives them. */
const lighter = (c: number, more: number): number => 255 * (Math.max(0, c / 255) ** 2.2 + more / 255) ** (1 / 2.2)

// Drawn some thousand times in one run of the tests, so nothing is made anew for a pixel.
export function fakeCube(cube: CubeState, pose: Pose, lens: Lens, w: number, h: number, room: Room): Pixels {
  const { random, noise = 7, lamp = [1, 0.95, 0.85], sticker = 0.84, fingers = [], paint = PAINT, shine } = room
  const boxes = Array.from({ length: 9 }, () => ({ x: random() * w, y: random() * h, w: 20 + random() * 90, h: 20 + random() * 90, c: [random() * 220, random() * 220, random() * 220] }))
  const raw = new Float32Array(w * h * 3), light = [-0.4, -0.75, -0.53]
  const parts = partsOf(pose, room.turning)
  const hit = [0, 0, 0], cell = [0, 0, 0], d = [0, 0, 0]
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let c0 = 150 + (x / w) * 50, c1 = 140 + (y / h) * 40, c2 = 128
    for (const b of boxes) if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) { c0 = b.c[0]; c1 = b.c[1]; c2 = b.c[2] }
    if (!room.empty) {
      const u = (x + 0.5 - lens.cx) / lens.f, v = (y + 0.5 - lens.cy) / lens.f
      let first = Infinity
      for (const { r, eye, low, high } of parts) {
        let near = -Infinity, far = Infinity, axis = 0
        for (let k = 0; k < 3; k++) {
          d[k] = r[k] * u + r[3 + k] * v + r[6 + k]
          const p = (low[k] - eye[k]) / d[k], q = (high[k] - eye[k]) / d[k]
          if (Math.min(p, q) > near) { near = Math.min(p, q); axis = k }
          far = Math.min(far, Math.max(p, q))
        }
        if (near < far && near > 0 && near < first) {
          first = near
          for (let k = 0; k < 3; k++) hit[k] = eye[k] + d[k] * near
          const side = d[axis] < 0 ? 1 : -1, inside = Math.abs(hit[axis]) < 1.49
          let most = 0, square = 0, middle = axis === 1 && side === 1
          for (let k = 0; k < 3; k++) {
            cell[k] = k === axis ? side : Math.max(-1, Math.min(1, Math.round(hit[k])))
            if (k === axis) continue
            const off = Math.abs(hit[k] - cell[k])
            most = Math.max(most, off); square += off * off
            if (cell[k] !== 0) middle = false
          }
          const lit = 0.45 + 0.6 * Math.max(0, r[axis] * side * light[0] + r[3 + axis] * side * light[1] + r[6 + axis] * side * light[2])
          const shade = room.paint ? lit ** (1 / 2.2) : lit, ring = Math.sqrt(square), mark = room.mark && middle && ring < 0.3 && ring > 0.16
          const ink = inside ? BODY : mark ? MARK : most < sticker / 2 ? paint[cube[AT[spot(cell[0], cell[1], cell[2]) * 27 + spot(axis === 0 ? side : 0, axis === 1 ? side : 0, axis === 2 ? side : 0)]] as Face] : BODY
          c0 = ink[0] * shade; c1 = ink[1] * shade; c2 = ink[2] * shade
          if (shine) {
            const s = 255 * shine.much * Math.max(0, Math.min(1, 0.5 + ((x - shine.x) * Math.cos(shine.angle) + (y - shine.y) * Math.sin(shine.angle)) / shine.wide))
            c0 = lighter(c0, s); c1 = lighter(c1, s); c2 = lighter(c2, s * 0.85)
          }
        }
      }
    }
    for (const f of fingers) if (((x - f.x) / f.rx) ** 2 + ((y - f.y) / f.ry) ** 2 < 1) { c0 = 205; c1 = 150; c2 = 120 }
    const i = (y * w + x) * 3
    raw[i] = c0 * lamp[0]; raw[i + 1] = c1 * lamp[1]; raw[i + 2] = c2 * lamp[2]
  }
  const data = new Uint8ClampedArray(w * h * 4)
  const row = w * 3
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++, i++) {
    let s = 0, n = 16
    if (x > 0 && y > 0 && x < w - 1 && y < h - 1) {
      s = raw[i - row - 3] + raw[i - row] * 2 + raw[i - row + 3] + raw[i - 3] * 2 + raw[i] * 4 + raw[i + 3] * 2 + raw[i + row - 3] + raw[i + row] * 2 + raw[i + row + 3]
    } else {
      n = 0
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h) continue
        const q = (dx ? 1 : 2) * (dy ? 1 : 2)
        s += raw[i + dy * row + dx * 3] * q; n += q
      }
    }
    data[(y * w + x) * 4 + k] = s / n + (random() - 0.5) * 2 * noise
  }
  return { data, width: w, height: h }
}

/** A pose turned by these degrees about the picture's x, y and z, starting with the front to the camera. */
export function poseAt(ax: number, ay: number, az: number, t: Vec): Pose {
  const rot = (d: number) => [Math.cos((d * Math.PI) / 180), Math.sin((d * Math.PI) / 180)]
  const [cx, sx] = rot(ax), [cy, sy] = rot(ay), [cz, sz] = rot(az)
  const mul = (a: number[], b: number[]) => [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]))
  const X = [1, 0, 0, 0, cx, -sx, 0, sx, cx], Y = [cy, 0, sy, 0, 1, 0, -sy, 0, cy], Z = [cz, -sz, 0, sz, cz, 0, 0, 0, 1]
  return { r: mul(mul(Z, mul(X, Y)), [1, 0, 0, 0, -1, 0, 0, 0, -1]), t }
}
