// Let eller tung's board — the zones sized from the room they REALLY have (useMeasuredField), and the
// seesaw's geometry from the MEASURED art (2026-12-20, alpha columns of the keyed WebPs). Pure,
// Node-importable: `vaegtLayout.test.ts` holds it against the device matrix and the physics.
//
//   wide:  [   seesaw   ] [tung]            (Let, Normal)
//          [  seesaw  ] [lettest][midten][tungest]   (Svær)
//   tall:  the seesaw over the plinth(s).

/** The plank art (918×139): seats at ±0.39 of its width from the centre, their surface at 35% of its
 *  height; the board's middle (the pivot) at 73%. The stand (663×691) has its pin at the top. */
export const PLANK_ASPECT = 918 / 139
export const SEAT_X = 0.39
export const SEAT_Y = 0.35
export const PIVOT_Y = 0.73
export const STAND_ASPECT = 663 / 691
/** The order plinths (738×415): three steps, cut at x = 247 and 486; each step's top as a share of height. */
export const STEP_TOPS = [0.747, 0.41, 0.07] as const
/** Each step's columns in the 738-wide render, inset a few px so no step shows a sliver of its neighbour. */
export const STEP_SPANS = [[0, 243], [251, 482], [490, 738]] as const
/** The widest step's aspect (fits every step in its zone). */
export const STEP_ASPECT = 248 / 415
/** The tung plinth (818×361), its flat top at ~4%. */
export const TUNG_ASPECT = 818 / 361
export const TUNG_TOP = 0.04

export const TILT_MAX_RAD = (18 * Math.PI) / 180
const MIN_OBJECT = 44

/** An object is drawn at its size: rank 1 small … 5 big (§3.2 — "big ≠ heavy" must be SEEN). */
export const sizeScale = (rank: number): number => 0.6 + 0.12 * rank

export interface SeesawGeometry {
  w: number
  h: number
  plankW: number
  plankH: number
  standW: number
  standH: number
  /** The pin the plank turns on. */
  pivotX: number
  pivotY: number
  /** The object size for rank 3 (sizeRank 1…5 scale from it). */
  base: number
}

export function seesawGeometry(w: number, h: number): SeesawGeometry {
  // Capped by the HEIGHT too: a long plank lifts its seat L·sin 18° — on a short phone field that pushed
  // a raised object out of the zone (vaegtLayout.test.ts, 844×390).
  const plankW = Math.min(w * 0.94, h * 1.85)
  const plankH = plankW / PLANK_ASPECT
  const standH = Math.min(h * 0.32, (w * 0.3) / STAND_ASPECT)
  const standW = standH * STAND_ASPECT
  const pivotX = w / 2
  const pivotY = h - standH * 0.97
  // A raised seat (18°) plus the biggest object (rank 5) must stay inside the zone.
  const headroom = pivotY - (PIVOT_Y - SEAT_Y) * plankH - SEAT_X * plankW * Math.sin(TILT_MAX_RAD) - 4
  const base = Math.max(MIN_OBJECT / sizeScale(1), Math.min(w * 0.22, h * 0.3, headroom / sizeScale(5)))
  return { w, h, plankW, plankH, standW, standH, pivotX, pivotY, base }
}

/**
 * Where a seat's surface is at tilt `deg` (CSS: positive = clockwise = the RIGHT side down). `side` -1 is
 * the left seat, +1 the right.
 */
export function seatPoint(g: SeesawGeometry, side: -1 | 1, deg: number): { x: number; y: number } {
  const t = (deg * Math.PI) / 180
  const L = SEAT_X * g.plankW
  const up = (PIVOT_Y - SEAT_Y) * g.plankH
  // Rotate the seat's offset (side·L, −up) about the pivot by t.
  const ox = side * L
  const oy = -up
  return { x: g.pivotX + ox * Math.cos(t) - oy * Math.sin(t), y: g.pivotY + ox * Math.sin(t) + oy * Math.cos(t) }
}

export interface VaegtLayout {
  areas: string
  columns: string
  rows: string
  gap: number
  seesaw: { w: number; h: number }
  plinth: { w: number; h: number }
  wide: boolean
}

export const VAEGT_GAP = 16

export function vaegtLayout(w: number, h: number, mode: 'pair' | 'trio'): VaegtLayout {
  const gap = Math.min(VAEGT_GAP, Math.max(6, Math.round(Math.min(w, h) * 0.03)))
  const wide = w >= h * 1.15
  const slots = mode === 'trio' ? 3 : 1
  if (wide) {
    // seesaw : plinths = 2.2 : 1 (pair) or 1.5 : 1.8 (trio) of the width.
    const [sv, pl] = mode === 'trio' ? [1.5, 1.8] : [2.2, 1]
    const u = Math.max(0, (w - slots * gap) / (sv + pl))
    const seesawW = Math.floor(Math.min(sv * u, h * 2.2))
    const plinthW = Math.floor((w - seesawW - slots * gap) / slots)
    const cols = [`${seesawW}px`, ...Array.from({ length: slots }, () => `${plinthW}px`)]
    const names = mode === 'trio' ? '"v p0 p1 p2"' : '"v p0"'
    // Not taller than the seesaw needs, so the scene sits in the middle of the field, not at its foot.
    const rowH = Math.floor(Math.min(h, seesawW * 0.8))
    return { areas: names, columns: cols.join(' '), rows: `${rowH}px`, gap, seesaw: { w: seesawW, h: rowH }, plinth: { w: plinthW, h: rowH }, wide }
  }
  const seesawH = Math.floor((h - gap) * 0.55)
  const rowH = Math.floor(h - gap - seesawH)
  const plinthW = Math.floor((w - (slots - 1) * gap) / slots)
  const names = mode === 'trio' ? '"v v v" "p0 p1 p2"' : '"v" "p0"'
  const cols = Array.from({ length: slots }, () => `${plinthW}px`).join(' ')
  return { areas: names, columns: cols, rows: `${seesawH}px ${rowH}px`, gap, seesaw: { w: Math.floor(w), h: seesawH }, plinth: { w: plinthW, h: rowH }, wide }
}

/** The tung plinth in a zone: its box (bottom-aligned) and where an object stands on it. */
export function tungPlinth(zw: number, zh: number, objMax: number) {
  const pw = Math.min(zw * 0.86, (zh - objMax) * TUNG_ASPECT * 0.9)
  const ph = pw / TUNG_ASPECT
  return { w: pw, h: ph, left: (zw - pw) / 2, top: zh - ph, standY: zh - ph + ph * TUNG_TOP }
}

/** Svær's step `k` in a zone: the crop box (bottom-aligned) and where an object stands on it. */
export function orderStep(k: 0 | 1 | 2, zw: number, zh: number, objMax: number) {
  // The tallest step stays under ~2/3 of the zone, so the objects on the steps read as big as on the seesaw.
  const ih = Math.max(0, Math.min((zw * 0.95) / STEP_ASPECT, (zh - objMax) / (1 - STEP_TOPS[2] + 0.02), zh * 0.66))
  const iw = (ih * (STEP_SPANS[k][1] - STEP_SPANS[k][0])) / 415
  return { w: iw, h: ih, left: (zw - iw) / 2, top: zh - ih, standY: zh - ih + ih * STEP_TOPS[k] }
}
