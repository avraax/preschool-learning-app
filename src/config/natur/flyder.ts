// Synker eller flyder? (`natur.flyder`) — the object table and the dealer (Natur PRD-03 §3.1, §4.1).
//
// PURE DATA, Node-importable (the prebake enumerator, the tests and the game read the SAME table).
//
// THE RULE THIS FILE EXISTS FOR (§4.1): wrong physics teaches the wrong thing, which is worse than no
// game. So every object here gives the SAME result every time in fresh tap water, and carries the
// evidence for it: its material's density (water is 1.0 — below floats, above sinks) and whether the
// owner can check it at the kitchen sink. Ambiguous objects go to the owner's strike list
// (`plans/natur/natur-03-art-prompts.md` part 1a) and are DELETED here when struck, never hidden.
//
// Changes from the PRD's §3.1 table (W0 brief, part 1a; owner 2026-12-20: strike lille sten, keep æg):
//   • NO LEGOKLODS. ABS plastic is ~1.05: a brick floats only while air is trapped under it, and sinks
//     when it tips and fills — it does both. Swapped for a rubber bath duck (hollow, always floats).
// Never "svamp" (sponge AND mushroom) — `flyder.test.ts` pins it out.

export interface FlyderItem {
  id: string
  /** As spoken, with its article ("en kork"). */
  name: string
  article: 'en' | 'et'
  /** Definite, capitalised — it opens the why line ("Korken", "Den lille sten"). */
  definite: string
  floats: boolean
  /** What it is made of — the cause the why line names (§2.1). */
  material: string
  /** Svær only: it LOOKS like the other answer (big but floats, small but sinks, fruit that sinks). */
  trick: boolean
  /** A trick that is one because of its size: "selvom den er stor/lille". */
  size?: 'stor' | 'lille'
  /**
   * The cause, as the why line's second sentence — ONE short active sentence, by MATERIAL ("Træ flyder.",
   * "Den er af metal, og metal synker.") or AIR inside ("Den er fuld af luft."); never "let/tung" (it feeds
   * "heavy sinks", the misconception the tricks contradict), never "for sin størrelse" (density is
   * understood at 8–9), never "selvom". Research and the old lines: PRD-03 §10, 2026-12-23.
   */
  reason: string
  /** The evidence (§4.1): density, or the classic demo it comes from. */
  evidence: string
  /** The owner can check it at the kitchen sink. */
  kitchen: boolean
  /**
   * A floater: how much of it rides UNDER the surface — its density relative to water (Archimedes), from
   * the evidence; the stage clamps it to what reads (0.3–0.8). Sinkers carry 1.
   */
  sunk: number
}

const it = (
  id: string,
  name: string,
  definite: string,
  floats: boolean,
  material: string,
  reason: string,
  evidence: string,
  kitchen: boolean,
  trick?: { size?: 'stor' | 'lille' },
  sunk = floats ? 0.45 : 1,
): FlyderItem => ({
  id,
  name,
  article: name.startsWith('et ') ? 'et' : 'en',
  definite,
  floats,
  material,
  trick: trick !== undefined,
  ...(trick?.size ? { size: trick.size } : {}),
  reason,
  evidence,
  kitchen,
  sunk,
})

