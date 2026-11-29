// Road markings for asphalt tiles (owner KZR8Y 2026-11-29: "Vejen skal være tre blokke bred … så kan der
// også være køretøjer i hver vognbane"). Pure: which white lines one asphalt cell gets, read from its
// neighbours, so a strip of asphalt reads as a ROAD at any width.
//
//   - Each road cell knows which way it RUNS (its facing, set when the 3-wide piece is laid); the
//     contiguous road cells ACROSS that are its width. 1-4 wide is a road; wider (a crossing, a plaza) stays plain.
//   - Width 1: a dashed centre line. Width >= 2: a solid edge line on each outer side; the dashed centre
//     line sits in the middle cell (odd width - a 3-wide road: lanes on the two outer cells) or on the
//     seam between the two middle cells (even width).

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
  const run = (s: number) => {
    let n = 0
    while (n < LOOK && road(alongX ? x : x + s * (n + 1), alongX ? z + s * (n + 1) : z)) n++
    return n
  }
  const lo = run(-1), hi = run(1)
  const width = lo + hi + 1
  if (width > MAX_WIDTH) return []
  // The cell's place across the road: 0 at the low side (-z for a road along x, -x for one along z).
  const i = lo
  if (width === 1) return [{ alongX, across: 0, solid: false }]
  const marks: RoadMark[] = []
  if (i === 0) marks.push({ alongX, across: -0.5 + ROAD_EDGE_INSET, solid: true })
  if (i === width - 1) marks.push({ alongX, across: 0.5 - ROAD_EDGE_INSET, solid: true })
  if (width % 2 === 1 && i === (width - 1) / 2) marks.push({ alongX, across: 0, solid: false })
  if (width % 2 === 0 && i === width / 2 - 1) marks.push({ alongX, across: 0.5, solid: false })
  return marks
}
