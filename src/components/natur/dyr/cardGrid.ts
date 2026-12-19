// The habitat CARDS' grid (Natur PRD-01, owner 2026-12-19: framed picture cards, gaps between them —
// "by far the better option" over one stitched panorama). Pure, so it is unit-tested without a DOM.
//
// It picks the column count that makes the cards' SHORTEST side largest (a card shows its scene best
// when it is neither a sliver nor a strip), among column counts that leave NO orphan row — three cards
// never go 2 + 1 (four-door D2's rule, same reason).
export interface CardGrid {
  cols: number
  rows: number
  cardW: number
  cardH: number
}

export function cardGrid(n: number, width: number, height: number, gap: number): CardGrid {
  let best: CardGrid | null = null
  for (let cols = 1; cols <= n; cols++) {
    if (n % cols !== 0) continue // a partial last row — three cards never go 2 + 1
    const rows = n / cols
    const cardW = (width - gap * (cols - 1)) / cols
    const cardH = (height - gap * (rows - 1)) / rows
    if (cardW <= 0 || cardH <= 0) continue
    const g = { cols, rows, cardW, cardH }
    if (!best || Math.min(cardW, cardH) > Math.min(best.cardW, best.cardH) + 0.5) best = g
  }
  return best ?? { cols: n, rows: 1, cardW: Math.max(0, (width - gap * (n - 1)) / n), cardH: Math.max(0, height) }
}

/**
 * Natur PRD-02's season trees: cards capped to a PORTRAIT shape (width ≤ `maxAspect` × height) and
 * centred. A capped card is limited by its width, so pick the grid that makes the CAPPED width largest —
 * plain `cardGrid` would stack two trees on a portrait screen, which a cap then shrinks to a sliver.
 */
export function cappedCardGrid(n: number, width: number, height: number, gap: number, maxAspect: number): CardGrid {
  let best: CardGrid | null = null
  for (let cols = 1; cols <= n; cols++) {
    if (n % cols !== 0) continue
    const rows = n / cols
    const cellW = (width - gap * (cols - 1)) / cols
    const cellH = (height - gap * (rows - 1)) / rows
    if (cellW <= 0 || cellH <= 0) continue
    const cardW = Math.min(cellW, cellH * maxAspect)
    const g = { cols, rows, cardW, cardH: cellH }
    if (!best || cardW > best.cardW + 0.5) best = g
  }
  return best ?? { cols: n, rows: 1, cardW: 0, cardH: Math.max(0, height) }
}
