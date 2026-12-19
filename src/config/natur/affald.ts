// Sorter affaldet (`natur.affald`) — the fractions and the item table (Natur PRD-02 §3.1, §4.1).
//
// PURE DATA, Node-importable (the prebake enumerator, the tests and the game read the SAME table).
//
// THE RULE THIS FILE EXISTS FOR (§4.1): a child told "wrong" for what their family correctly does at
// home is the one failure this game can't afford. So every item here is on the TILLADT list of its
// fraction in the NATIONAL sorting criteria every municipality must follow since 2021/22 — what still
// varies between municipalities is only which fractions share a container (papir+pap, plast+metal,
// mad+rest in a two-compartment bin), and the pictogram on the bin is the same either way. Pap, tekstil
// and mad- og drikkekartoner are left out (§8), and so is anything pant: a deposit can or bottle goes
// back to the shop, not into a bin.
//
//   Source: Miljøstyrelsen, "Vejledning om sorteringskriterier for husholdningsaffald",
//   VEJ nr 9793 af 01/07/2022 (gældende when read 2026-12-19) — AFFALD_SOURCE below.
//
// Two items differ from the PRD's §3.1 table, both because of that source (W0 brief, part 1a):
//   • NO BATTERY. Batteries are their own national fraction with their own red battery pictogram, and
//     restaffald's list says "Batterier (som batterier)". "Batteriet skal i farligt affald" would
//     contradict the sign on the child's own bin. Replaced by neglelak ("Neglelak og neglelaksfjerner"
//     is named under farligt affald).
//   • The paint tin is shown WITH paint in it ("Malingrester"); an empty dried tin is not on the list.
//
// Colours are the OFFICIAL pictogram backgrounds: CMYK from the vejledning, hex from the pictogram
// system's own site (they agree on every CMYK value). Never guess one from memory.
export const AFFALD_SOURCE = 'https://www.retsinformation.dk/eli/retsinfo/2022/9793/pdf'
export const AFFALD_COLOUR_SOURCE = 'https://www.affaldspiktogrammer.dk/piktogrammer'

export type Fraction = 'mad' | 'papir' | 'plast' | 'glas' | 'metal' | 'rest' | 'farligt'
/** Left → right order of the bin row. */
export const FRACTION_ORDER: readonly Fraction[] = ['mad', 'papir', 'plast', 'glas', 'metal', 'rest', 'farligt']

export interface FractionInfo {
  /** As spoken and as a child hears it at home ("madaffald", "farligt affald"). */
  name: string
  /** Official pictogram background (the motif is always white on it). */
  hex: string
  cmyk: string
  /** The "what happens next" — the real lesson: sorting makes new things (§2.1). */
  reason: string
  /**
   * The id of the white MOTIF we draw on this bin's pictogram (our own drawing, §2 E1). It may NEVER be
   * an item in the pool (§5: no board restates its own answer) — `affald.test.ts` pins it.
   */
  motif: string
}

export const FRACTIONS: Record<Fraction, FractionInfo> = {
  mad: { name: 'madaffald', hex: '#00A04B', cmyk: '80 0 90 0', reason: 'Det bliver til biogas og ny jord.', motif: 'fiskeben' },
  papir: { name: 'papir', hex: '#0082BE', cmyk: '95 35 5 0', reason: 'Det bliver til nyt papir.', motif: 'papirark' },
  plast: { name: 'plast', hex: '#961E82', cmyk: '50 95 0 0', reason: 'Det bliver smeltet og lavet til ny plast.', motif: 'plastflaske' },
  glas: { name: 'glas', hex: '#21B685', cmyk: '75 0 55 0', reason: 'Det bliver smeltet og lavet til nye glas.', motif: 'vinglas' },
  metal: { name: 'metal', hex: '#5A6E78', cmyk: '25 0 0 65', reason: 'Det bliver smeltet og lavet til nyt metal.', motif: 'gryde' },
  rest: { name: 'restaffald', hex: '#141414', cmyk: '20 20 20 100', reason: 'Det kan ikke bruges igen, så det bliver brændt og giver varme.', motif: 'affaldspose' },
  farligt: { name: 'farligt affald', hex: '#E10F1E', cmyk: '0 100 90 0', reason: 'Det er farligt for naturen, så det skal afleveres for sig selv.', motif: 'flamme' },
}

export interface WasteItem {
  id: string
  /** What the item is called with its article, as spoken ("en bananskræl"). */
  name: string
  /** Definite, capitalised — it opens the why line ("Bananskrællen"). */
  definite: string
  /** Exactly one fraction (`homes` keeps the sort engine's default `accepts`). */
  homes: readonly [Fraction]
  /** The vejledning's TILLADT wording that puts it there — the audit trail for §4.1. */
  listed: string
}

const w = (id: string, name: string, definite: string, f: Fraction, listed: string): WasteItem => ({
  id,
  name,
  definite,
  homes: [f],
  listed,
})

