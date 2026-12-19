// Årstidstræet (`natur.aarstid`) — the four seasons and the item table (Natur PRD-02 §3.2, §4.2).
//
// PURE DATA, Node-importable. An item may belong to MORE than one season (`homes`, the sort engine's
// default accept): the butterfly is right under the spring tree and the summer tree.
//
// THE AMBIGUITY RULE (§3.2): anything a Danish adult could defend in a season that is NOT in its
// `homes` must go — umbrella, rain boots, apples, birthdays, Christmas lights. A test can't judge that,
// so the owner strikes from the W0 brief (`plans/natur/natur-02-art-prompts.md` part 1b), and an item
// he strikes is deleted here, not hidden.
//
// `subtle: true` = the Svær-only "subtler signs of the season" (§3.2's right-hand column). A level
// differs by POOL MEMBERSHIP, which is a legal difficulty axis (`games-catalog.md`).

export type Season = 'foraar' | 'sommer' | 'efteraar' | 'vinter'
/** Left → right order of the four trees. */
export const SEASON_ORDER: readonly Season[] = ['foraar', 'sommer', 'efteraar', 'vinter']

export interface SeasonInfo {
  /** Definite form, as said when a tree is tapped ("foråret"). */
  name: string
  /** As used in the why line ("om foråret"). */
  om: string
}

export const SEASONS: Record<Season, SeasonInfo> = {
  foraar: { name: 'foråret', om: 'om foråret' },
  sommer: { name: 'sommeren', om: 'om sommeren' },
  efteraar: { name: 'efteråret', om: 'om efteråret' },
  vinter: { name: 'vinteren', om: 'om vinteren' },
}

export interface SeasonItem {
  id: string
  /** As spoken, with its article where Danish uses one ("en snemand", "jordbær"). */
  name: string
  /** Definite, capitalised — it opens the why line ("Snemanden", "Jordbærrene"). */
  definite: string
  /** Every TRUE season, first one first in the why line. */
  homes: readonly Season[]
  /** Svær only. */
  subtle: boolean
  /** ≤ 10 words: why it belongs there (§3.2). */
  reason: string
  /** A render already exists — copied and re-trimmed, never re-keyed. */
  reuse?: string
}

const s = (
  id: string,
  name: string,
  definite: string,
  homes: readonly Season[],
  reason: string,
  opts: { subtle?: boolean; reuse?: string } = {},
): SeasonItem => ({ id, name, definite, homes, subtle: opts.subtle ?? false, reason, ...(opts.reuse ? { reuse: opts.reuse } : {}) })

