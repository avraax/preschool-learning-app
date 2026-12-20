// Synker eller flyder?'s board, sized from the room the zones REALLY have (useMeasuredField), never a
// tuned percentage. Pure, Node-importable (`flyderLayout.test.ts` walks the device matrix).
//
//   wide  (landscape iPad, phones on their side, desktop):  [flyder] [ stage ] [synker]
//   tall  (portrait):                                         [      stage       ]
//                                                             [flyder] [synker]
//
// The stage (the clothesline over the tub) is where everything happens, so it gets the most room; the two
// answer buttons are squares — big targets, never below 88 px (two thumbs' worth for a 5-year-old).

export interface FlyderLayout {
  areas: string
  columns: string
  rows: string
  gap: number
  stage: { w: number; h: number }
  button: number
  wide: boolean
}

export const FLYDER_GAP = 16
const MIN_BUTTON = 88
const MAX_BUTTON = 230

export function flyderLayout(fw: number, fh: number): FlyderLayout {
  // Before the first measure the field is 0 × 0: lay out a minimal board rather than negative sizes.
  const w = Math.max(fw, 3 * MIN_BUTTON)
  const h = Math.max(fh, 2 * MIN_BUTTON)
  const gap = Math.min(FLYDER_GAP, Math.max(6, Math.round(Math.min(w, h) * 0.03)))
  const wide = w >= h * 1.1
  if (wide) {
    const button = Math.floor(Math.max(MIN_BUTTON, Math.min(MAX_BUTTON, h * 0.48, w * 0.2)))
    const stageW = Math.floor(Math.min(w - 2 * button - 2 * gap, h * 1.35))
    return {
      areas: '"f k s"',
      columns: `${button}px ${stageW}px ${button}px`,
      rows: `${Math.floor(h)}px`,
      gap,
      stage: { w: stageW, h: Math.floor(h) },
      button,
      wide,
    }
  }
  // Tall: the stage over the two buttons.
  const row = Math.floor(Math.max(MIN_BUTTON, Math.min(MAX_BUTTON, (h - gap) * 0.32, (w - gap) / 2)))
  const stageH = Math.floor(h - gap - row)
  const stageW = Math.floor(Math.min(w, stageH * 1.35))
  return {
    areas: '"k k" "f s"',
    columns: `${Math.floor((stageW - gap) / 2)}px ${Math.floor((stageW - gap) / 2)}px`,
    rows: `${stageH}px ${row}px`,
    gap,
    stage: { w: stageW, h: stageH },
    button: Math.min(row, Math.floor((stageW - gap) / 2)),
    wide,
  }
}
