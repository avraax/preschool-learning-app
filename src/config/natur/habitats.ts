// Hvor bor dyret? (`natur.dyr`) — the habitats and the animal table (Natur PRD-01 §3.1, §3.2).
//
// PURE DATA, no runtime imports: the prebake enumerator (`shared-narration-clips.js`), the difficulty
// spine and the tests all read it in plain Node, and the game reads the SAME table, so a line built
// from it can never drift between what is baked and what is spoken (`audio-system.md` step 1).
//
// Only Danish animals, and only ones with a clear home (D9) — the duck is banned because it lives on
// both the lake and the farm. An animal with TWO true homes carries both (`homes`), and a drop in
// either is correct (§2.4): a frog is right in the lake and in the bog.

/** Fixed left → right order of the panorama, land to sea (D9). */
export type Habitat = 'skov' | 'mose' | 'soe' | 'bondegaard' | 'strand' | 'hav'
export const HABITAT_ORDER: readonly Habitat[] = ['skov', 'mose', 'soe', 'bondegaard', 'strand', 'hav']

export interface HabitatInfo {
  /** Definite form, as a child hears it ("skoven"). */
  name: string
  /** The preposition phrase a why line uses ("i skoven", "på bondegården"). */
  prep: string
}

export const HABITATS: Record<Habitat, HabitatInfo> = {
  skov: { name: 'skoven', prep: 'i skoven' },
  mose: { name: 'mosen', prep: 'i mosen' },
  soe: { name: 'søen', prep: 'i søen' },
  bondegaard: { name: 'bondegården', prep: 'på bondegården' },
  strand: { name: 'stranden', prep: 'på stranden' },
  hav: { name: 'havet', prep: 'i havet' },
}

/**
 * The SFX an animal makes when it lands in the right place (D10). A recorded animal call where the
 * animal has one, else a soft sound of its home (§2.4) — one press, one sound.
 */
export type AnimalSound = { kind: 'animal' } | { kind: 'habitat'; habitat: Habitat }

export interface Animal {
  id: string
  /** Indefinite noun without the article ("egern"). */
  name: string
  article: 'en' | 'et'
  /** Definite form, capitalised — it opens the why line ("Egernet"). */
  definite: string
  /** Every TRUE home, first one first in the why line. */
  homes: readonly Habitat[]
  /** The "why" after the home(s) — one short sentence (D6). */
  reason: string
  sound: AnimalSound
  /** A render already exists as a reward sticker (§4.6) — copied and re-trimmed, never re-keyed. */
  reuse?: string
}

const call: AnimalSound = { kind: 'animal' }
const home = (habitat: Habitat): AnimalSound => ({ kind: 'habitat', habitat })

