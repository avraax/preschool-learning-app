// Let eller tung's stage (the one-tap rebuild, owner 2026-12-20) — the seesaw standing in a sandbox on the
// garden lawn, level until the child's guess (nothing holds it visibly: blocks, posts and a pin were each
// tried and read as clutter or as a third object — owner + film 2026-12-20), then tipping until its heavy end
// TOUCHES the ground (a real seesaw doesn't stop halfway). Sized from the room the zone really has
// (useMeasuredField) and from the MEASURED art (alpha columns of the keyed WebPs). Pure, Node-importable:
// `vaegtLayout.test.ts` holds it against the device matrix and the physics.
//
//   ┌──────────────────────────────────┐
//   │     [obj]                [obj]   │   the objects on the seats, drawn at their SIZE (big ≠ heavy)
//   │  ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔  │   the plank, level
//   │               /\                 │   the stand in the middle, in a sandbox on the lawn
//   │▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒│   the ground
//   └──────────────────────────────────┘

/** The plank art (918×139): seats at ±0.39 of its width from the centre, their surface at 35% of its
 *  height; the board's middle (the pivot) at 73%. The stand (663×691) has its pin at the top. */
export const PLANK_ASPECT = 918 / 139
export const SEAT_X = 0.39
export const SEAT_Y = 0.35
export const PIVOT_Y = 0.73
export const STAND_ASPECT = 663 / 691
/** The ground band, as a share of the stage height. */
export const GROUND = 0.08
/** Never tip further than this, whatever the art's proportions. */
export const TILT_CAP_DEG = 24
const MIN_OBJECT = 44

/** An object is drawn at its size: rank 1 small … 5 big (§3.2 — "big ≠ heavy" must be SEEN). */
export const sizeScale = (rank: number): number => 0.6 + 0.12 * rank

export interface SeesawGeometry {
  w: number
  h: number
  /** The ground's top edge (the stand stands on it; the tipped end touches it). */
  groundY: number
  plankW: number
  plankH: number
  standW: number
  standH: number
  /** The pin the plank turns on. */
  pivotX: number
  pivotY: number
  /** How far the plank turns until its end touches the ground, in degrees. */
  contactDeg: number
  /** The object size for rank 3 (sizeRank 1…5 scale from it). */
  base: number
}

/** The angle at which the plank's end (its bottom corner) touches the ground. */
export function contactAngle(plankW: number, plankH: number, drop: number): number {
  // The end's bottom corner sits (W/2, d) from the pivot; turned by θ its height below the pivot is
  // (W/2)·sinθ + d·cosθ. Solve = drop: θ = asin(drop / R) − atan2(d, W/2).
  const half = plankW / 2
  const d = plankH * (1 - PIVOT_Y)
  const R = Math.hypot(half, d)
  const t = Math.asin(Math.min(1, drop / R)) - Math.atan2(d, half)
  return Math.min(TILT_CAP_DEG, Math.max(0, (t * 180) / Math.PI))
}

export function seesawGeometry(w: number, h: number): SeesawGeometry {
  const W = Math.max(w, 2 * MIN_OBJECT)
  const H = Math.max(h, 2 * MIN_OBJECT)
  const groundY = H * (1 - GROUND)
  // Not wider than it needs: on a long plank a hammer or a feather looked lost (film 2026-12-20).
  const plankW = Math.min(W * 0.8, H * 1.6)
  const plankH = plankW / PLANK_ASPECT
  // In proportion to the plank (a tall stand on a short plank tipped 24° in portrait; ~0.16 gives a real
  // seesaw's ~15–20°).
  const standH = Math.min(H * 0.3, (W * 0.28) / STAND_ASPECT, plankW * 0.16)
  const standW = standH * STAND_ASPECT
  const pivotX = W / 2
  const pivotY = groundY - standH * 0.97
  const contactDeg = contactAngle(plankW, plankH, groundY - pivotY)
  // A raised seat (at contact) plus the biggest object (rank 5) must stay inside the stage.
  const t = (contactDeg * Math.PI) / 180
  const seatUp = (PIVOT_Y - SEAT_Y) * plankH
  const raisedSeatY = pivotY - SEAT_X * plankW * Math.sin(t) - seatUp * Math.cos(t)
  const base = Math.max(MIN_OBJECT / sizeScale(1), Math.min(W * 0.2, H * 0.34, (raisedSeatY - 4) / sizeScale(5)))
  return {
    w: W, h: H, groundY, plankW, plankH, standW, standH, pivotX, pivotY, contactDeg,
    base,
  }
}

/**
 * Where a seat's surface is at tilt `deg` (CSS: positive = clockwise = the RIGHT side down). `side` -1 is
 * the left seat, +1 the right.
 */
export function seatPoint(g: SeesawGeometry, side: -1 | 1, deg: number): { x: number; y: number } {
  const t = (deg * Math.PI) / 180
  const L = SEAT_X * g.plankW
  const up = (PIVOT_Y - SEAT_Y) * g.plankH
  const ox = side * L
  const oy = -up
  return { x: g.pivotX + ox * Math.cos(t) - oy * Math.sin(t), y: g.pivotY + ox * Math.sin(t) + oy * Math.cos(t) }
}

/** Where the plank's end's bottom corner is at tilt `deg` — the tipped end must meet the ground. */
export function endPoint(g: SeesawGeometry, side: -1 | 1, deg: number): { x: number; y: number } {
  const t = (deg * Math.PI) / 180
  const ox = (side * g.plankW) / 2
  const oy = g.plankH * (1 - PIVOT_Y)
  return { x: g.pivotX + ox * Math.cos(t) - oy * Math.sin(t), y: g.pivotY + ox * Math.sin(t) + oy * Math.cos(t) }
}

/** The stage in the measured field: the whole field, capped to a seesaw's proportions. */
export function vaegtLayout(w: number, h: number): { w: number; h: number } {
  const W = Math.max(0, Math.floor(Math.min(w, h * 2.3)))
  // Up to as tall as wide: on a tall phone the seesaw then stands low in the garden with sky above it,
  // instead of floating mid-screen over a field of lawn (film 2026-12-20, 390×844).
  const H = Math.max(0, Math.floor(Math.min(h, W * 1.0)))
  return { w: W, h: H }
}

// ── The one tap, in time (ms after the tap). Order (owner, 2026-12-20, same as flyder): the experiment's
// sounds first — the plank creaks, the end THUNKS on the ground — THEN the voice. ──
/** A beat between the tap and the tip (the tap's own press registers first). */
export const TIP_DELAY_MS = 120
/** The plank tips. */
export const TIP_MS = 1000
/** When, within the tip, the end meets the ground (then one small rebound). */
export const CONTACT_AT = 0.72
/** The thunk's audible length (natur-vaegt-dunk.mp3, measured 550 ms). */
export const DUNK_SFX_MS = 550
/** The result is placed — and the voice starts — once the thunk has finished (+ a breath). */
export const RESOLVE_MS = Math.round(TIP_DELAY_MS + TIP_MS * CONTACT_AT + DUNK_SFX_MS + 60)
/** A new pair: the plank swings back to level, then the objects land. */
export const RESET_MS = 450
export const LAND_MS = 380
