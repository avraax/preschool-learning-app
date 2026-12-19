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
