// Byggeklodser's piece table (Krea PRD-04 §3) — PURE data: what every piece IS, so the world rules, the
// scene and the tray all read one source. No three.js, no React.
//
// Owner 2026-11-28 (HFXG8 + three rounds): Hus gets tag/hegn/trappe, Natur trees/bush/flower/rock and the
// two ground tiles, Dyr twelve animals and two people. Every piece but cubes, boxes and tiles TURNS when
// tapped again with the same piece; nothing attaches to nature, animals, the fence or the roof.

/** How a piece is shaped and placed. */
export type PieceShape =
  /** A full cube (the clay cube or a material box): stacks and attaches anywhere. */
  | 'box'
  /** A thin panel (window, door, fence): fits itself to the wall beside it (PRD-04 §4.2). */
  | 'panel'
  /** A model standing on something (trees, animals, people): faces the child. */
  | 'object'
  /** Steps that climb towards the block behind them. */
  | 'stairs'
  /** One gable roof over a whole building's top (PRD-04 §4.4). */
  | 'roof'
  /** A flat ground tile at y = −1 (pond, path): anything can stand on it. */
  | 'tile'

/** The panel's folder tabs (owner 2026-11-28: four, then people got their own — "a man, a woman, a girl, a boy and a baby"). */
export const PIECE_TABS = ['klodser', 'hus', 'legeplads', 'natur', 'dyr', 'folk', 'trafik'] as const
export type PieceTab = (typeof PIECE_TABS)[number]

export interface PieceInfo {
  shape: PieceShape
  tab: PieceTab
  /** Footprint: cells wide (along the piece's front) and tall. Depth is always one cell. */
  w: number
  h: number
  /** Can another piece attach to (stand on / stick to) this one? */
  attach: boolean
  /** Does tapping it again with the same piece turn it? */
  turns: boolean
  /** Does it wear the picked colour (and can a colour cube repaint it)? */
  tinted: boolean
  /** Needs ground or a block under it — a wall's side won't hold it. */
  support: boolean
  /** Only on a pond tile (the boat, the fish). */
  onWater?: boolean
}

const box = (tab: PieceTab, tinted = false): PieceInfo => ({ shape: 'box', tab, w: 1, h: 1, attach: true, turns: false, tinted, support: false })
const obj = (tab: PieceTab, h = 1, tinted = false): PieceInfo => ({ shape: 'object', tab, w: 1, h, attach: false, turns: true, tinted, support: true })
const tile = (): PieceInfo => ({ shape: 'tile', tab: 'natur', w: 1, h: 1, attach: true, turns: false, tinted: false, support: false })

/** Every piece, in tray order inside its tab. The order is the tray's order. */
export const PIECES = {
  cube: box('klodser', true),
  wood: box('hus'),
  brick: box('hus'),
  stone: box('hus'),
  metal: box('hus'),
  glass: box('hus'),
  window: { shape: 'panel', tab: 'hus', w: 2, h: 2, attach: true, turns: true, tinted: false, support: false },
  door: { shape: 'panel', tab: 'hus', w: 2, h: 3, attach: true, turns: true, tinted: false, support: false },
  roof: { shape: 'roof', tab: 'hus', w: 1, h: 1, attach: false, turns: true, tinted: true, support: false },
  fence: { shape: 'panel', tab: 'hus', w: 1, h: 1, attach: false, turns: true, tinted: false, support: true },
  stairs: { shape: 'stairs', tab: 'hus', w: 1, h: 1, attach: true, turns: true, tinted: false, support: false },
  appleTree: obj('natur', 3),
  pine: obj('natur', 3),
  bush: obj('natur'),
  flower: obj('natur', 1, true),
  sunflower: obj('natur', 2, true),
  mushroom: obj('natur'),
  rock: obj('natur'),
  water: tile(),
  path: tile(),
  cow: obj('dyr'),
  pig: obj('dyr'),
  sheep: obj('dyr'),
  horse: obj('dyr', 2),
  hen: obj('dyr'),
  dog: obj('dyr'),
  cat: obj('dyr'),
  rabbit: obj('dyr'),
  duck: obj('dyr'),
  frog: obj('dyr'),
  fish: { ...obj('dyr'), onWater: true },
  man: obj('folk', 2),
  woman: obj('folk', 2),
  boy: obj('folk', 2),
  girl: obj('folk', 2),
  baby: obj('folk'),
  grandma: obj('folk', 2),
  grandpa: obj('folk', 2),
  // Round 2 (owner 2026-11-28): no catch-all tab, every tab ONE theme a child sees in its picture — what
  // stands at a house (postkasse, flagstang) is Hus; the playground (with its bench and lamp) is Legeplads.
  mailbox: obj('hus'),
  // Ten cells: a Danish garden flagpole stands well above a one-storey house (owner 2026-11-28; models.ts).
  flag: obj('hus', 10),
  swing: { ...obj('legeplads', 2), w: 2 },
  slide: { ...obj('legeplads', 2), w: 2 },
  sandbox: obj('legeplads'),
  trampoline: obj('legeplads'),
  tent: obj('legeplads', 1, true),
  bench: obj('legeplads'),
  lamp: obj('legeplads', 2),
  car: obj('trafik', 1, true),
  tractor: obj('trafik'),
  bike: obj('trafik'),
  boat: { ...obj('trafik', 1, true), onWater: true },
} as const satisfies Record<string, PieceInfo>

export type BlockKind = keyof typeof PIECES
export const BLOCK_KINDS = Object.keys(PIECES) as BlockKind[]
export const pieceInfo = (k: BlockKind): PieceInfo => PIECES[k]
export const piecesInTab = (t: PieceTab): BlockKind[] => BLOCK_KINDS.filter((k) => PIECES[k].tab === t)
/** Pieces with more than one cell (door, window, trees, horse, people) or a roof: anchor + parts. */
export const isMultiCell = (k: BlockKind): boolean => PIECES[k].shape === 'roof' || PIECES[k].w * PIECES[k].h > 1
/** Something a panel can line up with, a stair can climb onto, a flank of a gap. */
export const isSolid = (k: BlockKind): boolean => {
  const s = PIECES[k].shape
  return s === 'box' || s === 'panel' || s === 'stairs'
}
