/**
 * Which cube that CAN exist is nearest to what was seen — exactly, not the first good one: the pieces are dealt out slot
 * by slot, and the deals are kept apart by what decides whether a cube can exist (order of the pieces, twists, flips).
 * `cost[side][sticker][colour]`, the sides in place order but each turned any way up.
 */
import { FACES, type Face } from '../../../../config/cube/cubeColors.ts'
import { CORNER_SLOTS, EDGE_SLOTS, slotFacelet, type CubeState } from '../cubeModel.ts'
import { assignCheapest, turnSide } from './facelets.ts'

export interface Dealt {
  cube: CubeState
  /** How often each side has to be turned to lie as it does in the cube. */
  quarters: number[]
  cost: number
  /** What the nearest cube costs that would look different. No more than `cost + NEAR`. */
  next: number
  /** What the pieces would cost if one could be twisted by hand. */
  loose: number
}
/** A cube this much further off is no rival at all. */
const NEAR = 40
const SAME = 1e-7
/**
 * So many ways to turn the sides are looked at to the end, the likeliest first, and so many with the corners alone. For six
 * true sides the right one was among the first 6, and all was said after 21; the rest is nonsense that would hold up the picture.
 */
const DEALS = { whole: 24, corners: 150 }

const IN_ORDER = [0, 1, 2, 3, 4, 5, 6, 7, 8]
const TURNED = [0, 1, 2, 3].map((q) => turnSide(IN_ORDER, q))
const place = (f: Face) => FACES.indexOf(f)
const kind = (slots: readonly (readonly Face[])[]) => {
  const n = slots.length, ways = slots[0].length, masks = 1 << n, states = masks * 2 * ways
  return {
    n, ways, masks,
    slots: slots.map((slot) => ({ faces: slot.map(place), cells: slot.map((f) => slotFacelet(slot, f) % 9) })),
    // The two cheapest ways into every state, and where each came from.
    cost: new Float64Array(states * 2), from: new Int32Array(states * 2),
  }
}
type Kind = ReturnType<typeof kind>
const CORNERS = kind(CORNER_SLOTS), EDGES = kind(EDGE_SLOTS)
const COUNT = Uint8Array.from({ length: 4096 }, (_, m) => { let c = 0; for (let x = m; x; x &= x - 1) c++; return c })

/** For each slot and each way its sides can be turned: what every piece costs there, every way round. */
function tablesOf({ n, ways, slots }: Kind, cost: readonly (readonly (readonly number[])[])[]): { all: Float64Array[][]; least: Float64Array[][]; low: Float64Array[] } {
  const all = slots.map(({ faces, cells }) => Array.from({ length: 4 ** ways }, (_, code) => {
    const row = new Float64Array(n * ways)
    slots.forEach((piece, p) => {
      for (let twist = 0; twist < ways; twist++) for (let j = 0; j < ways; j++) row[p * ways + twist] += cost[faces[j]][TURNED[(code >> (j * 2)) & 3][cells[j]]][piece.faces[(j + twist) % ways]]
    })
    return row
  }))
  const least = all.map((codes) => codes.map((row) => Float64Array.from({ length: n }, (_, p) => { let m = Infinity; for (let t = 0; t < ways; t++) m = Math.min(m, row[p * ways + t]); return m })))
  return { all, least, low: least.map((codes) => Float64Array.from(codes, (row) => Math.min(...row))) }
}
const codeOf = (faces: readonly number[], quarters: readonly number[]) => faces.reduce((c, f, j) => c | (quarters[f] << (j * 2)), 0)

/** Every way to give each slot a piece that stays under `limit`; per order (even, odd) and twist the two cheapest. */
function deal(k: Kind, rows: readonly Float64Array[], limit: number): void {
  const { n, ways, masks, cost, from } = k, wide = 2 * ways
  // What the slots still to come cost at least.
  const rest = new Float64Array(n + 1)
  for (let i = n - 1; i >= 0; i--) rest[i] = rest[i + 1] + Math.min(...rows[i])
  cost.fill(Infinity)
  cost[0] = 0
  for (let mask = 0; mask < masks - 1; mask++) {
    const row = rows[COUNT[mask]], most = limit - rest[COUNT[mask]]
    for (let s = 0; s < wide; s++) for (let rank = 0; rank < 2; rank++) {
      const at = (mask * wide + s) * 2 + rank, c = cost[at]
      if (c >= most) break
      const odd = s >= ways ? 1 : 0, twist = s % ways
      for (let p = 0; p < n; p++) {
        if (mask & (1 << p)) continue
        const after = odd ^ (COUNT[mask >> (p + 1)] & 1)
        for (let t = 0; t < ways; t++) {
          const sum = c + row[p * ways + t], to = ((mask | (1 << p)) * wide + after * ways + (twist + t) % ways) * 2
          if (sum < cost[to]) { cost[to + 1] = cost[to]; from[to + 1] = from[to]; cost[to] = sum; from[to] = at * 64 + p * ways + t }
          else if (sum < cost[to + 1]) { cost[to + 1] = sum; from[to + 1] = at * 64 + p * ways + t }
        }
      }
    }
  }
}
const endOf = (k: Kind, odd: number, twist: number, rank = 0) => ((k.masks - 1) * 2 * k.ways + odd * k.ways + twist) * 2 + rank