export const FLYDER_ITEMS: readonly FlyderItem[] = [
  // ── flyder ──
  it('kork', 'en kork', 'Korken', true, 'kork', 'Der er små luftbobler inde i kork.', 'cork ≈ 0.2', true, undefined, 0.2),
  it('traeklods', 'en træklods', 'Træklodsen', true, 'træ', 'Træ flyder.', 'dry wood 0.4–0.8', true, undefined, 0.6),
  it('fjer', 'en fjer', 'Fjeren', true, 'fjer', 'Fjer flyder.', 'rests on the surface', true, undefined, 0.1),
  it('blad', 'et blad', 'Bladet', true, 'blad', 'Blade flyder.', 'a fresh leaf rests on the surface', true, undefined, 0.1),
  it('badebold', 'en badebold', 'Badebolden', true, 'luft', 'Den er fuld af luft.', 'an inflated ball', false, undefined, 0.1),
  it('aeble', 'et æble', 'Æblet', true, 'frugt', 'Der er luft inde i æblet.', 'about a quarter air, ≈ 0.8', true, undefined, 0.8),
  it('isterning', 'en isterning', 'Isterningen', true, 'is', 'Is er lettere end vand.', 'ice 0.92', true, undefined, 0.92),
  it('plastboette', 'en plastbøtte med låg', 'Plastbøtten', true, 'luft', 'Den er fuld af luft.', 'sealed air; the lid is on in the picture', true, undefined, 0.3),
  it('badeand', 'en badeand', 'Badeanden', true, 'luft', 'Den er fuld af luft.', 'a hollow rubber duck', true, undefined, 0.3),
  // ── synker ──
  it('sten', 'en sten', 'Stenen', false, 'sten', 'Sten synker.', 'stone ≈ 2.6', true),
  it('moent', 'en mønt', 'Mønten', false, 'metal', 'Den er af metal, og metal synker.', 'metal 8–9 (dropped, not laid on the surface skin)', true),
  it('noegle', 'en nøgle', 'Nøglen', false, 'metal', 'Den er af metal, og metal synker.', 'brass ≈ 8.5', true),
  it('ske', 'en ske', 'Skeen', false, 'metal', 'Den er af metal, og metal synker.', 'steel ≈ 7.8 (the reused hj-ske is a metal spoon)', true),
  it('soem', 'et søm', 'Sømmet', false, 'metal', 'Det er af metal, og metal synker.', 'steel ≈ 7.8', true),
  it('glaskugle', 'en glaskugle', 'Glaskuglen', false, 'glas', 'Den er af glas, og glas synker.', 'glass ≈ 2.5', true),
  it('skrue', 'en skrue', 'Skruen', false, 'metal', 'Den er af metal, og metal synker.', 'steel ≈ 7.8', true),
  // ── Svær tricks ──
  it('traestamme', 'en stor træstamme', 'Træstammen', true, 'træ', 'Den er stor, men træ flyder.', 'dry wood floats at any size', false, { size: 'stor' }, 0.6),
  it('appelsin', 'en appelsin', 'Appelsinen', true, 'frugt', 'Der er luft i skrællen.', 'unpeeled floats, peeled sinks (the classic demo)', true, {}, 0.85),
  it('aeg', 'et æg', 'Ægget', false, 'æg', 'Æg synker.', 'a fresh egg ≈ 1.03 sinks; a weeks-old egg can float — owner kept it 2026-12-20', true, {}),
  it('kartoffel', 'en kartoffel', 'Kartoflen', false, 'kartoffel', 'Der er ingen luft i kartoflen.', 'potato ≈ 1.08', true, {}),
]

/** Ids that may never exist: a homonym (§4.1) or an object that does both. */
// 'lillesten': struck by the owner 2026-12-20 — the same lesson and nearly the same picture as 'sten'
// (Let eller tung keeps it: there "ballon vs lille sten" IS the trick, and size is drawn).
export const DENIED_FLYDER_IDS: readonly string[] = ['svamp', 'legoklods', 'gulerod', 'plastflaske', 'lillesten']

export const flyderItemById = (id: string): FlyderItem | undefined => FLYDER_ITEMS.find((i) => i.id === id)

/**
 * Let's objects: the ones whose answer a 5-year-old can SEE — light and airy, or metal and stone (2026-12-20
 * flow rebuild: one tap per object left the levels differing only by pool). Normal adds the less obvious
 * plain ones (a leaf, an apple, ice, a lidded tub, a marble); Svær adds the tricks.
 */
