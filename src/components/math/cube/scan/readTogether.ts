/**
 * All looks at the six sides read as ONE cube: guess the cube, take each look's own light off by it, see what the
 * stickers cost then, and deal the pieces out again until nothing changes.
 */
import { FACES, type Face } from '../../../../config/cube/cubeColors.ts'
import type { CubeState } from '../cubeModel.ts'
import { STANDARD, type Layout } from './assemble.ts'
import { nearestCube, type Dealt } from './dealPieces.ts'
import { NOMINAL, apart, labOf, lumaOf, readSides, turnSide, type Light, type ReadSide, type SideSample } from './facelets.ts'
import { CUT, lampOf, shineAt, shineBetween, under, type Shine } from './lampLight.ts'

type Look = readonly (Light | null)[]
type Palette = Record<Face, Light>
export interface Together {
  cube: CubeState
  /** The sides in the order they came in, unturned, in the cube's colours. */
  read: ReadSide[]
  /** How much worse the nearest other cube is; less what a cube that cannot exist would be better. */
  margin: number
  /** How far all of it is from what was seen: six true sides drawn seldom over 30, before a real lamp up to 100. */
  cost: number
  /** How plainly the second clearest sticker says it is another colour. One is a glint; moved by hand they come in twos. */
  against: number
  /** The side that fits worst. */
  worst: Face
}

const ROUNDS = 6
const FAR = 60
/** So far off, these are not six sides of one cube. The first guess at the light may be further off. */
const MOST = [240, 170, 130]
const median = (xs: number[]) => xs.sort((a, b) => a - b)[xs.length >> 1]
const lettersOf = (cube: CubeState, f: number, quarters: number): Face[] => turnSide([...cube.slice(f * 9, f * 9 + 9)] as Face[], -quarters)
const FLAT: Shine = { k: 1, at: 0, right: 0, down: 0 }

/** The light of a look at a side with these letters. A sticker that fits badly is a finger, a glint or a wrong letter: it counts less the next time. */
function shineOf(look: Look, letters: readonly Face[], palette: Palette, lamp: Light): Shine {
  const own = letters.map((c) => palette[c]), flat = new Set(letters).size < 3
  let shine = shineBetween(own, look, lamp, undefined, flat) ?? FLAT
  for (let round = 0; round < 3; round++) {
    const worth = look.map((l, i) => { if (!l) return 0; const w = under(shine, i, own[i], lamp); return 1 / (1 + (Math.hypot(l[0] - w[0], l[1] - w[1], l[2] - w[2]) / 0.06) ** 2) })
    shine = shineBetween(own, look, lamp, worth, flat) ?? shine
  }
  return shine
}

/** `views`: the looks at each side, the sides in the order of `sides`; `letters`: which side each one is. */
export function readTogether(sides: readonly SideSample[], views: readonly (readonly Look[])[], layout: Layout = STANDARD, nth = 0): Together {
  // Letters are places; on a cube with other colours opposite each other a colour has another place.
  const placeOf = (c: Face) => FACES.find((p) => layout[p] === c)!
  const plain = readSides(sides, nth).map((r): ReadSide => ({ centre: placeOf(r.centre), colors: r.colors.map(placeOf) })), mine = FACES.map((f) => plain.findIndex((r) => r.centre === f))
  let letters: Face[][] = mine.map((s) => plain[s].colors), palette = Object.fromEntries(FACES.map((c) => {
    const own = sides.flatMap((s, n) => s.filter((_, i) => plain[n].colors[i] === c))
    return [c, [0, 1, 2].map((d) => median(own.map((l) => l[d])))]
  })) as unknown as Palette
  // The colours as they are, only in today's light: what a glare made of them is not their colour.
  const lamp0 = lampOf(palette.U), size = lumaOf(palette.U) / lumaOf(NOMINAL.U)
  palette = Object.fromEntries(FACES.map((c) => [c, palette[c].map((v, d) => (v + NOMINAL[layout[c]][d] * lamp0[d] * size) / 2)])) as unknown as Palette
  let best: Dealt & { letters: Face[][]; table: number[][][] } | null = null
  const been = new Set<string>()
  for (let round = 0; round < ROUNDS; round++) {
    const lamp = lampOf(palette.U)
    const shines = FACES.map((_, f) => views[mine[f]].map((look) => shineOf(look, letters[f], palette, lamp)))
    const own = FACES.map((): Light[] => []), cost = FACES.map((_, f) => {
      const sum = Array.from({ length: 9 }, () => FACES.map(() => 0)), weight = Array<number>(9).fill(0)
      views[mine[f]].forEach((look, v) => {
        const shine = shines[f][v], scale = Math.min(1, shine.k)
        look.forEach((l, i) => {
          if (!l) return
          const veil = shineAt(shine, i), w = 1 / (1 + (veil / (0.4 * Math.max(0.2, shine.k))) ** 2), seen = labOf([l[0] / scale, l[1] / scale, l[2] / scale])
          weight[i] += w
          FACES.forEach((c, n) => { const u = under(shine, i, palette[c], lamp); sum[i][n] += w * Math.min(FAR, apart(seen, labOf([u[0] / scale, u[1] / scale, u[2] / scale]))) ** 2 / 100 })
          if (Math.max(...l) < CUT && veil < 0.3) own[FACES.indexOf(letters[f][i])].push([0, 1, 2].map((d) => Math.max(0, l[d] - veil * lamp[d]) / shine.k) as unknown as Light)
        })
      })
      return sum.map((r, i) => r.map((x) => x / Math.max(1e-6, weight[i])))
    })
    const dealt = nearestCube(cost, MOST[Math.min(round, 2)])
    if (!dealt) break
    letters = FACES.map((_, f) => lettersOf(dealt.cube, f, dealt.quarters[f]))
    if (!best || dealt.cost < best.cost) best = { ...dealt, letters, table: cost }
    if (round > 0 && best.cost > MOST[2]) break
    const key = letters.flat().join('')
    if (been.has(key)) break
    been.add(key)
    palette = Object.fromEntries(FACES.map((c, n) => [c, own[n].length < 4 ? palette[c] : [0, 1, 2].map((d) => median(own[n].map((l) => l[d])))])) as unknown as Palette
  }
  if (!best) return { cube: '', cost: Infinity, against: Infinity, margin: 0, worst: FACES[0], read: plain }
  const { cube, cost, next, loose, letters: found, table } = best
  const own = found.map((side, f) => side.map((c, i) => table[f][i][FACES.indexOf(c)]))
  const against = own.flatMap((side, f) => side.map((v, i) => (i === 4 ? 0 : v - Math.min(...table[f][i])))).sort((a, b) => b - a)[1]
  const sums = own.map((side) => side.reduce((s, v) => s + v, 0))
  return { cube, cost, against, worst: FACES[sums.indexOf(Math.max(...sums))], margin: next - cost - (cost - loose), read: plain.map(({ centre }): ReadSide => ({ centre, colors: found[FACES.indexOf(centre)] })) }
}
