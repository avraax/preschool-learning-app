// The tub's water geometry and the test's timing — pure, so `flyderLayout.test.ts` can hold the poses
// against every layout (WaterTub.tsx draws from these numbers, never its own).

/** Water surface and sand, as a share of the tub's height. */
export const TUB_SURFACE = 0.34
export const TUB_SAND = 0.1
/** The test, in ms (§4.3: ~1.6 s, under the advance lock). Reduced motion: a fade to the final pose. */
export const TEST_MS = 1600
export const TEST_MS_REDUCED = 400

/** Where an object of size `s` rests in a tub of height `h`: floating (half under) or on the sand. */
export const poseTop = (floats: boolean, h: number, s: number): number =>
  floats ? h * TUB_SURFACE - s * 0.55 : h * (1 - TUB_SAND) - s * 0.92