export const EASY_FLYDER_IDS: readonly string[] = ['kork', 'traeklods', 'fjer', 'badebold', 'badeand', 'sten', 'moent', 'noegle', 'ske', 'soem']

/** A level's pool (`NATUR_FLYDER.pool`). */
export type FlyderPool = 'easy' | 'plain' | 'plain+trick'
export const flyderPool = (pool: FlyderPool): FlyderItem[] =>
  FLYDER_ITEMS.filter((i) => (pool === 'easy' ? EASY_FLYDER_IDS.includes(i.id) : !i.trick || pool === 'plain+trick'))

/** The shelf ids, left → right, and the shelf an object belongs on. */
export type Shelf = 'flyder' | 'synker'
export const SHELVES: readonly Shelf[] = ['flyder', 'synker']
export const shelfOf = (i: FlyderItem): Shelf => (i.floats ? 'flyder' : 'synker')

/** Never this many objects in a row with the same result (a run is a pattern to guess, not a test). */
export const MAX_SAME_RESULT_RUN = 2
/** At Svær, a trick at least once in this many objects. */
export const TRICK_EVERY = 3

/**
 * The next object, given what was dealt before (newest last). Pure — the game keeps `history`.
 *   • never the last `window` objects again (no back-to-back repeat at the least);
 *   • never a third same-result object in a row (`MAX_SAME_RESULT_RUN`);
 *   • with `tricks`, a trick when the last `TRICK_EVERY − 1` objects had none.
 * The window relaxes before a result/trick rule ever does, so the physics rules always hold.
 */
export function nextFlyderItem(
  pool: readonly FlyderItem[],
  history: readonly string[],
  rnd: () => number = Math.random,
  opts: { window?: number; tricks?: boolean } = {},
): FlyderItem {
  const recent = history.map((id) => pool.find((p) => p.id === id)).filter((x): x is FlyderItem => !!x)
  const last = recent.slice(-MAX_SAME_RESULT_RUN)
  const forcedResult =
    last.length === MAX_SAME_RESULT_RUN && last.every((x) => x.floats === last[0].floats) ? !last[0].floats : null
  const needTrick =
    !!opts.tricks && recent.length >= TRICK_EVERY - 1 && recent.slice(-(TRICK_EVERY - 1)).every((x) => !x.trick)
  const rules = (x: FlyderItem) =>
    (forcedResult === null || x.floats === forcedResult) && (!needTrick || x.trick)
  let window = Math.min(opts.window ?? FLYDER_TASKS, pool.length - 1)
  for (; window >= 1; window--) {
    const banned = new Set(history.slice(-window))
    const options = pool.filter((x) => !banned.has(x.id) && rules(x))
    if (options.length) return options[Math.floor(rnd() * options.length)]
  }
  throw new Error('flyder: no object satisfies the dealing rules — the pool is too small')
}

/**
 * XP pace (PRD-01 §2.5): one object = one task. ONE constant, identical at every level.
 * RE-MEASURED 2026-12-20 after the one-tap flow (rung 1, Chrome with audio, 2.5 s think before every tap,
 * all first-try, sticker ceremonies excluded, timed to the next object hanging): 8.73 s (Let) / 8.83 s
 * (Normal) / 8.94 s (Svær) per object — the fall and the why line on every object — against Plus
 * Opgaver's 4.87 s at 8 per round (73.9 XP/min). tasksInRound = 8 × t_quiz / t_task (PRD-01 §2.5 prints it
 * inverted) ≈ 4.4 → 4: 11.25 XP per object, ≈ 77 / 76 / 75 XP/min, +4% / +3% / +2% — inside ±15%.
 * (Was 3 at 11.3–11.7 s with the four-step flow.)
 */
export const FLYDER_TASKS = 4

/** The test's own sounds (one press = one sound) + the wrong guess's surprise (`naturSounds.ts`). */
export const FLYDER_SOUND_CUES: readonly string[] = ['flyder-plop', 'flyder-bobler']
