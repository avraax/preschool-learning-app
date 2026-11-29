// Road markings for asphalt tiles (owner KZR8Y 2026-11-29: "Vejen skal være tre blokke bred … så kan der
// også være køretøjer i hver vognbane"). Pure: which white lines one asphalt cell gets, read from its
// neighbours, so a strip of asphalt reads as a ROAD at any width.
//
//   - The road runs along the axis with the longer straight run through the cell; the shorter run is its
//     WIDTH. A width of 1–4 is a road; wider, or as wide as it is long (a plaza, a crossing), stays plain.
//   - Width 1: a dashed centre line. Width ≥ 2: a solid edge line on each outer side; the dashed centre
//     line sits in the middle cell (odd width — a 3-wide road: lanes on the two outer cells) or on the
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

export function roadMarks(isRoad: (x: number, z: number) => boolean, x: number, z: number): RoadMark[] {
  if (!isRoad(x, z)) return []
  const run = (dx: number, dz: number) => {
    let n = 0
    while (n < LOOK && isRoad(x + dx * (n + 1), z + dz * (n + 1))) n++
    return n
  }
  const west = run(-1, 0), east = run(1, 0), north = run(0, -1), south = run(0, 1)
  const lenX = west + east + 1, lenZ = north + south + 1
  if (lenX === lenZ) return []
  const alongX = lenX > lenZ
  const width = alongX ? lenZ : lenX
  if (width > MAX_WIDTH) return []
  // The cell's place across the road: 0 at the low side (−z for a road along x, −x for one along z).
  const i = alongX ? north : west
  const marks: RoadMark[] = []
  if (width === 1) return [{ alongX, across: 0, solid: false }]
  if (i === 0) marks.push({ alongX, across: -0.5 + ROAD_EDGE_INSET, solid: true })
  if (i === width - 1) marks.push({ alongX, across: 0.5 - ROAD_EDGE_INSET, solid: true })
  if (width % 2 === 1 && i === (width - 1) / 2) marks.push({ alongX, across: 0, solid: false })
  if (width % 2 === 0 && i === width / 2 - 1) marks.push({ alongX, across: 0.5, solid: false })
  return marks
}
