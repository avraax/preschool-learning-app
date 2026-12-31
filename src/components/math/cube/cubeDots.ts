/**
 * "Look here" on the REAL cube (PRD 02 D8) — pure: a dot on each sticker of the piece that is to be found, and a ring of the
 * same kind round the place where it belongs. It shows no direction: which way to turn is the child's to find out.
 */
import { CUBE_LOOK } from '../../../config/cube/cubeColors.ts'
import { FACELETS, tangentPair, type Vec } from './cubeModel.ts'
import { facingFrom, placeOf, toPicture, type Lens, type Pose } from './scan/cubePose.ts'

/** In parts of a sticker. `ms`: it comes up softly, and then breathes a little. */
const DOT = { r: 0.2, ring: 0.36, line: 0.1, edge: 0.05, ms: 260, breath: 1700 }
/** A sticker seen more from the side than this is not pointed at. */
const LEAST = 0.18

const circle = (pose: Pose, lens: Lens, i: number, r: number): string => {
  const { pos, normal, face } = FACELETS[i], [a, b] = tangentPair(face)
  // It lies on the sticker, so it leans with it.
  return `M${Array.from({ length: 20 }, (_, k) => {
    const u = Math.cos((k * Math.PI) / 10) * r, v = Math.sin((k * Math.PI) / 10) * r
    const p = toPicture(lens, placeOf(pose, [0, 1, 2].map((d) => pos[d] + normal[d] * 0.52 + a[d] * u + b[d] * v) as unknown as Vec))
    return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`
  }).join('L')}Z`
}

export function dotsOn(pose: Pose, lens: Lens, { piece, place }: { piece: readonly number[]; place: readonly number[] }, age: number, fade = 1): string {
  const seen = (i: number) => facingFrom(pose, FACELETS[i].pos, FACELETS[i].normal) > LEAST, size = lens.f / pose.t[2]
  const grown = Math.max(0, Math.min(1, age / DOT.ms)), wide = 1 + 0.1 * Math.sin((age / DOT.breath) * 2 * Math.PI)
  const w = (part: number) => Math.max(1, size * part).toFixed(1)
  // Home already: a ring round its own dot says nothing more. And a ring round any sticker but a middle says "there", while the piece itself is
  // out of sight: it was taken for the piece.
  const there = !piece.length || piece.some(seen)
  const rings = place.filter((i) => seen(i) && !piece.includes(i) && (there || i % 9 === 4)).map((i) => { const d = circle(pose, lens, i, DOT.ring * grown); return `<path d="${d}" stroke="${CUBE_LOOK.arrowCasing}" stroke-width="${w(DOT.line + DOT.edge * 2)}"/><path d="${d}" stroke="${CUBE_LOOK.arrow}" stroke-width="${w(DOT.line)}"/>` }).join('')
  const dots = piece.filter(seen).map((i) => `<path d="${circle(pose, lens, i, DOT.r * grown * wide)}"/>`).join('')
  return `<g data-cube-dots="${piece.filter(seen).length}" opacity="${(grown * fade).toFixed(2)}"><g data-cube-rings fill="none">${rings}</g><g fill="${CUBE_LOOK.arrow}" stroke="${CUBE_LOOK.arrowCasing}" stroke-width="${w(DOT.edge)}">${dots}</g></g>`
}
