// The tub's water geometry and the test's timing — pure, so `flyderLayout.test.ts` can hold the poses
// against every layout (WaterTub.tsx draws from these numbers, never its own).

/** Water surface and sand, as a share of the tub's height. */
export const TUB_SURFACE = 0.34
export const TUB_SAND = 0.1
/** The test, in ms (§4.3: ~1.6 s, under the advance lock). Reduced motion: a fade to the final pose. */
export const TEST_MS = 1600
export const TEST_MS_REDUCED = 400

/** Where the ink sits in the square picture (inkBox.ts); the default is a typical subject. */
export interface InkV { top: number; bottom: number }
export const TYPICAL_INK: InkV = { top: 0.06, bottom: 0.94 }

/**
 * Where an object of size `s` rests in a tub of height `h`, by its MEASURED ink (2026-12-20 film: a flat
 * stone hovered over the sand by the empty band under it): floating = 45% of the ink under the surface;
 * sinking = the ink's bottom ON the sand.
 */
export const poseTop = (floats: boolean, h: number, s: number, ink: InkV = TYPICAL_INK): number =>
  floats ? h * TUB_SURFACE - s * (ink.top + (ink.bottom - ink.top) * 0.55) : h * (1 - TUB_SAND) - s * ink.bottom
