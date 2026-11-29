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
export const PIECE_TABS = ['klodser', 'hus', 'underlag', 'natur', 'legeplads', 'dyr', 'folk', 'trafik'] as const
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
  /** A PLANT (PRD-05): stands on grass or soil (tile or block) or the plain ground — never on asphalt etc. */
  plant?: boolean
  /** Grows only in soil (a jord tile or a jordklods): the kitchen garden. */
  soilOnly?: boolean
  /** Can be laid by DRAGGING a finger (ground surfaces, fence, hedge — PRD-05 §2.2). */
  paint?: boolean
  /** RESTED: kept (old builds still draw it) but not offered in any tab. */
  rested?: boolean
}

const box = (tab: PieceTab, tinted = false): PieceInfo => ({ shape: 'box', tab, w: 1, h: 1, attach: true, turns: false, tinted, support: false })
const obj = (tab: PieceTab, h = 1, tinted = false): PieceInfo => ({ shape: 'object', tab, w: 1, h, attach: false, turns: true, tinted, support: true })
const tile = (tab: PieceTab = 'underlag', turns = false): PieceInfo => ({ shape: 'tile', tab, w: 1, h: 1, attach: true, turns, tinted: false, support: false, paint: true })
const plant = (h = 1, tinted = false, soilOnly = false): PieceInfo => ({ ...obj('natur', h, tinted), plant: true, ...(soilOnly ? { soilOnly: true } : {}) })

/** Every piece, in tray order inside its tab. The order is the tray's order. */
export const PIECES = {
  cube: box('klodser', true),
  // Tabs regrouped (owner 2026-11-29): the stackable ground cubes are BLOCKS (Klodser, after the 13 colours);
  // Underlag is the flat natural ground only; the road surfaces sit in Trafik beside the cars; the hedge is a
  // garden border beside the fence (Hus) - as a green cube among the trees it read as a stray grass block.
  grassBlock: box('klodser'),
  soilBlock: box('klodser'),
  wood: box('hus'),
  brick: box('hus'),
  stone: box('hus'),
  metal: box('hus'),
  glass: box('hus'),
  window: { shape: 'panel', tab: 'hus', w: 2, h: 2, attach: true, turns: true, tinted: false, support: false },
  door: { shape: 'panel', tab: 'hus', w: 2, h: 3, attach: true, turns: true, tinted: false, support: false },
  roof: { shape: 'roof', tab: 'hus', w: 1, h: 1, attach: false, turns: true, tinted: true, support: false },
  fence: { shape: 'panel', tab: 'hus', w: 1, h: 1, attach: false, turns: true, tinted: false, support: true, paint: true },
  hedge: { ...box('hus'), paint: true },
  // Rested 2026-11-29 (owner: "I don't see where it can be connected naturally" - nothing to climb to yet).
  stairs: { shape: 'stairs', tab: 'hus', w: 1, h: 1, attach: true, turns: true, tinted: false, support: false, rested: true },
  // Underlag (PRD-05): the natural ground — flat surfaces laid by tap or by dragging.
  grass: tile(),
  soil: tile(),
  sand: tile(),
  snow: tile(),
  stones: tile(),
  water: tile(),
  // Natur: the wild first, then the flowers, then the kitchen garden (soil only).
  appleTree: plant(3),
  pine: plant(3),
  bush: plant(),
  rock: obj('natur'),
  mushroom: plant(),
  flower: plant(1, true),
  sunflower: plant(2, true),
  carrot: plant(1, false, true),
  cabbage: plant(1, false, true),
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
  // ONE cell tall (owner KZR8Y 2026-11-29: "Menneskerne er for store" beside the cars and the road).
  man: obj('folk'),
  woman: obj('folk'),
  boy: obj('folk'),
  girl: obj('folk'),
  baby: obj('folk'),
  grandma: obj('folk'),
  grandpa: obj('folk'),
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
  // Trafik: the ways first (the 3-wide road, the bridge, paving, a path), then what drives on them.
  asphalt: tile('trafik'),
  bridge: tile('trafik', true),
  paving: tile('trafik'),
  path: tile('trafik'),
  car: obj('trafik', 1, true),
  // The family's black VW Golf 7 GTE (owner KZR8Y): its own colours, so not tinted.
  golf: obj('trafik'),
  tractor: obj('trafik'),
  bike: obj('trafik'),
  boat: { ...obj('trafik', 1, true), onWater: true },
} as const satisfies Record<string, PieceInfo>

export type BlockKind = keyof typeof PIECES
export const BLOCK_KINDS = Object.keys(PIECES) as BlockKind[]
export const pieceInfo = (k: BlockKind): PieceInfo => PIECES[k]
export const piecesInTab = (t: PieceTab): BlockKind[] => BLOCK_KINDS.filter((k) => PIECES[k].tab === t && !(PIECES[k] as PieceInfo).rested)
/** Pieces with more than one cell (door, window, trees, horse, people) or a roof: anchor + parts. */
/** A VEHICLE (car, Golf, tractor, bike): keeps to a road's lane. Not the boat, not the road surfaces in its tab. */
export const isVehicle = (k: BlockKind): boolean => PIECES[k].tab === 'trafik' && PIECES[k].shape === 'object' && !(PIECES[k] as PieceInfo).onWater
export const isMultiCell = (k: BlockKind): boolean => PIECES[k].shape === 'roof' || PIECES[k].w * PIECES[k].h > 1
/** Something a panel can line up with, a stair can climb onto, a flank of a gap. */
export const isSolid = (k: BlockKind): boolean => {
  const s = PIECES[k].shape
  return s === 'box' || s === 'panel' || s === 'stairs'
}
