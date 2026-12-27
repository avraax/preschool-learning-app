import { CUBE_LOOK } from '../../../../config/cube/cubeColors.ts'
import type { Grid } from './scanSession.ts'

/** A frame round each sticker that is found, stronger as it becomes certain; a tick when the side is in. SVG in the picture's own measure. */
export function marksOf({ spots, along, down, lit, done }: Grid): string {
  const at = (x: number, y: number, i: number, j: number) => `${(x + along[0] * i + down[0] * j).toFixed(1)} ${(y + along[1] * i + down[1] * j).toFixed(1)}`
  const cell = ({ x, y }: { x: number; y: number }, r = 0.37, c = 0.12) =>
    `M${at(x, y, -r + c, -r)}L${at(x, y, r - c, -r)}Q${at(x, y, r, -r)} ${at(x, y, r, -r + c)}L${at(x, y, r, r - c)}Q${at(x, y, r, r)} ${at(x, y, r - c, r)}L${at(x, y, -r + c, r)}Q${at(x, y, -r, r)} ${at(x, y, -r, r - c)}L${at(x, y, -r, -r + c)}Q${at(x, y, -r, -r)} ${at(x, y, -r + c, -r)}Z`
  const frames = spots.map((s, i) => {
    const d = cell(s)
    return lit[i]
      ? `<path data-cube-lit d="${d}" fill="none" stroke="${CUBE_LOOK.arrow}" stroke-width="2.6"/><path d="${d}" fill="none" stroke="#fff" stroke-width="1.1"/>`
      : `<path d="${d}" fill="none" stroke="#fff" stroke-width="0.8" stroke-opacity="0.55"/>`
  }).join('')
  if (!done) return `<g data-cube-grid>${frames}</g>`
  const { x, y } = spots[4], r = Math.hypot(along[0], along[1]) * 0.42
  // The layer is mirrored; the tick is not.
  return `<g data-cube-grid data-cube-done>${frames}<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(-r).toFixed(1)} ${r.toFixed(1)})"><circle r="1" fill="${CUBE_LOOK.arrow}" stroke="#fff" stroke-width="0.14"/><path d="M-0.42 0.02L-0.12 0.34L0.44 -0.32" fill="none" stroke="#fff" stroke-width="0.2" stroke-linecap="round" stroke-linejoin="round"/></g></g>`
}
