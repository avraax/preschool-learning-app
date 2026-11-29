// Everything Krea says (Krea PRD-01 §2.3.15), built here so the prebake enumerator can reach it
// (`.claude/rules/audio-system.md` protocol, step 1). Narration GUIDES, it is not chatty: the welcome,
// the colour name on pick, the "Nyt papir?" confirm, Tegn med Mig's step lines and one describing line
// when a guided or colour-in piece is done (`kreaSubjects.ts`, `kreaPages.ts`) — silent while drawing.
// (Fri Tegning's done line "Du har brugt {n} farver" went with its done button, owner 2026-10-16: a
// free canvas has no finish.)
//
// It DESCRIBES, it never grades or praises the product: "Se, fisken svømmer!", never "Sikke en
// flot tegning" (Lepper 1973 ran exactly this on preschoolers drawing; inflated praise backfires —
// Brummelman 2016). `kreaPhrases.test.ts` fails on "flot", "smuk" or "dygtig" in any Krea line.
//
// Explicit `.ts` extension: this module is in `shared-narration-clips.js`'s plain-Node import graph.

import { PALETTE_13, type CrayonColor } from './kreaPalette.ts'
import { KREA_STAMP_IDS, KREA_STAMP_NAME } from './kreaStamps.ts'
import { allSubjectLines } from './kreaSubjects.ts'
import { allPageLines } from './kreaPages.ts'
import { allBeadLines } from './kreaBeads.ts'

/** The crayon's spoken Danish name — said on every pick, so each choice is a tiny Farver lesson. */
export const KREA_COLOR_NAME: Record<CrayonColor, string> = {
  roed: 'rød',
  orange: 'orange',
  gul: 'gul',
  lysegroen: 'lysegrøn',
  groen: 'grøn',
  lyseblaa: 'lyseblå',
  blaa: 'blå',
  lilla: 'lilla',
  lyseroed: 'lyserød',
  beige: 'beige',
  brun: 'brun',
  sort: 'sort',
  hvid: 'hvid',
}

export const KREA_COLORS = PALETTE_13

/** The rainbow crayon's spoken name — said when it is picked, like every crayon. */
export const KREA_RAINBOW_NAME = 'regnbue'

/** The welcome titles = the tile titles (`categoryThemes.ts`). */
export const KREA_WELCOME_TITLES = ['Fri Tegning', 'Tegn med Mig', 'Farvelæg', 'Perleplade', 'Byggeklodser'] as const

/** The discard confirm, spoken because a 5-year-old can't read "Er du sikker?" (§2.1.4). */
export const NEW_PAPER_TITLE = 'Nyt papir?'
export const NEW_PAPER_LINE = 'Vil du have et nyt papir? Din tegning forsvinder.'

/** Perleplade's version of the same confirm (PRD-02 §2.6): a fresh board, the beads go. */
export const NEW_BOARD_TITLE = 'Ny plade?'
export const NEW_BOARD_LINE = 'Vil du have en ny plade? Dine perler forsvinder.'

/** Byggeklodser's version of the confirm (PRD-03 §2.2.12): a fresh plate, the blocks go. It was "Ny ø?"
 * until the plate stopped being an island (owner, 2026-11-06: a studio plate, not a floating island). */
export const NEW_BUILD_TITLE = 'Ny byggeplade?'
export const NEW_BUILD_LINE = 'Vil du have en ny byggeplade? Dine klodser forsvinder.'

/** Byggeklodser's special blocks, said on pick like a crayon's colour (PRD-03 §2.2.8). No wheel: owner,
 * 2026-11-06 (GR5YE). */
export const BLOCK_SPECIAL_NAME = { window: 'vindue', door: 'dør' } as const
/** Byggeklodser's material boxes, spoken when picked (owner 2026-11-07). */
export const BLOCK_MATERIAL_NAME = { wood: 'træ', brick: 'mursten', stone: 'sten', metal: 'metal', glass: 'glas' } as const
/**
 * Byggeklodser's new pieces (Krea PRD-04, owner 2026-11-28), said on pick. The leafy tree is "æbletræ" —
 * "træ" is already the wood box's name. Keys are the piece kinds in `blocks/blockKinds.ts`.
 */
export const BLOCK_NEW_PIECE_NAME = {
  roof: 'tag', fence: 'hegn', stairs: 'trappe',
  appleTree: 'æbletræ', pine: 'grantræ', bush: 'busk', flower: 'blomst', rock: 'klippe', water: 'vand', path: 'sti',
  cow: 'ko', pig: 'gris', sheep: 'får', horse: 'hest', hen: 'høne', dog: 'hund', cat: 'kat', rabbit: 'kanin', duck: 'and', frog: 'frø',
  sunflower: 'solsikke', mushroom: 'svamp', fish: 'fisk',
  boat: 'båd', car: 'bil', golf: 'golf', tractor: 'traktor', bike: 'cykel', bench: 'bænk', lamp: 'lygtepæl', swing: 'gynge', slide: 'rutsjebane',
  sandbox: 'sandkasse', trampoline: 'trampolin', flag: 'flagstang', mailbox: 'postkasse', tent: 'telt',
  grass: 'græs', soil: 'jord', sand: 'sand', snow: 'sne', asphalt: 'asfalt', paving: 'fliser', stones: 'trædesten', bridge: 'bro',
  grassBlock: 'græsklods', soilBlock: 'jordklods', hedge: 'hæk', carrot: 'gulerod', cabbage: 'kål',
  man: 'mand', woman: 'kvinde', boy: 'dreng', girl: 'pige', baby: 'baby', grandma: 'bedstemor', grandpa: 'bedstefar',
} as const
/** Every piece but the cube (which says its colour), by kind. */
export const BLOCK_PIECE_NAME = { ...BLOCK_MATERIAL_NAME, ...BLOCK_SPECIAL_NAME, ...BLOCK_NEW_PIECE_NAME } as const
/** The panel's four picture tabs, said when picked (a tab is a picture, not a word, to a non-reader). */
export const BLOCK_TAB_NAME = { klodser: 'klodser', hus: 'hus', underlag: 'underlag', natur: 'natur', legeplads: 'legeplads', dyr: 'dyr', folk: 'mennesker', trafik: 'køretøjer' } as const

/** Every Krea line the app can speak — the enumerator walks this, and the guards read it too. */
export function allKreaLines(): string[] {
  const lines: string[] = [...KREA_WELCOME_TITLES, NEW_PAPER_LINE, NEW_BOARD_LINE, NEW_BUILD_LINE, KREA_RAINBOW_NAME, ...Object.values(BLOCK_PIECE_NAME), ...Object.values(BLOCK_TAB_NAME)]
  for (const c of KREA_COLORS) lines.push(KREA_COLOR_NAME[c])
  for (const id of KREA_STAMP_IDS) lines.push(KREA_STAMP_NAME[id])
  lines.push(...allSubjectLines(), ...allPageLines(), ...allBeadLines())
  return lines
}
