// Let eller tung (`natur.vaegt`) — the object table, the dealing rules and the seesaw's angle
// (Natur PRD-03 §3.2, §4.1).
//
// PURE DATA, Node-importable.
//
// THE RULE THIS FILE EXISTS FOR (§4.1): the seesaw must agree with the world. An approximate weight per
// object is not enough — a real teddy can weigh 100 g or 600 g — so each object carries the RANGE a real
// one falls in (`min`–`max`), and two objects are only ever compared when the lightest heavy one still
// outweighs the heaviest light one (`robustlyHeavier`). The PRD's own rules sit on top: Let/Normal pairs
// differ ≥ 3× (`grams`, the typical weight) with the bigger one the heavier; Svær neighbours ≥ 2×. The
// owner's W0 brief (part 1b) lists every range.
//
// `sizeRank` (1 small … 5 big) is what the seesaw DRAWS — "big ≠ heavy" (ballon against lille sten) can
// only be seen if a big thing is drawn big.

export interface VaegtItem {
  id: string
  /** As spoken ("en fjer"). */
  name: string
  article: 'en' | 'et'
  /** Definite, capitalised — it opens a line ("Stenen", "Den lille sten"). */
  definite: string
  /** Typical weight in grams — the PRD's dealing ratios use it. */
  grams: number
  /** The lightest and heaviest real one (§4.1) — the robustness rule uses these. */
  min: number
  max: number
  sizeRank: 1 | 2 | 3 | 4 | 5
}

const o = (id: string, name: string, definite: string, grams: number, min: number, max: number, sizeRank: VaegtItem['sizeRank']): VaegtItem => ({
  id,
  name,
  article: name.startsWith('et ') ? 'et' : 'en',
  definite,
  grams,
  min,
  max,
  sizeRank,
})

export const VAEGT_ITEMS: readonly VaegtItem[] = [
  o('fjer', 'en fjer', 'Fjeren', 1, 0.1, 2, 1),
  o('blad', 'et blad', 'Bladet', 2, 0.5, 5, 1),
  // A party balloon with AIR — a helium one would lift its seat (W0 brief 1b).
  o('ballon', 'en ballon', 'Ballonen', 5, 2, 10, 4),
  o('badebold', 'en badebold', 'Badebolden', 100, 80, 250, 4),
  o('aeble', 'et æble', 'Æblet', 150, 100, 250, 2),
  o('bamse', 'en bamse', 'Bamsen', 250, 100, 600, 3),
  // 400, not the PRD's 300: a bed pillow is heavier (the range decides the deals anyway).
  o('pude', 'en pude', 'Puden', 400, 200, 1000, 4),
  o('lillesten', 'en lille sten', 'Den lille sten', 400, 150, 600, 1),
  o('bog', 'en bog', 'Bogen', 500, 200, 1200, 2),
  o('hammer', 'en hammer', 'Hammeren', 600, 300, 900, 2),
  o('mursten', 'en mursten', 'Murstenen', 2500, 1800, 3000, 3),
  o('graeskar', 'et græskar', 'Græskarret', 3000, 1000, 8000, 4),
  o('vandmelon', 'en vandmelon', 'Vandmelonen', 4000, 2000, 10000, 4),
  o('bowlingkugle', 'en bowlingkugle', 'Bowlingkuglen', 6000, 3000, 7300, 3),
]

export const vaegtItemById = (id: string): VaegtItem | undefined => VAEGT_ITEMS.find((i) => i.id === id)

/** Every real `heavy` outweighs every real `light` — the seesaw can't disagree with the kitchen. */
export const robustlyHeavier = (heavy: VaegtItem, light: VaegtItem): boolean => heavy.min > light.max

/** The heavier is the SMALLER one — the "big ≠ heavy" trick (§2 F2, Svær). */
export const isTrickPair = (heavy: VaegtItem, light: VaegtItem): boolean => heavy.sizeRank < light.sizeRank

/** Heavier first. Typical weights never tie among dealable pairs (`robustlyHeavier` is strict). */
export const byWeight = (a: VaegtItem, b: VaegtItem): [VaegtItem, VaegtItem] => (a.grams >= b.grams ? [a, b] : [b, a])

