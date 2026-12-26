/**
 * Six sides read as ONE cube (owner's first real try, 2026-12-26) — pure.
 *
 * `readSides` names every sticker by its colour and only then asks whether the cube can exist, so one glare
 * spot ruins all of it: a white sticker in a warm room is pinker than the red-orange beside it. A cube has
 * only 20 loose pieces, though, each of them once. Here the PIECES are dealt out instead, for every way the
 * six sides can have been turned, and the deal that lies nearest to the colours seen wins. On the owner's
 * pictures that found the cube with 9 of 54 stickers misread by colour alone.
 *
 * `margin` is how much worse the next DIFFERENT reading is. A small one is never acted on.
 */
import { FACES, type Face } from '../../../../config/cube/cubeColors.ts'
import { CORNER_SLOTS, EDGE_SLOTS, cubeProblem, slotFacelet, type CubeState } from '../cubeModel.ts'
import { NOMINAL, assignCheapest, labOf, lumaOf, readSides, turnSide, type Light, type ReadSide, type SideSample } from './facelets.ts'

export interface WholeRead {
  /** The same six sides in the same order, unturned, with the colours the pieces give them. */
  read: ReadSide[]
  cube: CubeState
  margin: number
  /** How strongly the clearest sticker says the pieces are wrong about it: a corner twisted by hand, or a sticker moved. */
  against: number
}

type Lab = readonly [number, number, number]
/** Beyond this a sticker is simply wrong; how wrong (a lamp's mirror image) says nothing more. */
const FAR = 60
const apart = (a: Lab, b: Lab) => Math.min(FAR, Math.hypot((a[0] - b[0]) * 0.55, a[1] - b[1], a[2] - b[2]))
const median = (xs: number[]) => xs.sort((a, b) => a - b)[xs.length >> 1]
const k = (f: Face) => FACES.indexOf(f)
const IN_ORDER = [0, 1, 2, 3, 4, 5, 6, 7, 8]
const TURNED = [0, 1, 2, 3].map((q) => turnSide(IN_ORDER, q))

const GROUPS = [CORNER_SLOTS, EDGE_SLOTS].map((slots) => slots.map((slot) => ({
  faces: slot.map(k), cells: slot.map((f) => slotFacelet(slot, f) % 9),
})))

interface Fit { cost: number; twist: number }
interface Deal { quarters: number[]; cost: number; cube: CubeState; next: number }

/** Every way the sides can be turned, each with its best deal of pieces, the cheapest first. */
function deals(labs: readonly (readonly Lab[])[], anchors: readonly Lab[], without = -1, placed = false): Deal[] {
  const cost = labs.map((side, f) => side.map((l) => anchors.map((a) => (f === without ? 0 : apart(l, a) ** 2 / 100))))
  // A place only feels the two or three sides it lies on: 16 or 64 tables instead of 4096.
  const tables = GROUPS.map((slots) => slots.map(({ faces, cells }) =>
    Array.from({ length: 4 ** faces.length }, (_, code) => slots.map((piece): Fit => {
      let best: Fit = { cost: Infinity, twist: 0 }
      for (let twist = 0; twist < faces.length; twist++) {
        let sum = 0
        faces.forEach((f, j) => { sum += cost[f][TURNED[(code >> (j * 2)) & 3][cells[j]]][piece.faces[(j + twist) % faces.length]] })
        if (sum < best.cost) best = { cost: sum, twist }
      }
      return best
    }))))
  const codeOf = (faces: readonly number[], quarters: readonly number[]) => faces.reduce((c, f, j) => c | (quarters[f] << (j * 2)), 0)
  const all = Array.from({ length: placed ? 1 : 4096 }, (_, n) => {
    const quarters = FACES.map((_f, i) => (n >> (i * 2)) & 3)
    let least = 0
    GROUPS.forEach((slots, g) => slots.forEach((s, i) => { least += Math.min(...tables[g][i][codeOf(s.faces, quarters)].map((x) => x.cost)) }))
    return { quarters, least }
  }).sort((a, b) => a.least - b.least)
  const out: Deal[] = []
  let tenth = Infinity
  for (const { quarters, least } of all) {
    // No deal can beat its own lower bound, and only the first few matter.
    if (least > tenth) break
    const state = FACES.flatMap((f) => Array<string>(9).fill(f))
    let sum = 0
    const swaps: number[] = []
    GROUPS.forEach((slots, g) => {
      const table = slots.map((s, i) => tables[g][i][codeOf(s.faces, quarters)])
      const given = assignCheapest(table.map((row) => row.map((x) => x.cost)))
      given.forEach((p, i) => {
        sum += table[i][p].cost
        slots[i].faces.forEach((f, j) => { state[f * 9 + slots[i].cells[j]] = FACES[slots[p].faces[(j + table[i][p].twist) % slots[i].faces.length]] })
        // The other ways one step away: these two pieces the other way round …
        for (let o = 0; o < i; o++) swaps.push(table[i][given[o]].cost + table[o][p].cost - table[i][p].cost - table[o][given[o]].cost)
        // … or this one twisted where it is.
        for (let twist = 0; twist < slots[i].faces.length; twist++) if (twist !== table[i][p].twist) {
          swaps.push(slots[i].faces.reduce((c, f, j) => c + cost[f][TURNED[quarters[f]][slots[i].cells[j]]][slots[p].faces[(j + twist) % slots[i].faces.length]], 0) - table[i][p].cost)
        }
      })
    })
    swaps.sort((a, b) => a - b)
    // One step alone never gives another cube that can exist: it takes two.
    out.push({ quarters, cost: sum, cube: state.join(''), next: swaps[0] + swaps[1] })
    out.sort((a, b) => a.cost - b.cost)
    if (out.length > 10) { out.pop(); tenth = out[9].cost }
  }
  return out
}

