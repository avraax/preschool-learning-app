// Road markings for asphalt tiles (owner KZR8Y 2026-11-29: "Vejen skal være tre blokke bred … så kan der
// også være køretøjer i hver vognbane"). Pure: which white lines one asphalt cell gets, read from its
// neighbours, so a strip of asphalt reads as a ROAD at any width.
//
//   - Each road cell knows which way it RUNS (its facing, set when the 3-wide piece is laid); the
//     contiguous road cells ACROSS running the same way are its width. 1-4 wide is a road; a multiple of
//     3 is roads side by side, each with its own lines; any other wider patch (a plaza) stays plain.
//   - JUNCTIONS as in Denmark (owner 2026-11-29: "why don't the stripes continue?"): the main road keeps
//     its centre dash past a T, only its edge line breaks at the side road's mouth; a + crossing's middle
//     stays plain. The SIDE road ends in HAJTÆNDER (give-way triangles) across its incoming half (the lane
//     driving in, keeping right) where it meets a road running on past it on both sides (a T or a +) -
//     not at a plain corner.
//   - A solid edge line on each outer side (width >= 2); the dashed centre line only in the middle cell of
//     a whole 3-wide road (lanes on the two outer cells). A lone leftover cell stays plain.

export interface RoadMark {
  /** The road runs along x (else along z). */
  alongX: boolean
  /** Across offset from the cell's centre, in cells (−0.5 … 0.5), on the axis across the road. */
  across: number
  /** A solid edge line (else a centre dash). */
  solid: boolean
  /** HAJTÆNDER at the cell's end towards the main road, which lies this way (+1/-1) along the run. */
  teeth?: 1 | -1
  /** Teeth on only this half of the cell (−1 the low side across, +1 the high side); absent = the whole cell. */
  half?: 1 | -1
  /** A solid line ACROSS the run at this end (+1/-1) - the outer edge of a corner, carried round it. */
  end?: 1 | -1
  /** A dash shifted along its own direction by this much (cells) - the halves of a centre line's bend. */
  along?: number
}

/** Room for the edge line inside the cell's outer edge. */
export const ROAD_EDGE_INSET = 0.1
const MAX_WIDTH = 4
const LOOK = 8

/** `road(x, z)`: null for no road there, else which way that cell runs. */
/** One road cell's place across its road: its run, width, position, and which sides open onto another road. */
function shapeAt(road: (x: number, z: number) => 'x' | 'z' | null, x: number, z: number) {
  const axis = road(x, z)
  if (!axis) return null
  const alongX = axis === 'x'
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
  const width = split ? 3 : total
  const i = split ? lo % 3 : lo
  const inner = split ? Math.floor(lo / 3) : 0
  const openLo = (!split || inner === 0) && across(-1, lo + 1) !== null
  const openHi = (!split || inner === total / 3 - 1) && across(1, hi + 1) !== null
  // A CORNER end: exactly one side opens onto a road running the other way.
  const bend: 0 | 1 | -1 = openLo !== openHi && (openLo ? across(-1, lo + 1) : across(1, hi + 1)) !== axis ? (openLo ? -1 : 1) : 0
  return { axis, alongX, lo, hi, total, split, width, i, openLo, openHi, bend, plaza: total > MAX_WIDTH && !split }
}

/**
 * Which LANE a road cell is: +1 the low-side lane (its middle lies toward +across), -1 the high-side lane,
 * 0 the middle or not a whole 3-wide road. Lanes run on through a junction's rows.
 */
export function laneOf(road: (x: number, z: number) => 'x' | 'z' | null, x: number, z: number): 0 | 1 | -1 {
  const sh = shapeAt(road, x, z)
  if (!sh || sh.plaza || sh.width !== 3) return 0
  return sh.i === 0 ? 1 : sh.i === 2 ? -1 : 0
}

/** `road(x, z)`: null for no road there, else which way that cell runs. */
export function roadMarks(road: (x: number, z: number) => 'x' | 'z' | null, x: number, z: number): RoadMark[] {
  const sh = shapeAt(road, x, z)
  if (!sh || sh.plaza) return []
  const { axis, alongX, lo, hi, width, i, openLo, openHi } = sh
  const marks: RoadMark[] = []
  if (width > 1 && i === 0 && !openLo) marks.push({ alongX, across: -0.5 + ROAD_EDGE_INSET, solid: true })
  if (width > 1 && i === width - 1 && !openHi) marks.push({ alongX, across: 0.5 - ROAD_EDGE_INSET, solid: true })
  // A BEND (owner 2026-11-29: "shouldn't the dotted lines follow the bend?"): where this road ends within
  // two cells in a corner, its centre line turns in the corner's middle cell into the joining road -
  // nothing in the last cell, half a dash each way in the middle one, a dash across on the joining side.
  let bendS: 0 | 1 | -1 = 0, bendSide: 0 | 1 | -1 = 0, dist = 0
  if (width === 3)
    for (const s of [-1, 1] as const) {
      let d = 0
      while (d < 3 && road(alongX ? x + s * (d + 1) : x, alongX ? z : z + s * (d + 1)) === axis) d++
      if (d > 2 || road(alongX ? x + s * (d + 1) : x, alongX ? z : z + s * (d + 1)) !== null) continue
      const end = shapeAt(road, alongX ? x + s * d : x, alongX ? z : z + s * d)
      if (end?.bend) {
        bendS = s
        bendSide = end.bend
        dist = d
      }
    }
  if (bendS && dist <= 1) {
    if (dist === 1 && i === 1) {
      marks.push({ alongX, across: 0, solid: false, along: -bendS * 0.25 })
      marks.push({ alongX: !alongX, across: 0, solid: false, along: bendSide * 0.25 })
    }
    if (dist === 1 && i === (bendSide < 0 ? 0 : 2)) marks.push({ alongX: !alongX, across: 0, solid: false })
  } else if (!(openLo && openHi) && width === 3 && i === 1) {
    // The centre dash only in a whole 3-wide road (a leftover strip after the eraser gets edges, no dash);
    // it carries on past a T (one side open), not through the middle of a + (both open).
    marks.push({ alongX, across: 0, solid: false })
  }
  // Give-way teeth: the next cell along the run is a road running the OTHER way, and that road goes on past
  // this road's whole width on both sides.
  for (const s of [-1, 1] as const) {
    const ax = alongX ? x + s : x, az = alongX ? z : z + s
    const main = road(ax, az)
    if (!main || main === axis) continue
    const past = (o: number) => road(alongX ? ax : ax + o, alongX ? az + o : az) === main
    if (!(past(-lo - 1) && past(hi + 1))) continue
    // Only across the INCOMING half - the lane driving towards the main road, on its right (Denmark,
    // owner 2026-11-29: "only supposed to go half way over"). Heading +x the right is +z (high side);
    // heading +z it is -x (low side).
    const lowIn = alongX ? s < 0 : s > 0
    const mid = width / 2
    const from = lowIn ? i : width - 1 - i // this cell's distance into the road from the incoming side
    if (from + 1 <= mid) marks.push({ alongX, across: 0, solid: false, teeth: s })
    else if (from < mid) marks.push({ alongX, across: 0, solid: false, teeth: s, half: lowIn ? -1 : 1 })
  }
  // A CORNER's outer edge: the road ENDS here and a road running the other way joins on exactly one side -
  // the line goes round the outside of the bend.
  if (sh.bend)
    for (const s of [-1, 1] as const) if (road(alongX ? x + s : x, alongX ? z : z + s) === null) marks.push({ alongX, across: 0, solid: true, end: s })
  return marks
}
