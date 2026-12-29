import { CUBE_LOOK } from '../../../../config/cube/cubeColors.ts'
import { FACELETS, tangentPair, type Vec } from '../cubeModel.ts'
import { facingFrom, lensOf, placeOf, toPicture, type Lens, type Pose } from './cubePose.ts'
import type { Grid } from './scanSession.ts'

/** "Yes, I saw it." The layer is mirrored; the tick is not. */
const tick = (x: number, y: number, r: number): string =>
  `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(-r).toFixed(1)} ${r.toFixed(1)})"><circle r="1" fill="${CUBE_LOOK.arrow}" stroke="#fff" stroke-width="0.14"/><path d="M-0.42 0.02L-0.12 0.34L0.44 -0.32" fill="none" stroke="#fff" stroke-width="0.2" stroke-linecap="round" stroke-linejoin="round"/></g>`

/** A frame round each sticker that is found, stronger as it becomes certain; a tick when the side is in. SVG in the picture's own measure. */
export function marksOf({ spots, along, down, lit, done }: Grid): string {
  const at = (x: number, y: number, i: number, j: number) => `${(x + along[0] * i + down[0] * j).toFixed(1)} ${(y + along[1] * i + down[1] * j).toFixed(1)}`
  const cell = ({ x, y }: { x: number; y: number }, r = 0.37, c = 0.12) =>
    `M${at(x, y, -r + c, -r)}L${at(x, y, r - c, -r)}Q${at(x, y, r, -r)} ${at(x, y, r, -r + c)}L${at(x, y, r, r - c)}Q${at(x, y, r, r)} ${at(x, y, r - c, r)}L${at(x, y, -r + c, r)}Q${at(x, y, -r, r)} ${at(x, y, -r, r - c)}L${at(x, y, -r, -r + c)}Q${at(x, y, -r, -r)} ${at(x, y, -r + c, -r)}Z`
  const frames = spots.map((s, i) => {
    const d = cell(s)
    return lit[i]
      ? `<path data-cube-lit d="${d}" fill="none" stroke="${CUBE_LOOK.arrow}" stroke-width="2.6"/><path d="${d}" fill="none" stroke="#fff" stroke-width="1.1"/>`
      : `<path d="${d}" fill="none" stroke="#fff" stroke-width="0.8" stroke-opacity="0.55"/>`
  }).join('')
  if (!done) return `<g data-cube-grid>${frames}</g>`
  const { x, y } = spots[4], r = Math.hypot(along[0], along[1]) * 0.42
  return `<g data-cube-grid data-cube-done>${frames}${tick(x, y, r)}</g>`
}

/** The turn is seen: a tick in the middle of the cube, before the next arrow comes. `part` 0–1: how far it has got. */
export function seenOn(pose: Pose, lens: Lens, part: number): string {
  const { x, y } = toPicture(lens, pose.t), grown = Math.min(1, part * 5)
  return `<g data-cube-turn-seen opacity="${Math.min(1, (1 - part) * 4).toFixed(2)}">${tick(x, y, ((lens.f / pose.t[2]) * 0.8) * (0.6 + 0.4 * grown))}</g>`
}

/** The part of the picture that is on the screen: its middle in the picture's points, and how much larger it is shown. */
export interface View { x: number; y: number; scale: number }
/**
 * Held too far away: four corners stand still in the middle, as large as the cube should be, and a pale cube grows from
 * the real one until it fills them, waits there, and does it again. Two frames that ran out from the cube looked like a radar
 * (owner's iPad, 2026-12-29).
 */
const NEARER = { ms: 2400, grows: 0.5, stands: 0.85, cube: 3.5, to: 0.62, arm: 0.24, corner: 0.13 }
export function nearerOn({ x, y, size }: { x: number; y: number; size: number }, view: View, height: number, age: number): string {
  const wide = (height / view.scale) * NEARER.to, half = wide / 2, arm = wide * NEARER.arm, r = wide * NEARER.corner, line = wide * 0.028, own = Math.min(wide * 0.9, size * NEARER.cube)
  const n = (v: number) => v.toFixed(2)
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
    const cx = view.x + i * half, cy = view.y + j * half
    return `M${n(cx - i * arm)} ${n(cy)}L${n(cx - i * r)} ${n(cy)}Q${n(cx)} ${n(cy)} ${n(cx)} ${n(cy - j * r)}L${n(cx)} ${n(cy - j * arm)}`
  }).join('')
  const t = (age % NEARER.ms) / NEARER.ms, k = Math.min(1, t / NEARER.grows), out = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2, shown = Math.min(1, t * 8, Math.max(0, (1 - t) / (1 - NEARER.stands)))
  const s = own + (wide * 0.94 - own) * out, mx = x + (view.x - x) * out, my = y + (view.y - y) * out
  // One side of a cube, so it is the cube that gets large and not just a square.
  const cells = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<rect x="${n(mx + s * ((i % 3) / 3 - 0.48))}" y="${n(my + s * (Math.floor(i / 3) / 3 - 0.48))}" width="${n(s * 0.293)}" height="${n(s * 0.293)}" rx="${n(s * 0.045)}"/>`).join('')
  const square = `<g data-cube-grows fill="${CUBE_LOOK.arrowCasing}" fill-opacity="0.22" stroke="${CUBE_LOOK.arrowCasing}" stroke-width="${n(line * 0.55)}" opacity="${shown.toFixed(2)}">${cells}</g>`
  return `<g data-cube-nearer opacity="${Math.min(1, age / 250).toFixed(2)}">${square}<g fill="none" stroke-linecap="round"><path d="${corners}" stroke="${CUBE_LOOK.arrowCasing}" stroke-width="${n(line * 1.7)}"/><path d="${corners}" stroke="${CUBE_LOOK.arrow}" stroke-width="${n(line)}"/></g></g>`
}

/** Nobody holds a cube up: where it belongs, as a drawing of one, breathing slowly. */
const HERE = { at: [0, 0, 10] as Vec, r: [0.819, 0, 0.574, -0.233, -0.914, 0.333, 0.524, -0.407, -0.748], half: 0.41 }
export function holdHere(width: number, height: number, now: number, shown: number, view: View = { x: width / 2, y: height / 2, scale: 1 }): string {
  const lens = lensOf(width, height), pose: Pose = { r: HERE.r, t: HERE.at }
  const frames = FACELETS.filter((f) => facingFrom(pose, f.pos, f.normal) > 0).map((f) => {
    const [a, b] = tangentPair(f.face), at = (u: number, v: number) => {
      const p = toPicture(lens, placeOf(pose, [0, 1, 2].map((i) => f.pos[i] + f.normal[i] * 0.5 + (a[i] * u + b[i] * v) * HERE.half) as unknown as Vec))
      return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`
    }
    return `<path d="M${at(-1, -1)}L${at(1, -1)}L${at(1, 1)}L${at(-1, 1)}Z"/>`
  }).join('')
  // In the middle of what is on the screen, also when that is only a part of the picture.
  return `<g data-cube-here transform="translate(${view.x.toFixed(1)} ${view.y.toFixed(1)}) scale(${(1 / view.scale).toFixed(3)}) translate(${-width / 2} ${-height / 2})" fill="${CUBE_LOOK.arrow}" fill-opacity="0.22" stroke="#fff" stroke-width="1.5" stroke-linejoin="round" opacity="${(shown * (0.8 + 0.2 * Math.sin(now / 520))).toFixed(2)}">${frames}</g>`
}