export const WASTE_ITEMS: readonly WasteItem[] = [
  w('bananskraell', 'en bananskræl', 'Bananskrællen', 'mad', 'Frugt og grønt'),
  w('aebleskrog', 'et æbleskrog', 'Æbleskroget', 'mad', 'Frugt og grønt'),
  w('aeggeskal', 'en æggeskal', 'Æggeskallen', 'mad', 'Æggeskaller'),
  w('broedskorpe', 'en brødskorpe', 'Brødskorpen', 'mad', 'Brød og kager'),
  w('kartoffelskraell', 'en kartoffelskræl', 'Kartoffelskrællen', 'mad', 'Frugt og grønt'),
  w('gulerodstop', 'en gulerodstop', 'Gulerodstoppen', 'mad', 'Frugt og grønt'),

  w('avis', 'en avis', 'Avisen', 'papir', 'Aviser'),
  w('tegning', 'en tegning', 'Tegningen', 'papir', 'Kontorpapir'),
  w('brev', 'et brev', 'Brevet', 'papir', 'Kuverter med eller uden rude'),
  w('reklame', 'en reklame', 'Reklamen', 'papir', 'Reklamer'),
  // Not "et blad": in a nature game the child hears "leaf".
  w('tegneserie', 'en tegneserie', 'Tegneserien', 'papir', 'Magasiner'),

  w('shampooflaske', 'en shampooflaske', 'Shampooflasken', 'plast', 'Plastdunke (fra fx … sæbe)'),
  w('plastpose', 'en plastpose', 'Plastposen', 'plast', 'Plastposer (uden metalfilm)'),
  w('yoghurtbaeger', 'et yoghurtbæger', 'Yoghurtbægeret', 'plast', 'Plastbøtter'),
  w('plastbakke', 'en plastbakke', 'Plastbakken', 'plast', 'Plastbakker'),
  w('bobleplast', 'et stykke bobleplast', 'Bobleplasten', 'plast', 'Bobleplast'),

  w('syltetoejsglas', 'et syltetøjsglas', 'Syltetøjsglasset', 'glas', 'Konservesglas'),
  // Rendered with NO deposit mark (§4.1 pant).
  w('glasflaske', 'en glasflaske', 'Glasflasken', 'glas', 'Glasflasker (uden pant)'),
  // Owner, 2026-12-19: the drinking glass over the perfume bottle ("Drikkeglas" is named outright; a
  // perfume bottle's spray pump should come off first). Not the bin's motif — that is a STEMMED glass.
  w('drikkeglas', 'et drikkeglas', 'Drikkeglasset', 'glas', 'Drikkeglas'),

  w('konservesdaase', 'en konservesdåse', 'Konservesdåsen', 'metal', 'Konservesdåser'),
  w('metallaag', 'et låg af metal', 'Låget', 'metal', 'Kapsler og låg'),
  w('alufolie', 'et stykke alufolie', 'Alufolien', 'metal', 'Stanniol'),
  w('kapsel', 'en kapsel', 'Kapslen', 'metal', 'Kapsler og låg'),

  w('ble', 'en ble', 'Bleen', 'rest', 'Bleer'),
  w('stoevsugerpose', 'en støvsugerpose', 'Støvsugerposen', 'rest', 'Støvsugerposer'),
  w('koekkenrulle', 'et beskidt stykke køkkenrulle', 'Køkkenrullen', 'rest', 'Servietter · Snavset papir og pap'),
  w('plaster', 'et plaster', 'Plastret', 'rest', 'hygiejneaffald (som Hygiejnebind, Vatpinde)'),

  w('malerboette', 'en malerbøtte', 'Malerbøtten', 'farligt', 'Malingrester'),
  w('spraydaase', 'en spraydåse', 'Spraydåsen', 'farligt', 'Spraydåser fx deodoranter'),
  w('neglelak', 'en neglelak', 'Neglelakken', 'farligt', 'Neglelak og neglelaksfjerner'),
]

/**
 * Ids that may never exist: anything with a deposit mark goes back to the shop (§4.1 pant), and the
 * battery has its own national fraction (see the header). The test holds the table against this list.
 */
export const DENIED_ITEM_IDS: readonly string[] = ['daase-sodavand', 'plastflaske-pant', 'sodavandsdaase', 'batteri']

/** An item is in a level's pool when its fraction's bin is shown. */
export const wastePool = (bins: readonly Fraction[]): WasteItem[] =>
  WASTE_ITEMS.filter((i) => bins.includes(i.homes[0]))

export const wasteItemById = (id: string): WasteItem | undefined => WASTE_ITEMS.find((i) => i.id === id)

/** The SFX cue for a correct drop — the material sound IS the verdict (one press = one sound). */
export const affaldCueOf = (f: Fraction): string => `affald-${f}`
export const AFFALD_SOUND_CUES: readonly string[] = FRACTION_ORDER.map(affaldCueOf)

/**
 * XP pace (PRD-01 §2.5): one item sorted = one task. ONE constant, identical at every level; it is also
 * the bag's no-repeat window. Starting value 8, measured and re-set in W5.
 */
export const SORTER_AFFALDET_TASKS = 8
