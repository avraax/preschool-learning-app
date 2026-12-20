// Synker eller flyder?'s board, sized from the room the zones REALLY have (useMeasuredField), never a
// tuned percentage. Pure, Node-importable (`flyderLayout.test.ts` walks the device matrix).
//
//   wide  (landscape iPad, phones on their side, desktop):  [flyder] [  tub  ] [synker]
//   tall  (portrait):                                         [      tub       ]
//                                                             [flyder] [synker]
//
// The tub is the stage, so it gets the most room; each shelf is a portrait card. The object is sized
// for its place: a third of the tub, a good half of a shelf — and never below a 44 px touch target.

export interface FlyderLayout {
  areas: string
  columns: string
  rows: string
  gap: number
  tub: { w: number; h: number; s: number }
  shelf: { w: number; h: number; s: number }
  wide: boolean
}

export const FLYDER_GAP = 16
const MIN_OBJECT = 44

export function flyderLayout(w: number, h: number): FlyderLayout {
  const gap = Math.min(FLYDER_GAP, Math.max(6, Math.round(Math.min(w, h) * 0.03)))
  const wide = w >= h * 1.1
  if (wide) {
    // shelf : tub : shelf = 1 : 1.6 : 1 across the width.
    const u = Math.max(0, (w - 2 * gap) / 3.6)
    const tubW = Math.floor(Math.min(1.6 * u, h / 0.78))
    const tubH = Math.floor(Math.min(h, tubW * 0.95))
    const shelfW = Math.floor(Math.min(u, (w - tubW - 2 * gap) / 2))
    const shelfH = Math.floor(Math.min(h * 0.9, shelfW * 1.5))
    return {
      areas: '"f k s"',
      columns: `${shelfW}px ${tubW}px ${shelfW}px`,
      rows: `${Math.max(tubH, shelfH)}px`,
      gap,
      tub: { w: tubW, h: tubH, s: Math.max(MIN_OBJECT, Math.floor(Math.min(tubW * 0.34, tubH * 0.36))) },
      shelf: { w: shelfW, h: shelfH, s: Math.max(MIN_OBJECT, Math.floor(Math.min(shelfW * 0.62, shelfH * 0.42))) },
      wide,
    }
  }
  // Tall: the tub over the two shelves.
  const tubH = Math.floor((h - gap) * 0.56)
  const tubW = Math.floor(Math.min(w, tubH / 0.7))
  const rowH = Math.floor(h - gap - tubH)
  const shelfW = Math.floor(Math.min((w - gap) / 2, rowH / 0.9))
  const shelfH = rowH
  return {
    areas: '"k k" "f s"',
    columns: `${shelfW}px ${shelfW}px`,
    rows: `${tubH}px ${rowH}px`,
    gap,
    tub: { w: Math.min(tubW, 2 * shelfW + gap), h: tubH, s: Math.max(MIN_OBJECT, Math.floor(Math.min(tubW * 0.3, tubH * 0.34))) },
    shelf: { w: shelfW, h: shelfH, s: Math.max(MIN_OBJECT, Math.floor(Math.min(shelfW * 0.6, shelfH * 0.42))) },
    wide,
  }
}