/** Null when every cube costs more than `most`: then it is not worth knowing which. */
export function nearestCube(cost: readonly (readonly (readonly number[])[])[], most = Infinity): Dealt | null {
  const kinds = [CORNERS, EDGES], tables = kinds.map((k) => tablesOf(k, cost))
  const middles = FACES.reduce((s, _, f) => s + cost[f][4][f], 0)
  const ways = Array.from({ length: 4096 }, (_, n) => {
    const quarters = FACES.map((_f, i) => (n >> (i * 2)) & 3)
    let low = 0
    kinds.forEach((k, g) => k.slots.forEach((s, i) => { low += tables[g].low[i][codeOf(s.faces, quarters)] }))
    return { quarters, low }
  }).sort((a, b) => a.low - b.low)
  // Sides of one colour look alike any way up: those ways cost the very same, and one of them says it all.
  const begun = new Set<number>()
  let dealt = 0
  const best: Dealt = { cube: '', quarters: [], cost: Infinity, next: Infinity, loose: Infinity }
  for (const { quarters, low } of ways) {
    if (low >= Math.min(best.next, best.cost + NEAR, most)) break
    const codes = kinds.map((k) => k.slots.map((s) => codeOf(s.faces, quarters)))
    const alone = kinds.map((k, g) => { const rows = k.slots.map((_, i) => tables[g].least[i][codes[g][i]]) as unknown as number[][]; return assignCheapest(rows).reduce((s, p, i) => s + rows[i][p], 0) })
    const free = alone[0] + alone[1]
    best.loose = Math.min(best.loose, free)
    const limit = Math.min(best.next, best.cost + NEAR, most)
    if (free >= limit) continue
    const at = (g: number, odd: number, rank: number) => kinds[g].cost[endOf(kinds[g], odd, 0, rank)]
    const run = (g: number) => deal(kinds[g], kinds[g].slots.map((_, i) => tables[g].all[i][codes[g][i]]), limit - alone[1 - g])
    // The corners are quick, and mostly say already that it is too dear.
    const way = Math.round(free * 1e6)
    if (begun.has(way)) continue
    if (begun.add(way).size > DEALS.corners) { best.next = best.cost; break }
    run(0)
    if (Math.min(at(0, 0, 0), at(0, 1, 0)) + alone[1] >= limit) continue
    if (++dealt > DEALS.whole) { best.next = best.cost; break }
    run(1)
    for (const odd of [0, 1]) for (const [c, e] of [[0, 0], [0, 1], [1, 0]]) {
      const sum = at(0, odd, c) + at(1, odd, e)
      // The very same cost: the same stickers, only put together another way. `assemble` finds those.
      if (sum >= limit || Math.abs(sum - best.cost) < SAME) continue
      if (sum >= best.cost) { best.next = Math.min(best.next, sum); continue }
      const state = FACES.flatMap((f) => Array<string>(9).fill(f))
      ;[c, e].forEach((rank, g) => {
        const k = kinds[g]
        let here = endOf(k, odd, 0, rank)
        for (let i = k.n - 1; i >= 0; i--) {
          const step = k.from[here], p = Math.floor((step & 63) / k.ways), t = (step & 63) % k.ways
          k.slots[i].faces.forEach((f, j) => { state[f * 9 + k.slots[i].cells[j]] = FACES[k.slots[p].faces[(j + t) % k.ways]] })
          here = step >> 6
        }
      })
      best.next = best.cost
      best.cost = sum
      best.cube = state.join('')
      best.quarters = quarters
    }
  }
  if (best.cost === Infinity) return null
  best.next = Math.min(best.next, best.cost + NEAR)
  return { ...best, cost: best.cost + middles, next: best.next + middles, loose: best.loose + middles }
}
