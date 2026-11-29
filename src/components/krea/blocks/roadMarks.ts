// Road markings for asphalt tiles (owner KZR8Y 2026-11-29: "Vejen skal være tre blokke bred … så kan der
// også være køretøjer i hver vognbane"). Pure: which white lines one asphalt cell gets, read from its
// neighbours, so a strip of asphalt reads as a ROAD at any width.
//
//   - Each road cell knows which way it RUNS (its facing, set when the 3-wide piece is laid); the
//     contiguous road cells ACROSS running the same way are its width. 1-4 wide is a road; a multiple of
//     3 is roads side by side, each with its own lines; any other wider patch (a plaza) stays plain. Where a crossing road meets a side (a junction), that side gets no edge line and the
//     row no centre dash; the far side keeps its line (owner 2026-11-29: the line broke at a T).
//   - A solid edge line on each outer side (width >= 2); the dashed centre line only in the middle cell of
//     a whole 3-wide road (lanes on the two outer cells). A lone leftover cell stays plain.

export interface RoadMark {
  /** The road runs along x (else along z). */
  alongX: boolean
  /** Across offset from the cell's centre, in cells (−0.5 … 0.5), on the axis across the road. */
  across: number
  /** A solid edge line (else a centre dash). */
  solid: boolean
}

/** Room for the edge line inside the cell's outer edge. */
export const ROAD_EDGE_INSET = 0.1
const MAX_WIDTH = 4
const LOOK = 8

/** `road(x, z)`: null for no road there, else which way that cell runs. */
export function roadMarks(road: (x: number, z: number) => 'x' | 'z' | null, x: number, z: number): RoadMark[] {
  const axis = road(x, z)
  if (!axis) return []
  const alongX = axis === 'x'
  // The width counts road cells running the SAME way; a crossing road beyond a side is a junction mouth:
  // no edge line across it and no centre dash there, but the far side keeps its edge line.
  const across = (s: number, n: number) => road(alongX ? x : x + s * n, alongX ? z + s * n : z)
  const run = (s: number) => {
    let n = 0
    while (n < LOOK && across(s, n + 1) === axis) n++
    return n
  }
  const lo = run(-1), hi = run(1)
  const total = lo + hi + 1
  // Roads laid SIDE BY SIDE (a multiple of the 3-wide road) read as separate roads, each with its lines.
  const split = total > MAX_WIDTH && total % 3 === 0
  if (total > MAX_WIDTH && !split) return []
  const width = split ? 3 : total
  const i = split ? lo % 3 : lo
  const inner = split ? Math.floor(lo / 3) : 0
  const openLo = (!split || inner === 0) && across(-1, lo + 1) !== null
  const openHi = (!split || inner === total / 3 - 1) && across(1, hi + 1) !== null
  const marks: RoadMark[] = []
  if (width > 1 && i === 0 && !openLo) marks.push({ alongX, across: -0.5 + ROAD_EDGE_INSET, solid: true })
  if (width > 1 && i === width - 1 && !openHi) marks.push({ alongX, across: 0.5 - ROAD_EDGE_INSET, solid: true })
  // The centre dash only in a whole 3-wide road (a leftover strip after the eraser gets edges, no dash).
  if (!openLo && !openHi && width === 3 && i === 1) marks.push({ alongX, across: 0, solid: false })
  return marks
}
