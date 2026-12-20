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

/** Let/Normal: a pair whose typical weights differ ≥ `minRatio`, robustly, with the bigger one heavier. */
export const pairDealable = (a: VaegtItem, b: VaegtItem, minRatio: number): boolean => {
  const [heavy, light] = byWeight(a, b)
  return heavy.grams / light.grams >= minRatio && robustlyHeavier(heavy, light) && !isTrickPair(heavy, light)
}

/** Every Let/Normal pair, lighter first. */
export const dealablePairs = (minRatio: number): Array<[VaegtItem, VaegtItem]> => {
  const out: Array<[VaegtItem, VaegtItem]> = []
  for (let i = 0; i < VAEGT_ITEMS.length; i++)
    for (let j = i + 1; j < VAEGT_ITEMS.length; j++)
      if (pairDealable(VAEGT_ITEMS[i], VAEGT_ITEMS[j], minRatio)) out.push(byWeight(VAEGT_ITEMS[i], VAEGT_ITEMS[j]).reverse() as [VaegtItem, VaegtItem])
  return out
}

/** Svær: a trio, lightest first, whose NEIGHBOURS differ ≥ `minRatio` and robustly. */
export const trioDealable = (trio: readonly VaegtItem[], minRatio: number): boolean => {
  const s = [...trio].sort((a, b) => a.grams - b.grams)
  for (let k = 1; k < s.length; k++) {
    if (s[k].grams / s[k - 1].grams < minRatio || !robustlyHeavier(s[k], s[k - 1])) return false
  }
  return true
}

/** A trio holds a trick when some lighter object in it is BIGGER than a heavier one. */
export const isTrickTrio = (trio: readonly VaegtItem[]): boolean =>
  trio.some((a) => trio.some((b) => a.grams > b.grams && isTrickPair(a, b)))

/** Every Svær trio, lightest first. */
export const dealableTrios = (minRatio: number): VaegtItem[][] => {
  const out: VaegtItem[][] = []
  const n = VAEGT_ITEMS.length
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      for (let k = j + 1; k < n; k++) {
        const t = [VAEGT_ITEMS[i], VAEGT_ITEMS[j], VAEGT_ITEMS[k]].sort((a, b) => a.grams - b.grams)
        if (trioDealable(t, minRatio)) out.push(t)
      }
  return out
}

/** At Svær, a trick trio at least once in this many trios (§3.2: "at least 1 in 3"). */
export const TRICK_TRIO_EVERY = 3

const keyOf = (set: readonly VaegtItem[]): string => set.map((i) => i.id).sort().join('+')

/**
 * The next pair/trio, given the previous ones (newest last, as `keyOf` strings). Pure.
 *   • never the same set back-to-back;
 *   • with `tricks`, a trick set when the last `TRICK_TRIO_EVERY − 1` had none.
 */
export function nextVaegtSet<T extends readonly VaegtItem[]>(
  sets: readonly T[],
  history: readonly string[],
  rnd: () => number = Math.random,
  opts: { tricks?: boolean } = {},
): T {
  const last = history[history.length - 1]
  const recent = history.slice(-(TRICK_TRIO_EVERY - 1)).map((k) => sets.find((s) => keyOf(s) === k))
  const needTrick =
    !!opts.tricks && recent.length === TRICK_TRIO_EVERY - 1 && recent.every((s) => !!s && !isTrickTrio(s))
  const options = sets.filter((s) => keyOf(s) !== last && (!needTrick || isTrickTrio(s)))
  if (!options.length) throw new Error('vaegt: no set satisfies the dealing rules')
  return options[Math.floor(rnd() * options.length)]
}
export const vaegtSetKey = keyOf

// ── The seesaw (§2.1: "the angle comes from the log of the weight ratio, clamped to ±18°") ────────────

export const TILT_MAX_DEG = 18
/** Even the closest dealable pair (2×) must visibly tip. */
export const TILT_MIN_DEG = 7
const TILT_PER_LN = 4.5

/**
 * The plank's angle in degrees for these loads, in CSS terms: POSITIVE = clockwise = the RIGHT side
 * goes DOWN. sign(angle) = sign(ln(right / left)) for every pair (`vaegt.test.ts` pins it), magnitude
 * grows with |ln ratio| from `TILT_MIN_DEG`, clamped at `TILT_MAX_DEG`. An empty or equal seesaw is level.
 */
export function seesawTilt(leftGrams: number, rightGrams: number): number {
  if (leftGrams <= 0 && rightGrams <= 0) return 0
  if (leftGrams === rightGrams) return 0
  if (leftGrams <= 0) return TILT_MAX_DEG
  if (rightGrams <= 0) return -TILT_MAX_DEG
  const ln = Math.log(rightGrams / leftGrams)
  const mag = Math.min(TILT_MAX_DEG, TILT_MIN_DEG + TILT_PER_LN * Math.abs(ln))
  return Math.sign(ln) * mag
}

/**
 * XP pace (PRD-01 §2.5, §2.1): a pair resolved = one task (Let, Normal); each correctly filled order
 * slot = one task (Svær). ONE constant at every level. MEASURED 2026-12-20 after the redesign (same method
 * as FLYDER_TASKS): a task takes 13.5 s (Let: seat, seat, pick) / 7.4 s (Normal: one guess) / 8.7 s (Svær,
 * per step) against the quiz's 4.87 s. 5 → 9 XP per task: Normal −1%, Svær −16%, Let −45%. At 4 Normal
 * ran +21% — faster than a quiz, which the owner's D8 rules out. Let (three moves per pair) stays slow.
 */
export const VAEGT_TASKS = 5

/** The seesaw's own sounds (`naturSounds.ts`). */
export const VAEGT_SOUND_CUES: readonly string[] = ['vaegt-knirk', 'vaegt-dunk']
/** The wrong guess's surprise — shared by both experiments (§4.3: it replaces the spring-back). */
export const FORSOEG_SOUND_CUES: readonly string[] = ['forsoeg-hov']
