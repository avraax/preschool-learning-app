// The Natur SORT ENGINE (Natur PRD-01 §3.3) — pure, no React. Hvor bor dyret? sorts animals into
// habitats; PRD-02's Sorter affaldet, Årstidstræet and Fra æg til frø reuse it with their own items,
// zones and (for the life cycle) an order-aware `accepts`.
//
// The rules it owns, each pinned by `sortModel.test.ts`:
//   • Items are dealt in TRAYS from a prompt bag (the pass is the cycle; no item repeats within the
//     game's round constant), and only items with at least one accepting zone are ever dealt — an
//     animal whose homes are all hidden at this level can never reach the tray.
//   • ANY unplaced item in the tray can be moved (owner, 2026-12-19: no "waiting" items — every animal
//     can be dragged). Tap and drag both land in `resolve`, with the item they move.
//   • A wrong move never places. `hintNow` is true EXACTLY at an item's 2nd miss (D6): the first miss is
//     sound only, the second speaks the why line and lights the right zone.
//
// PURE + Node-importable → relative imports carry `.ts`.
import { makePromptBag, type PromptBag } from '../../../config/promptBag.ts'

export interface SortItem {
  id: string
  /** The zone ids that accept this item (the default `accepts`). */
  homes?: readonly string[]
}

export interface SortZone {
  id: string
}

export interface Placement {
  itemId: string
  zoneId: string
}

/** Whether `zone` accepts `item`, given what is already placed this tray (PRD-02's life cycle uses it). */
export type Accepts<I extends SortItem> = (item: I, zone: SortZone, placed: readonly Placement[]) => boolean

/** The default rule: a zone accepts an item when it is one of the item's homes. */
export const homesAccept = <I extends SortItem>(item: I, zone: SortZone): boolean =>
  (item.homes ?? []).includes(zone.id)

/** A hint fires on exactly this miss of the same item (D6). */
export const HINT_AT_MISS = 2

export interface SortRun<I extends SortItem> {
  zones: readonly SortZone[]
  accepts: Accepts<I>
  /** The items that CAN be dealt: the pool filtered to those with an accepting zone. */
  dealable: readonly I[]
  traySize: number
  bag: PromptBag<I>
}

export interface SortState<I extends SortItem> {
  /** This tray, in deal order. */
  tray: readonly I[]
  placed: readonly Placement[]
  /** Misses per item id, this tray. */
  misses: Readonly<Record<string, number>>
  trayDone: boolean
}

export type Verdict = 'correct' | 'wrong' | 'ignored'

export interface ResolveResult<I extends SortItem> {
  verdict: Verdict
  state: SortState<I>
  /** True exactly at this item's `HINT_AT_MISS`-th miss. */
  hintNow: boolean
}

export interface CreateRunOptions<I extends SortItem> {
  pool: readonly I[]
  zones: readonly SortZone[]
  traySize: number
  /** The game's round constant — the bag's no-repeat window (clamped below the pool by the bag). */
  window: number
  rnd?: () => number
  accepts?: Accepts<I>
  /**
   * Deal the WHOLE pool, homeless items too (Natur PRD-03: a seesaw pair's light object is the distractor —
   * no zone takes it, and it must still be on the board). Default: only items some zone accepts.
   */
  dealAll?: boolean
}

export function createRun<I extends SortItem>(opts: CreateRunOptions<I>): SortRun<I> {
  const accepts = opts.accepts ?? (homesAccept as Accepts<I>)
  // Dealability is judged on an EMPTY board: an item no zone could ever take is never dealt.
  const dealable = opts.dealAll ? [...opts.pool] : opts.pool.filter((item) => opts.zones.some((z) => accepts(item, z, [])))
  if (dealable.length === 0) throw new Error('sortModel: nothing in the pool fits any shown zone')
  const traySize = Math.max(1, Math.min(opts.traySize, dealable.length))
  const bag = makePromptBag(dealable, { key: (i) => i.id, window: opts.window, rnd: opts.rnd })
  return { zones: opts.zones, accepts, dealable, traySize, bag }
}

/** A fresh tray of `traySize` distinct items, all of them movable. */
export function dealTray<I extends SortItem>(run: SortRun<I>): SortState<I> {
  const tray: I[] = []
  // The bag's window (≥ the tray, clamped below the pool) already rules out a repeat inside a tray;
  // the guard is a belt for a caller that passes a tiny window.
  let guard = 0
  while (tray.length < run.traySize && guard++ < run.traySize * 20) {
    const next = run.bag.next()
    if (!tray.some((t) => t.id === next.id)) tray.push(next)
  }
  return { tray, placed: [], misses: {}, trayDone: false }
}

