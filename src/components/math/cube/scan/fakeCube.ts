import type { Face } from '../../../../config/cube/cubeColors.ts'
import { FACELETS, type CubeState, type Vec } from '../cubeModel.ts'
import type { Lens, Pose } from './cubePose.ts'
import type { Light, Pixels } from './facelets.ts'

/** A drawn picture of a cube in a room, for the tests: shaded sides, a busy room, noise, blur and fingers. */
const PAINT: Record<Face, Light> = { U: [226, 226, 218], R: [176, 26, 32], F: [18, 128, 62], D: [226, 190, 26], L: [232, 104, 20], B: [22, 62, 168] }
export interface Room { random: () => number; fingers?: readonly { x: number; y: number; rx: number; ry: number }[]; noise?: number; lamp?: Light; sticker?: number; empty?: boolean; /** The maker's mark on the white middle. */ mark?: boolean }

export function fakeCube(cube: CubeState, pose: Pose, lens: Lens, w: number, h: number, room: Room): Pixels {
  const { random, noise = 7, lamp = [1, 0.95, 0.85], sticker = 0.84, fingers = [] } = room
  const at = new Map(FACELETS.map((f) => [`${f.pos.join()}|${f.normal.join()}`, f.index]))
  const boxes = Array.from({ length: 9 }, () => ({ x: random() * w, y: random() * h, w: 20 + random() * 90, h: 20 + random() * 90, c: [random() * 220, random() * 220, random() * 220] }))
  const raw = new Float32Array(w * h * 3), { r, t } = pose
  // The eye and the ray in the cube's own directions.
  const back = (v: Vec): Vec => [r[0] * v[0] + r[3] * v[1] + r[6] * v[2], r[1] * v[0] + r[4] * v[1] + r[7] * v[2], r[2] * v[0] + r[5] * v[1] + r[8] * v[2]]
  const eye = back([-t[0], -t[1], -t[2]]), light = [-0.4, -0.75, -0.53]
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let c: ArrayLike<number> = [150 + (x / w) * 50, 140 + (y / h) * 40, 128]
    for (const b of boxes) if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) c = b.c
    if (!room.empty) {
      const d = back([(x + 0.5 - lens.cx) / lens.f, (y + 0.5 - lens.cy) / lens.f, 1])
      let near = -Infinity, far = Infinity, axis = 0
      for (let k = 0; k < 3; k++) {
        const p = (-1.5 - eye[k]) / d[k], q = (1.5 - eye[k]) / d[k]
        if (Math.min(p, q) > near) { near = Math.min(p, q); axis = k }
        far = Math.min(far, Math.max(p, q))
      }
      if (near < far && near > 0) {
        const hit = [0, 1, 2].map((k) => eye[k] + d[k] * near), n = [0, 0, 0]
        n[axis] = Math.sign(hit[axis])
        const cell = hit.map((v, k) => (k === axis ? n[k] : Math.max(-1, Math.min(1, Math.round(v)))))
        const off = hit.map((v, k) => (k === axis ? 0 : Math.abs(v - cell[k])))
        const out = [0, 1, 2].map((i) => r[i * 3] * n[0] + r[i * 3 + 1] * n[1] + r[i * 3 + 2] * n[2])
        const shade = 0.45 + 0.6 * Math.max(0, out[0] * light[0] + out[1] * light[1] + out[2] * light[2])
        const mark = room.mark && axis === 1 && n[1] === 1 && cell.every((v, k) => k === 1 || v === 0) && Math.hypot(...off) < 0.3 && Math.hypot(...off) > 0.16
        const ink = mark ? [30, 40, 110] : Math.max(...off) < sticker / 2 ? PAINT[cube[at.get(`${cell.map((v) => v + 0).join()}|${n.map((v) => v + 0).join()}`)!] as Face] : [16, 16, 17]
        c = ink.map((v) => v * shade)
      }
    }
    for (const f of fingers) if (((x - f.x) / f.rx) ** 2 + ((y - f.y) / f.ry) ** 2 < 1) c = [205, 150, 120]
    for (let k = 0; k < 3; k++) raw[(y * w + x) * 3 + k] = c[k] * lamp[k]
  }
  const data = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) {
    let s = 0, n = 0
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const X = x + dx, Y = y + dy
      if (X < 0 || Y < 0 || X >= w || Y >= h) continue
      const q = (dx ? 1 : 2) * (dy ? 1 : 2)
      s += raw[(Y * w + X) * 3 + k] * q; n += q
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
