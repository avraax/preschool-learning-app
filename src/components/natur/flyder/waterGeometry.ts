// The stage's geometry (Synker eller flyder?, the 2026-12-20 flow rebuild) — pure, so `flyderLayout.test.ts`
// can hold every pose against every layout (WaterTub.tsx draws from these numbers, never its own).
//
//   ─┬──────●──────┬─   the clothesline between two posts; the object hangs from a peg (●) over its lane
//    │    [obj]    │
//   ┌┴─────────────┴┐   the glass tub
//   │~~~~~~~~~~~~~~~│   the surface: floaters rest IN it, never touching the hanging object
//   │               │
//   │▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒│   the sand: sinkers rest ON it, never touching a floater
//
// The object stays where it lands, in its lane, so the tub itself becomes the sorted result (floaters on
// top, sinkers on the bottom). LANES of them sit side by side; a new object hangs over the least recently
// used lane, and the one it lands on in the same layer fades as it lands.

/** The fall, in ms (one-shot, under the board lock). Reduced motion: a fade to the final pose. */
export const TEST_MS = 1400
export const TEST_MS_REDUCED = 400
/** When the falling object meets the water (the float/sink keyframes' first segment). */
export const IMPACT_AT = 0.34
/**
 * The splash sound's length (natur-flyder-plop.mp3, measured 910 ms; the bubbles go quiet at 300 ms). The
 * owner's order (2026-12-20): FIRST the plop, THEN the voice — so the result line, spoken when the fall
 * ends, must start after the plop has finished: TEST_MS ≥ impact + this (`flyderLayout.test.ts`).
 */
export const SPLASH_SFX_MS = 910
/** The new object's entry: pegged on, a damped swing. */
export const HANG_IN_MS = 700
/** Objects side by side in the tub. */
export const LANES = 3

/** Where the ink sits in the square picture (inkBox.ts); the default is a typical subject. */
export interface InkV { top: number; bottom: number; gripX?: number; gripY?: number }
export const TYPICAL_INK: InkV = { top: 0.06, bottom: 0.94, gripX: 0.5, gripY: 0.06 }

export interface Stage {
  w: number
  h: number
  /** The object size. */
  s: number
  lineY: number
  pegW: number
  pegH: number
  /** The hanging object's square top. */
  hangTop: number
  glassTop: number
  surface: number
  sandTop: number
  /** Each lane's centre x. */
  lanes: number[]
}

const MIN_OBJECT = 44
/**
 * How much of a floater's ink sits UNDER the surface — its density relative to water (Archimedes: ice
 * 0.92 rides mostly under, cork 0.2 mostly over; `flyder.ts` `sunk`), clamped to what still READS: below
 * 0.3 a feather looks like it is lying on glass, above 0.8 an ice cube looks sunk.
 */
export const SUNK_MIN = 0.3
export const SUNK_MAX = 0.8
export const DEFAULT_SUNK = 0.45
const clampSunk = (x: number) => Math.min(SUNK_MAX, Math.max(SUNK_MIN, x))

export function stageGeometry(w: number, h: number): Stage {
  // 4 objects tall (hang · floater · gap · sinker + the line and the sand); 3 lanes wide with air.
  const s = Math.max(MIN_OBJECT, Math.floor(Math.min(h * 0.23, w / (LANES + 0.3))))
  const lineY = Math.round(h * 0.05)
  const pegH = Math.round(s * 0.42)
  const pegW = Math.max(10, Math.round(s * 0.17))
  const hangTop = lineY + pegH * 0.72
  const hangBottom = hangTop + s
  // A floater's top (worst: the whole square, the least sunk) reaches (1 − SUNK_MIN) s above the surface —
  // keep it clear of the hanging object.
  const surface = hangBottom + s * (1 - SUNK_MIN) + h * 0.015
  const glassTop = hangBottom + h * 0.01
  const sandTop = h - Math.max(8, h * 0.06)
  const lanes = Array.from({ length: LANES }, (_, k) => (w * (k + 0.5)) / LANES)
  return { w, h, s, lineY, pegW, pegH, hangTop, glassTop, surface, sandTop, lanes }
}

/**
 * Where an object of the stage's size rests, by its MEASURED ink (2026-12-20 film: a flat stone hovered
 * over the sand by the empty band under it): floating = its `sunk` share of the ink under the surface;
 * sinking = the ink's bottom ON the sand.
 */
export const poseTop = (floats: boolean, g: Stage, ink: InkV = TYPICAL_INK, sunk = DEFAULT_SUNK): number =>
  floats
    ? g.surface - g.s * (ink.top + (ink.bottom - ink.top) * (1 - clampSunk(sunk)))
    : g.sandTop - g.s * ink.bottom

/** Where the peg's jaws close: a quarter of the peg's height up from its tip (the peg box starts 0.3 above the line). */
export const jawY = (g: Stage): number => g.lineY + g.pegH * 0.45
/**
 * Where the HANGING object's square sits: its measured GRIP point (the highest solid point near the middle
 * of its width, `inkBox.ts`) inside the peg's jaws (owner 2026-12-20: "make it look like the pinch actually
 * holds the item" — pegging the square's top-centre left a tilted log hanging under empty air).
 * `dx`: how far the square sits right of the lane centre, so the grip point is under the peg. Its ink never
 * reaches below `hangTop + s` (jawY < hangTop), so the layout test's clearances still hold.
 */
export const hangPose = (g: Stage, ink: InkV = TYPICAL_INK): { top: number; dx: number } => ({
  top: jawY(g) - g.s * (ink.gripY ?? ink.top),
  dx: g.s * (0.5 - (ink.gripX ?? 0.5)),
})

/** The lane a new object hangs over: the one used longest ago (lanes never used first, centre first). */
export function nextLane(used: readonly number[], lanes = LANES): number {
  const order = [Math.floor(lanes / 2), ...Array.from({ length: lanes }, (_, k) => k).filter((k) => k !== Math.floor(lanes / 2))]
  const last = (k: number) => used.lastIndexOf(k)
  return order.reduce((best, k) => (last(k) < last(best) ? k : best), order[0])
}
