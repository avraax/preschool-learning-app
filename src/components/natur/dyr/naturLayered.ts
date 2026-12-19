// Whether Hvor bor dyret? draws the LAYERED panorama (one shared sky + per-habitat grounds on a shared
// horizon) or the six tall panels it shipped with. Pure, so the decision is testable without Vite.
//
// All-or-nothing on purpose: a sky with only some grounds would mix the two looks in one landscape.
export const NATUR_HABITAT_IDS = ['skov', 'mose', 'soe', 'bondegaard', 'strand', 'hav'] as const

export const naturLayered = (sky: string | undefined, grounds: Record<string, string>): boolean =>
  !!sky && NATUR_HABITAT_IDS.every((h) => !!grounds[h])

// The horizon, as a share of the zone's height — the ONE line every habitat's far edge is seated on.
export const NATUR_HORIZON = 0.38

// Where each ground render's own horizon actually landed, as a share of ITS height. The prompt asked for
// 30%; Gemini put them at 33–40%, and the forest's far floor (trees fill its top) at ~58%. MEASURED from
// the art (median first non-magenta row per column, 2026-12-19) — re-measure after any re-render. With
// one value per ground, every far edge still meets NATUR_HORIZON exactly.
export const NATUR_GROUND_HORIZON: Record<(typeof NATUR_HABITAT_IDS)[number], number> = {
  skov: 0.58,
  mose: 0.333,
  soe: 0.343,
  bondegaard: 0.4,
  strand: 0.333,
  hav: 0.334,
}

// Where a NARROW zone aims its crop across each ground (0 = left edge, 1 = right). A Svær zone shows only
// ~30% of a render's width, so the centre is not always the subject: the forest's centre is its clearing
// (no trees at all), so it aims at the left-hand trunks; the farm keeps its house, which sits centred.
export const NATUR_GROUND_FOCUS_X: Partial<Record<(typeof NATUR_HABITAT_IDS)[number], number>> = {
  skov: 0.22,
}