const sideOf = (cube: CubeState, f: number, quarters: number): Face[] => turnSide([...cube.slice(f * 9, f * 9 + 9)] as Face[], -quarters)
const seenAs = (d: Deal) => FACES.map((_, f) => sideOf(d.cube, f, d.quarters[f]).join('')).join('')

/** The six sides in place order, in the light of today. */
function seen(sides: readonly SideSample[], placed = false): { letters: Face[]; labs: Lab[][]; /** In the light of a plain lamp. */ lit: Light[][] } {
  const letters = placed ? [...FACES] : readSides(sides).map((r) => r.centre)
  const mine = FACES.map((f) => sides[letters.indexOf(f)])
  const gain = mine[0][4].map((v, c) => NOMINAL.U[c] / Math.max(v, 0.004))
  const lit = mine.map((s) => s.map((l) => l.map((v, c) => v * gain[c]) as unknown as Light))
  return { letters, lit, labs: lit.map((s) => s.map(labOf)) }
}

/** The sides by how much better the other five fit without them: the first is the one to look at again. */
export function oddestSides(sides: readonly SideSample[]): Face[] {
  const { labs } = seen(sides), anchors = labs.map((s) => s[4])
  const left = FACES.map((f, i) => ({ f, cost: deals(labs, anchors, i)[0].cost }))
  return left.sort((a, b) => a.cost - b.cost).map((x) => x.f)
}

/**
 * Null when nothing that can exist is among the nearest. Colours in the usual places only. `placed`: the sides are
 * in place order and the right way up already (the cube was followed while it was turned round).
 */
export function readWhole(sides: readonly SideSample[], placed = false): WholeRead | null {
  const { letters, labs: raw, lit } = seen(sides, placed)
  let labs = raw, anchors: Lab[] = labs.map((s) => s[4])
  let found: Deal[] = []
  // Twice (thrice when each side has its own light): first against the six centres, then against the colours as they turned out to look today.
  const rounds = placed ? 3 : 2
  for (let round = 0; round < rounds; round++) {
    found = deals(labs, anchors, -1, placed)
    if (round === rounds - 1) break
    const guess = found.find((d) => cubeProblem(d.cube) === null) ?? found[0]
    const group: Lab[][] = labs.map((s) => [s[4]])
    FACES.forEach((_, f) => sideOf(guess.cube, f, guess.quarters[f]).forEach((c, i) => { if (i !== 4) group[k(c)].push(labs[f][i]) }))
    anchors = group.map((g) => [0, 1, 2].map((d) => median(g.map((l) => l[d]))) as unknown as Lab)
    if (!placed) continue
    // Followed round, each side was seen in a light of its own: even that out by what its stickers turned out to be.
    const bright = lit.map((s) => s.map(lumaOf))
    const usual = FACES.map((c) => median(FACES.flatMap((_, f) => sideOf(guess.cube, f, 0).flatMap((x, i) => (x === c ? [bright[f][i]] : [])))))
    const shade = FACES.map((_, f) => median(sideOf(guess.cube, f, 0).map((x, i) => bright[f][i] / Math.max(0.004, usual[k(x)]))))
    labs = lit.map((s, f) => s.map((l) => labOf(l.map((v) => v / Math.max(0.2, shade[f])) as unknown as Light)))
    const even: Lab[][] = FACES.map(() => [])
    FACES.forEach((_, f) => sideOf(guess.cube, f, 0).forEach((c, i) => even[k(c)].push(labs[f][i])))
    anchors = even.map((g) => [0, 1, 2].map((d) => median(g.map((l) => l[d]))) as unknown as Lab)
  }
  const best = found.find((d) => cubeProblem(d.cube) === null)
  if (!best) return null
  const other = found.find((d) => d !== best && seenAs(d) !== seenAs(best))
  // A nearer deal that cannot exist makes this one a guess: then the margin is below nought.
  const margin = Math.min(best.next, (other?.cost ?? Infinity) - best.cost)
  let against = 0
  const read = letters.map((c): ReadSide => {
    const f = k(c), colors = sideOf(best.cube, f, best.quarters[f])
    labs[f].forEach((l, i) => {
      if (i === 4) return
      const d = anchors.map((a) => apart(l, a))
      against = Math.max(against, d[k(colors[i])] - 3 * Math.min(...d.filter((_, x) => x !== k(colors[i]))))
    })
    return { centre: c, colors }
  })
  return { read, cube: best.cube, margin, against }
}
