// The Natur og videnskab gate (Natur PRD-01 D4, §4.3). Pure and fully enumerable, like
// `showsDevTools` (`adultSettingsIa.ts`): the runtime inputs are bound in `src/utils/naturShown.ts`, so
// the RULE can be truth-tabled in plain Node.
//
// `BL_TIER` alone is not enough — it defaults to `'production'` under `npm run dev`, so a tier-only
// gate would hide Natur from the owner's own machine. Production (the all-false row) stays exactly the
// four doors it has shipped since 1.3 until PRD-04's release stage deletes this gate. No partial
// release: the door, its menu, every `/natur/*` route and the 5th Indstillinger row all read this one
// answer.

export const showsNatur = (tier: 'staging' | 'production', isDev: boolean, isHarness: boolean): boolean =>
  tier === 'staging' || isDev || isHarness