export const ANIMALS: readonly Animal[] = [
  { id: 'egern', name: 'egern', article: 'et', definite: 'Egernet', homes: ['skov'], reason: 'Det klatrer i træerne og gemmer nødder.', sound: call },
  { id: 'pindsvin', name: 'pindsvin', article: 'et', definite: 'Pindsvinet', homes: ['skov'], reason: 'Det sover i bladene under buskene.', sound: call },
  { id: 'raadyr', name: 'rådyr', article: 'et', definite: 'Rådyret', homes: ['skov'], reason: 'Det gemmer sig mellem træerne.', sound: call },
  { id: 'raev', name: 'ræv', article: 'en', definite: 'Ræven', homes: ['skov'], reason: 'Den graver sin hule mellem træerne.', sound: call, reuse: 'dyr-raev' },
  { id: 'graevling', name: 'grævling', article: 'en', definite: 'Grævlingen', homes: ['skov'], reason: 'Den graver lange gange under skoven.', sound: home('skov') },
  { id: 'ugle', name: 'ugle', article: 'en', definite: 'Uglen', homes: ['skov'], reason: 'Den sidder i træerne og jager om natten.', sound: call, reuse: 'sk-ugle' },
  // + ulv, myre, kylling, haj (owner, 2026-12-19: more variety from art already in the app — each with
  // ONE clear Danish home; pets, mice, bees, butterflies, the bear and the duck stay out).
  { id: 'ulv', name: 'ulv', article: 'en', definite: 'Ulven', homes: ['skov'], reason: 'Den lever i de store skove og løber i flok.', sound: call, reuse: 'ordleg/ulv' },
  { id: 'myre', name: 'myre', article: 'en', definite: 'Myren', homes: ['skov'], reason: 'Den bygger en stor myretue af nåle og blade.', sound: home('skov'), reuse: 'sk-myre' },
  { id: 'spaette', name: 'spætte', article: 'en', definite: 'Spætten', homes: ['skov'], reason: 'Den hakker huller i træerne.', sound: call },
  { id: 'ko', name: 'ko', article: 'en', definite: 'Koen', homes: ['bondegaard'], reason: 'Landmanden malker den og passer den.', sound: call, reuse: 'dyr-ko' },
  { id: 'gris', name: 'gris', article: 'en', definite: 'Grisen', homes: ['bondegaard'], reason: 'Landmanden giver den mad i stalden.', sound: call, reuse: 'dyr-gris' },
  { id: 'faar', name: 'får', article: 'et', definite: 'Fåret', homes: ['bondegaard'], reason: 'Landmanden klipper dets uld.', sound: call, reuse: 'dyr-faar' },
  { id: 'hest', name: 'hest', article: 'en', definite: 'Hesten', homes: ['bondegaard'], reason: 'Den står i stalden, og landmanden passer den.', sound: call, reuse: 'dyr-hest' },
  { id: 'hoene', name: 'høne', article: 'en', definite: 'Hønen', homes: ['bondegaard'], reason: 'Den lægger æg i hønsehuset.', sound: call, reuse: 'sk-hoene' },
  { id: 'kylling', name: 'kylling', article: 'en', definite: 'Kyllingen', homes: ['bondegaard'], reason: 'Den kommer ud af et æg i hønsehuset.', sound: call, reuse: 'farver/chick' },
  { id: 'ged', name: 'ged', article: 'en', definite: 'Geden', homes: ['bondegaard'], reason: 'Den bor i en fold, og landmanden passer den.', sound: call },
  { id: 'hval', name: 'hval', article: 'en', definite: 'Hvalen', homes: ['hav'], reason: 'Den er så stor, at den kun kan svømme i havet.', sound: call, reuse: 'hav-hval' },
  { id: 'delfin', name: 'delfin', article: 'en', definite: 'Delfinen', homes: ['hav'], reason: 'Den svømmer hurtigt i de store bølger.', sound: call, reuse: 'hav-delfin' },
  { id: 'haj', name: 'haj', article: 'en', definite: 'Hajen', homes: ['hav'], reason: 'Den svømmer langt ude i det dybe hav.', sound: home('hav'), reuse: 'ordleg/haj' },
  { id: 'torsk', name: 'torsk', article: 'en', definite: 'Torsken', homes: ['hav'], reason: 'Den svømmer i det salte vand.', sound: home('hav') },
  { id: 'vandmand', name: 'vandmand', article: 'en', definite: 'Vandmanden', homes: ['hav'], reason: 'Den flyder rundt i det salte vand.', sound: home('hav') },
  { id: 'blaeksprutte', name: 'blæksprutte', article: 'en', definite: 'Blæksprutten', homes: ['hav'], reason: 'Den gemmer sig på havets bund.', sound: home('hav'), reuse: 'hav-blaeksprutte' },
  { id: 'sael', name: 'sæl', article: 'en', definite: 'Sælen', homes: ['hav', 'strand'], reason: 'Den svømmer i havet og hviler på stranden.', sound: call }, // own whole-body render (batch K) — the sticker was cut at a waterline
  { id: 'soestjerne', name: 'søstjerne', article: 'en', definite: 'Søstjernen', homes: ['hav', 'strand'], reason: 'Den kravler langsomt på bunden.', sound: home('strand') },
  { id: 'krabbe', name: 'krabbe', article: 'en', definite: 'Krabben', homes: ['hav', 'strand'], reason: 'Den kravler sidelæns mellem stenene.', sound: home('strand'), reuse: 'hav-krabbe' },
  { id: 'musling', name: 'musling', article: 'en', definite: 'Muslingen', homes: ['hav', 'strand'], reason: 'Den sidder fast på stenene i vandet.', sound: home('strand') }, // own render (a blue mussel), not the spiral-shell sticker
  { id: 'maage', name: 'måge', article: 'en', definite: 'Mågen', homes: ['strand', 'hav'], reason: 'Den flyver over vandet og fanger fisk.', sound: call },
  { id: 'strandskade', name: 'strandskade', article: 'en', definite: 'Strandskaden', homes: ['strand'], reason: 'Den leder efter muslinger i sandet.', sound: home('strand') }, // no usable CC0 oystercatcher call (W4 search, 2026-12-19)
  { id: 'svane', name: 'svane', article: 'en', definite: 'Svanen', homes: ['soe'], reason: 'Den svømmer på søen og spiser planter i vandet.', sound: call }, // own whole-body render (batch K) — the sticker was cut at a waterline
  { id: 'gedde', name: 'gedde', article: 'en', definite: 'Gedden', homes: ['soe'], reason: 'Den svømmer i det ferske vand i søen.', sound: home('soe') },
  { id: 'haletudse', name: 'haletudse', article: 'en', definite: 'Haletudsen', homes: ['soe', 'mose'], reason: 'Den svømmer i vandet, til den bliver en frø.', sound: home('soe') },
  { id: 'froe', name: 'frø', article: 'en', definite: 'Frøen', homes: ['soe', 'mose'], reason: 'Den lægger sine æg i vandet.', sound: call },
  { id: 'guldsmed', name: 'guldsmed', article: 'en', definite: 'Guldsmeden', homes: ['soe', 'mose'], reason: 'Den flyver over vandet og fanger myg.', sound: call },
  { id: 'trane', name: 'trane', article: 'en', definite: 'Tranen', homes: ['mose'], reason: 'Den går på lange ben i den våde mose.', sound: call },
  { id: 'salamander', name: 'vandsalamander', article: 'en', definite: 'Vandsalamanderen', homes: ['mose', 'soe'], reason: 'Den lægger sine æg i små vandhuller.', sound: home('mose') },
]

