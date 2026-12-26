/** A camera picture this wide, in a stage that is a size container: in the middle of the SCREEN, as far as the stage has room. */
export const cameraPlace = (width: string) => ({
  width,
  position: 'relative' as const,
  left: `min(var(--cube-side, 0px) / 2, (100cqw - ${width}) / 2)`,
})