/** The items still in the tray, in deal order. */
export const unplaced = <I extends SortItem>(state: SortState<I>): I[] =>
  state.tray.filter((t) => !state.placed.some((p) => p.itemId === t.id))

/**
 * THE one resolve — a tap on a zone and a drop on a zone both call this, with the item moved.
 * A move for anything not in the tray (a late drop during a tray swap, an item already placed) is
 * `ignored`: it scores
 * nothing and breaks no first-try flag.
 */
export function resolve<I extends SortItem>(
  run: SortRun<I>,
  state: SortState<I>,
  itemId: string,
  zoneId: string,
): ResolveResult<I> {
  const item = unplaced(state).find((t) => t.id === itemId) ?? null
  const zone = run.zones.find((z) => z.id === zoneId)
  if (state.trayDone || !item || !zone) {
    return { verdict: 'ignored', state, hintNow: false }
  }
  if (!run.accepts(item, zone, state.placed)) {
    const n = (state.misses[itemId] ?? 0) + 1
    return {
      verdict: 'wrong',
      state: { ...state, misses: { ...state.misses, [itemId]: n } },
      hintNow: n === HINT_AT_MISS,
    }
  }
  const placed = [...state.placed, { itemId, zoneId }]
  const trayDone = placed.length >= state.tray.length
  return {
    verdict: 'correct',
    state: { ...state, placed, trayDone },
    hintNow: false,
  }
}

/** Whether the item was placed with no miss — what the task's first-try XP bonus reads. */
export const firstTry = <I extends SortItem>(state: SortState<I>, itemId: string): boolean =>
  (state.misses[itemId] ?? 0) === 0

// ── Order-aware accepts (PRD-02 §4.3, Fra æg til frø) ─────────────────────────────────────────────
// A life cycle's stages are dropped on numbered SLOTS. The slots carry no picture of their stage (§5),
// only a position and an arrow, so the order itself is the thing the child decides.

/** A stage: its place in its cycle's order (`index`) among `count` stages. */
export interface OrderedItem extends SortItem {
  index: number
}

export const slotId = (i: number): string => `slot-${i}`
export const slotIndexOf = (zoneId: string): number => {
  const m = /^slot-(\d+)$/.exec(zoneId)
  return m ? Number(m[1]) : -1
}
/** Slots `from` … `n − 1` (Let's slot 0 is pre-placed and is NOT a zone, so it can't take a drop). */
export const slotZones = (n: number, from = 0): SortZone[] =>
  Array.from({ length: n - from }, (_, k) => ({ id: slotId(from + k) }))

/** A LINE (Let, Normal): stage k belongs on slot k, and nowhere else. */
export const lineAccepts =
  <I extends OrderedItem>(): Accepts<I> =>
  (item, zone) =>
    item.index === slotIndexOf(zone.id)

/**
 * A RING (Svær) has no start, so ANY rotation is right (§4.3):
 *   • nothing placed yet → any slot takes any stage;
 *   • after that, stage k goes on slot s iff s ≡ s₀ + (k − k₀) (mod n), where (s₀, k₀) is the FIRST
 *     placement. Slot numbers grow CLOCKWISE (`ringSlotPoint`), so the order always runs clockwise.
 * `indexOf` maps a placed item's id back to its stage index (`placed` carries ids only).
 */
export const ringAccepts =
  <I extends OrderedItem>(n: number, indexOf: (itemId: string) => number): Accepts<I> =>
  (item, zone, placed) => {
    const s = slotIndexOf(zone.id)
    if (s < 0 || s >= n) return false
    if (placed.length === 0) return true
    const s0 = slotIndexOf(placed[0].zoneId)
    const k0 = indexOf(placed[0].itemId)
    return s === (((s0 + item.index - k0) % n) + n) % n
  }

/**
 * Where ring slot `i` of `n` sits, as a unit vector in SCREEN coordinates (y grows downward): slot 0 at
 * twelve o'clock, each next slot one step CLOCKWISE. The ring's arrows follow the same order.
 */
export const ringSlotPoint = (i: number, n: number): { x: number; y: number } => {
  const a = (2 * Math.PI * i) / n
  return { x: Math.sin(a), y: -Math.cos(a) }
}

/** The zones that would accept `itemId` now — what the hint lights. */
export const acceptingZones = <I extends SortItem>(run: SortRun<I>, state: SortState<I>, itemId: string): SortZone[] => {
  const item = state.tray.find((t) => t.id === itemId)
  return item ? run.zones.filter((z) => run.accepts(item, z, state.placed)) : []
}
