import { TALL, WIDE, type Shape } from './scan/cubeCamera'

/** A phone or a tablet held upright has little room beside the picture and much above it. */
export const UPRIGHT = '(orientation: portrait)'

/** The camera's picture in a stage that is a size container: as large as it gets, in the middle of the SCREEN as far as the stage has room. */
const wideOf = ({ width, height }: Shape) => `min(100cqw - var(--cube-side, 0px), ${(100 * width) / height}cqh)`
const placeOf = (shape: Shape) => {
  const wide = wideOf(shape), { width, height } = shape
  return { width: wide, aspectRatio: `${width} / ${height}`, position: 'relative' as const, left: `min(var(--cube-side, 0px) / 2, (100cqw - ${wide}) / 2)` }
}
/** How wide the table is beside a picture that lies down, less a margin on both sides. */
export const BESIDE = `calc((100cqw - ${wideOf(WIDE)}) / 2 - 24px)`
export const PICTURE_PLACE = { ...placeOf(WIDE), [`@media ${UPRIGHT}`]: placeOf(TALL) }
