// Where an item WAS, a moment before it was placed — so the placed copy can fly in from there instead of
// popping into its zone (film review 2026-12-20: a tapped or game-placed object vanished from the tray,
// the water or a seat and reappeared on its card/plinth). SortBoard records the rect right before the
// one resolve hands a hit on; PlacedItem consumes it once, on mount (FLIP: from → its own box).
const lastRect = new Map<string, DOMRect>()

export const recordItemRect = (itemId: string): void => {
  const el = document.querySelector(`[data-sort-item="${CSS.escape(itemId)}"]`)
  if (el) lastRect.set(itemId, el.getBoundingClientRect())
}

/** The rect the item was at, if it was just placed — read once (a second mount does not fly again). */
export const takeItemRect = (itemId: string): DOMRect | undefined => {
  const r = lastRect.get(itemId)
  lastRect.delete(itemId)
  return r
}

/** Whether a flight is pending for this item (read during render, so the CSS settle can stand down). */
export const hasItemRect = (itemId: string): boolean => lastRect.has(itemId)