export const SEASON_ITEMS: readonly SeasonItem[] = [
  s('paaskelilje', 'en påskelilje', 'Påskeliljen', ['foraar'], 'Den blomstrer, når det bliver lunt efter vinteren.'),
  s('fugleunge', 'en fugleunge i reden', 'Fugleungen', ['foraar'], 'Fuglene bygger rede og får unger, når det bliver lunt.'),
  s('lam', 'et lam', 'Lammet', ['foraar'], 'Det bliver født, når græsset begynder at gro.'),
  s('knopper', 'knopper på en gren', 'Knopperne', ['foraar'], 'Træerne får nye blade, når det bliver lunt.'),
  s('vintergaek', 'en vintergæk', 'Vintergækken', ['foraar'], 'Den er en af de første blomster efter vinteren.', { subtle: true }),
  s('staer', 'en stær med et strå', 'Stæren', ['foraar'], 'Den kommer hjem fra syd og bygger rede.', { subtle: true }),

  s('is', 'en is', 'Isen', ['sommer'], 'Den køler, når solen varmer.', { reuse: 'mad-is' }),
  s('sandslot', 'et sandslot', 'Sandslottet', ['sommer'], 'Vi leger på stranden, når det er varmt.', { reuse: 'vejr-sandslot' }),
  s('jordbaer', 'jordbær', 'Jordbærrene', ['sommer'], 'De bliver røde og modne, når solen varmer.', { reuse: 'mad-jordbaer' }),
  s('badebold', 'en badebold', 'Badebolden', ['sommer'], 'Vi bader og leger i vandet, når det er varmt.'),
  s('solcreme', 'solcreme', 'Solcremen', ['sommer'], 'Den passer på huden, når solen skinner længe.'),
  s('sankthansbaal', 'et sankthansbål', 'Sankthansbålet', ['sommer'], 'Vi tænder det på årets lyseste aften.', { subtle: true }),
  s('kornmark', 'en mark med korn', 'Kornmarken', ['sommer'], 'Kornet vokser sig højt i solen.', { subtle: true }),

  s('kastanjer', 'kastanjer', 'Kastanjerne', ['efteraar'], 'De falder ned fra træet, når de er modne.'),
  s('svamp', 'en svamp', 'Svampen', ['efteraar'], 'Den skyder op i den våde skovbund.', { reuse: 'natur-svamp' }),
  s('graeskar', 'et græskar', 'Græskarret', ['efteraar'], 'Det er modent og bliver høstet.', { reuse: 'vejr-graeskar' }),
  s('drage', 'en drage', 'Dragen', ['efteraar'], 'Den flyver højt i den stærke blæst.', { reuse: 'vejr-drage' }),
  s('faldneblade', 'faldne blade', 'De faldne blade', ['efteraar'], 'Træerne taber deres blade, når det bliver koldere.'),
  s('gaes', 'gæs på vej mod syd', 'Gæssene', ['efteraar'], 'De flyver mod varmere lande før vinteren.', { subtle: true }),
  s('halmballer', 'halmballer', 'Halmballerne', ['efteraar'], 'Landmanden høster kornet og samler halmen.', { subtle: true }),

  s('snemand', 'en snemand', 'Snemanden', ['vinter'], 'Der skal sne til, og sne falder, når det er koldt.', { reuse: 'vejr-snemand' }),
  s('sneskovl', 'en sneskovl', 'Sneskovlen', ['vinter'], 'Vi skovler sne væk, når det har sneet.', { reuse: 'vejr-sneskovl' }),
  s('vanter', 'vanter', 'Vanterne', ['vinter'], 'De holder fingrene varme, når det fryser.', { reuse: 'toej-vante' }),
  s('kaelk', 'en kælk', 'Kælken', ['vinter'], 'Vi kælker ned ad bakken i sneen.'),
  s('istapper', 'istapper', 'Istapperne', ['vinter'], 'Vandet fryser til is, når det er koldt.'),
  s('fuglebraet', 'et fuglebræt', 'Fuglebrættet', ['vinter'], 'Fuglene får mad, når jorden er frossen.', { subtle: true }),
  s('vandhul', 'et frossent vandhul', 'Vandhullet', ['vinter'], 'Vandet fryser til is i kulden.', { subtle: true }),

  s('sommerfugl', 'en sommerfugl', 'Sommerfuglen', ['foraar', 'sommer'], 'Den flyver mellem blomsterne, når det er lunt.', { reuse: 'sk-sommerfugl' }),
]

/**
 * A level's pool: an item is dealt when at least ONE of its seasons has a tree on the board, and
 * subtle items only when the level allows them. Every item's seasons ∩ shown ≠ ∅, by construction.
 */
export const seasonPool = (shown: readonly Season[], includeSubtle: boolean): SeasonItem[] =>
  SEASON_ITEMS.filter((i) => (includeSubtle || !i.subtle) && i.homes.some((h) => shown.includes(h)))

export const seasonItemById = (id: string): SeasonItem | undefined => SEASON_ITEMS.find((i) => i.id === id)

/** One sound per season, played when an item settles under its tree (§2.1). */
export const aarstidCueOf = (season: Season): string => `aarstid-${season}`
export const AARSTID_SOUND_CUES: readonly string[] = SEASON_ORDER.map(aarstidCueOf)

/** XP pace (PRD-01 §2.5): one item placed = one task, one constant at every level. Re-set in W5. */
export const AARSTIDSTRAEET_TASKS = 8