/**
 * The SFX cue an animal plays when it lands home (D10): its own call, or its home's sound. The cue ids
 * name the files `public/sounds/ui/natur-<cue>.mp3` (baked by `scripts/fetch-natur-sfx.mjs`).
 */
export const soundCueOf = (a: Animal): string =>
  a.sound.kind === 'animal' ? a.id : `habitat-${a.sound.habitat}`

/** Every Natur sound the game can play — the coverage guard holds each to a shipped file. */
export const NATUR_SOUND_CUES: readonly string[] = [...new Set(ANIMALS.map(soundCueOf))]

/**
 * How big an animal sits IN THE LANDSCAPE once placed, relative to a medium animal (1). The tray shows
 * every animal at one size (owner, 2026-12-19); the world is where real proportions help it look natural
 * — a whale is not frog-sized next to it. Deliberately COMPRESSED (0.7–1.3, not true scale) so the
 * smallest stays a readable, tappable picture. An animal not listed is 1.
 */
export const WORLD_SCALE: Readonly<Record<string, number>> = {
  hval: 1.3, hest: 1.18, ko: 1.15, delfin: 1.12, raadyr: 1.08, sael: 1.08, svane: 1.05, trane: 1.05, ged: 1.0,
  gris: 1.0, faar: 1.0, raev: 0.95, graevling: 0.92, gedde: 0.9, torsk: 0.88, ugle: 0.88, blaeksprutte: 0.88,
  hoene: 0.85, maage: 0.85, strandskade: 0.85, vandmand: 0.85, egern: 0.8, pindsvin: 0.8, spaette: 0.8,
  krabbe: 0.8, soestjerne: 0.78, froe: 0.75, salamander: 0.75, musling: 0.72, guldsmed: 0.72, haletudse: 0.7,
  haj: 1.15, ulv: 1.0, kylling: 0.72, myre: 0.7,
}
export const worldScaleOf = (id: string): number => WORLD_SCALE[id] ?? 1

/** The animal ids, in table order — the art-coverage guard reads the directory against this. */
export const ANIMAL_IDS: readonly string[] = ANIMALS.map((a) => a.id)

export const animalById = (id: string): Animal | undefined => ANIMALS.find((a) => a.id === id)

/**
 * XP pace (§2.5): one animal placed = one task, normalised so XP per minute of real play matches a
 * quiz. ONE constant, identical at every level (XP never depends on difficulty); it is also the prompt
 * bag's no-repeat window, and every level's pool must be at least this big (`games-catalog.md`).
 * Starting value 8 — one drag plus a ~1.2 s come-alive is about one quiz answer plus its echo. Measured
 * and re-set in W6.
 */
export const HVOR_BOR_DYRET_TASKS = 8

/** An animal is in a level's pool when at least one of its homes is shown (§3.2). */
export const animalPool = (shown: readonly Habitat[]): Animal[] =>
  ANIMALS.filter((a) => a.homes.some((h) => shown.includes(h)))
