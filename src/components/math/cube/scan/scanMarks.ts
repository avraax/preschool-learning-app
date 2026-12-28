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

/**
 * Held too far away: a frame grows out from the cube towards the child, again and again, as large as the cube should be.
 * Two of them after each other, so there is always one on its way.
 */
const NEARER = { ms: 1900, from: 5, to: 11, corner: 0.16 }
export function nearerOn(x: number, y: number, size: number, now: number): string {
  const frame = (late: number) => {
    const t = ((now + late * NEARER.ms) % NEARER.ms) / NEARER.ms, out = 1 - (1 - t) ** 2, s = size * (NEARER.from + (NEARER.to - NEARER.from) * out)
    const box = `x="${(x - s / 2).toFixed(1)}" y="${(y - s / 2).toFixed(1)}" width="${s.toFixed(1)}" height="${s.toFixed(1)}" rx="${(s * NEARER.corner).toFixed(1)}"`
    return `<g opacity="${Math.min(1, t * 6, (1 - t) * 2.2).toFixed(2)}"><rect ${box} stroke="${CUBE_LOOK.arrowCasing}" stroke-width="${(size * 0.42).toFixed(1)}"/><rect ${box} stroke="${CUBE_LOOK.arrow}" stroke-width="${(size * 0.26).toFixed(1)}"/></g>`
  }
  return `<g data-cube-nearer fill="none">${frame(0)}${frame(0.5)}</g>`
}

/** Nobody holds a cube up: where it belongs, as a drawing of one, breathing slowly. */
const HERE = { at: [0, 0, 10] as Vec, r: [0.819, 0, 0.574, -0.233, -0.914, 0.333, 0.524, -0.407, -0.748], half: 0.41 }
export function holdHere(width: number, height: number, now: number, shown: number): string {
  const lens = lensOf(width, height), pose: Pose = { r: HERE.r, t: HERE.at }
  const frames = FACELETS.filter((f) => facingFrom(pose, f.pos, f.normal) > 0).map((f) => {
    const [a, b] = tangentPair(f.face), at = (u: number, v: number) => {
      const p = toPicture(lens, placeOf(pose, [0, 1, 2].map((i) => f.pos[i] + f.normal[i] * 0.5 + (a[i] * u + b[i] * v) * HERE.half) as unknown as Vec))
      return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`
    }
    return `<path d="M${at(-1, -1)}L${at(1, -1)}L${at(1, 1)}L${at(-1, 1)}Z"/>`
  }).join('')
  return `<g data-cube-here fill="${CUBE_LOOK.arrow}" fill-opacity="0.22" stroke="#fff" stroke-width="1.5" stroke-linejoin="round" opacity="${(shown * (0.8 + 0.2 * Math.sin(now / 520))).toFixed(2)}">${frames}</g>`
}