/**
 * A pair whose typical weights differ ≥ `minRatio`, robustly (every real heavy one outweighs every real light
 * one). Without `tricks` the bigger one is the heavier (Let, Normal); Svær lets the smaller one be the
 * heavier — "big ≠ heavy" (one-tap rebuild 2026-12-20: Svær's three-object ordering became trick pairs).
 */
export const pairDealable = (a: VaegtItem, b: VaegtItem, minRatio: number, tricks = false, maxRatio = Infinity): boolean => {
  const [heavy, light] = byWeight(a, b)
  const r = heavy.grams / light.grams
  return r >= minRatio && r < maxRatio && robustlyHeavier(heavy, light) && (tricks || !isTrickPair(heavy, light))
}

/** Every pair a level can deal, lighter first. */
export const dealablePairs = (minRatio: number, tricks = false, maxRatio = Infinity): Array<[VaegtItem, VaegtItem]> => {
  const out: Array<[VaegtItem, VaegtItem]> = []
  for (let i = 0; i < VAEGT_ITEMS.length; i++)
    for (let j = i + 1; j < VAEGT_ITEMS.length; j++)
      if (pairDealable(VAEGT_ITEMS[i], VAEGT_ITEMS[j], minRatio, tricks, maxRatio)) out.push(byWeight(VAEGT_ITEMS[i], VAEGT_ITEMS[j]).reverse() as [VaegtItem, VaegtItem])
  return out
}

/** A set holds a trick when some lighter object in it is BIGGER than a heavier one. */
export const isTrickSet = (set: readonly VaegtItem[]): boolean =>
  set.some((a) => set.some((b) => a.grams > b.grams && isTrickPair(a, b)))

/** At Svær, a trick pair at least once in this many pairs. */
export const TRICK_EVERY = 3

const keyOf = (set: readonly VaegtItem[]): string => set.map((i) => i.id).sort().join('+')

/**
 * The next pair, given the previous ones (newest last, as `keyOf` strings). Pure.
 *   • never the same pair back-to-back;
 *   • with `tricks`, a trick pair when the last `TRICK_EVERY − 1` had none.
 */
export function nextVaegtSet<T extends readonly VaegtItem[]>(
  sets: readonly T[],
  history: readonly string[],
  rnd: () => number = Math.random,
  opts: { tricks?: boolean } = {},
): T {
  const last = history[history.length - 1]
  const recent = history.slice(-(TRICK_EVERY - 1)).map((k) => sets.find((s) => keyOf(s) === k))
  const needTrick =
    !!opts.tricks && recent.length === TRICK_EVERY - 1 && recent.every((s) => !!s && !isTrickSet(s))
  const options = sets.filter((s) => keyOf(s) !== last && (!needTrick || isTrickSet(s)))
  if (!options.length) throw new Error('vaegt: no pair satisfies the dealing rules')
  return options[Math.floor(rnd() * options.length)]
}
export const vaegtSetKey = keyOf

/**
 * Which end goes DOWN, in CSS terms: +1 = the right side (clockwise), −1 the left, 0 level. A real seesaw
 * doesn't stop halfway — it tips until its heavy end touches the ground (`seesawGeometry` → contactDeg),
 * so only the SIGN comes from the data (`vaegt.test.ts` pins it: the heavy side goes down).
 */
export function tiltSide(leftGrams: number, rightGrams: number): -1 | 0 | 1 {
  if (leftGrams === rightGrams) return 0
  return rightGrams > leftGrams ? 1 : -1
}

/**
 * XP pace (PRD-01 §2.5): one pair = one task, ONE constant at every level. RE-MEASURED 2026-12-20 after the
 * one-tap rebuild (rung 1, Chrome + audio, 2.5 s think before every tap, all first-try, ceremonies
 * excluded, timed to the next pair level again): 6.88 / 6.93 / 7.14 s per pair (Let / Normal / Svær) at 9 XP
 * per pair → 78.5 / 77.9 / 75.6 XP/min against the quiz's 73.9 — +6% / +5% / +2%, inside ±15%. Unchanged.
 */
export const VAEGT_TASKS = 5

/** The seesaw's own sounds (`naturSounds.ts`). */
export const VAEGT_SOUND_CUES: readonly string[] = ['vaegt-knirk', 'vaegt-dunk']
/** The wrong guess's surprise — shared by both experiments (§4.3: it replaces the spring-back). */
export const FORSOEG_SOUND_CUES: readonly string[] = ['forsoeg-hov']
