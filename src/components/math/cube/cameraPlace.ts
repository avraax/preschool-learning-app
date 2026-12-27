import { TALL, WIDE, type Shape } from './scan/cubeCamera'

/** A phone or a tablet held upright has little room beside the picture and much above it. */
export const UPRIGHT = '(orientation: portrait)'

/** The camera's picture in a stage that is a size container: as large as it gets, in the middle of the SCREEN as far as the stage has room. */
const wideOf = ({ width, height }: Shape) => `min(100cqw - var(--cube-side, 0px), ${(100 * width) / height}cqh)`
const placeOf = (shape: Shape) => {
  const wide = wideOf(shape), { width, height } = shape
  return { width: wide, aspectRatio: `${width} / ${height}`, position: 'relative' as const, left: `min(var(--cube-side, 0px) / 2, (100cqw - ${wide}) / 2)` }
}
export const PICTURE_PLACE = { ...placeOf(WIDE), [`@media ${UPRIGHT}`]: placeOf(TALL) }

/**
 * The small drawn cube beside the picture: how the real one ought to look. Lying down there is room to the left, so it
 * hides neither the real cube nor its arrow; what does not fit there, and upright all of it, lies on the picture's corner.
 */
const ROOM_LEFT = `(100cqw - ${wideOf(WIDE)}) / 2 + min(var(--cube-side, 0px) / 2, (100cqw - ${wideOf(WIDE)}) / 2)`
const CARD = 'min(34cqh, 21cqw)'
export const CARD_PLACE = {
  top: 0, width: CARD, aspectRatio: '1', borderRadius: '20px', overflow: 'hidden', background: 'rgba(255, 255, 255, 0.86)',
  left: `calc(-1 * min(${ROOM_LEFT}, ${CARD} + 12px))`,
  [`@media ${UPRIGHT}`]: { top: '2.5%', left: '2.5%', width: '34%' },
}
