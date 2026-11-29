// Byggeklodser's world (Krea PRD-03 §3, PRD-04) — PURE: no three.js, no React, no DOM. All truth lives
// here and the GPU is only a picture of it (§4.1): a context loss rebuilds from this state, undo and resume
// replay its action list.
//
// THE ONE RESOLVER (§4.3): `resolvePlacement` is the only path that changes the world from a tap or a drop
// with a piece in hand — placing, TURNING (the same piece tapped again, PRD-04 §2.2) and REPAINTING (a
// colour cube on a roof or flower, §2.9) are all branches of `plan()`. `blocks.test.ts` fails the build if
// the game grows a second path. A bounce returns the world UNCHANGED (the same object).
//
// Every action is a CHANGE SET — each touched cell with what was there before and after — because a door
// takes six cells and a roof many. Undo puts back exactly the "before" of every cell.
//
// Coordinates: x and z across the plate (0 … size-1), y up (0 = standing on the plate). Ground tiles (vand,
// sti) live at y = −1, under whatever stands on them (PRD-04 §4.5).

import { PALETTE_13, type CrayonColor } from '../../../config/kreaPalette.ts'
import { BLOCK_KINDS, isMultiCell, isSolid, pieceInfo, PIECES, type BlockKind } from './blockKinds.ts'

export { BLOCK_KINDS, type BlockKind } from './blockKinds.ts'

export type Cell = { x: number; y: number; z: number }

/**
 * MATERIAL boxes (owner 2026-11-07): a full cube like the clay one, with a FIXED look — træ, mursten, sten,
 * metal, glas. They build exactly like a cube.
 */
export const MATERIAL_KINDS = ['wood', 'brick', 'stone', 'metal', 'glass', 'grassBlock', 'soilBlock', 'hedge'] as const satisfies readonly BlockKind[]
export type MaterialKind = (typeof MATERIAL_KINDS)[number]
export const isMaterial = (k: BlockKind): k is MaterialKind => (MATERIAL_KINDS as readonly string[]).includes(k)
/** The two panels with a fixed face render (their chips were drawn before the scene rendered chips). */
export const SPECIAL_KINDS = ['window', 'door'] as const satisfies readonly BlockKind[]

/** Which horizontal way a piece faces: a window/door/animal looks out this way. A cube ignores it. */
export const FACINGS = ['px', 'nx', 'pz', 'nz'] as const
export type Facing = (typeof FACINGS)[number]
export const facingVector = (f: Facing): { x: number; z: number } =>
  f === 'px' ? { x: 1, z: 0 } : f === 'nx' ? { x: -1, z: 0 } : f === 'pz' ? { x: 0, z: 1 } : { x: 0, z: -1 }
export const facingOf = (v: { x: number; z: number }): Facing =>
  Math.abs(v.x) >= Math.abs(v.z) ? (v.x >= 0 ? 'px' : 'nx') : v.z >= 0 ? 'pz' : 'nz'
/** A quarter turn, clockwise seen from above. */
const turnRight = (f: Facing): Facing => (f === 'pz' ? 'px' : f === 'px' ? 'nz' : f === 'nz' ? 'nx' : 'pz')

/**
 * A piece. Multi-cell pieces (door 2×3, window 2×2, trees, the horse, people, the roof) are drawn once from
 * their ANCHOR — the bottom cell on the left as seen from the front, or the roof's min corner — and every
 * other cell carries `anchor`. `hung`: a panel hanging on a wall's face at the BACK of its cell (else it
 * stands centred in its cell, in the wall line). `span`: a roof's size in cells along x and z.
 */
export type Block = { kind: BlockKind; color: CrayonColor; facing: Facing; anchor?: Cell; hung?: true; span?: [number, number] }
/** What is in the child's hand: a tray pick (sticky) or a dragged item (one-off). The colour is the one
 * currently picked; a fixed-look piece carries it but ignores it. */
export type Held = { kind: BlockKind; color: CrayonColor }

/** What a tap or a drop landed on, as the scene's raycast reports it (§4.5). */
export type Target =
  /** `fx`/`fz`: where in the cell the tap landed (0..1), when known - a car tapped on a road's middle takes the lane on that side. */
  | { on: 'island'; x: number; z: number; fx?: number; fz?: number }
  | { on: 'block'; cell: Cell; normal: Cell }

/** One cell's change. `before`/`after` undefined = empty. */
export type Change = { cell: Cell; before?: Block; after?: Block }
export type Action = { t: 'place' | 'remove'; changes: Change[] }
/** A change with its empty sides left OUT (not `undefined`), so a replayed session is deep-equal to the live one. */
const change = (cell: Cell, before?: Block, after?: Block): Change => ({ cell, ...(before ? { before } : {}), ...(after ? { after } : {}) })

export interface BlockWorld {
  readonly size: number
  readonly heightCap: number
  /** `"x,y,z"` → block. Never mutated: every change returns a new world. */
  readonly cells: Readonly<Record<string, Block>>
  /** Everything the child did, in order — undo pops it, resume replays it. */
  readonly actions: readonly Action[]
}

export type BounceReason = 'outside' | 'too-high' | 'occupied' | 'no-attach' | 'no-room' | 'full'

/**
 * The most pieces one world holds. On a plate it rarely binds; on the open world it is THE limit — every
 * piece is an instance the old iPad draws each frame, and each shape's instance buffer is sized to this.
 */
export const MAX_BLOCKS = 3000
/** What a successful plan did: a new piece, a quarter turn of a placed one, or a repaint. */
export type PlaceKind = 'place' | 'turn' | 'paint'
export type PlaceResult = { placed: BlockWorld; cell: Cell; did: PlaceKind } | { bounce: BounceReason; world: BlockWorld }

export const cellKey = (c: Cell): string => `${c.x},${c.y},${c.z}`
export const parseKey = (k: string): Cell => {
  const [x, y, z] = k.split(',').map(Number)
  return { x, y, z }
}
/** The door's size in cells (owner 6BC2N): wide along the front, tall up. */
export const DOOR_W = PIECES.door.w
export const DOOR_H = PIECES.door.h
/** A roof covers at most this many cells either way (PRD-04 §4.4). */
export const ROOF_MAX = 12
/**
 * The way a piece grows sideways: to the RIGHT as seen by someone standing in front of it (looking back
 * along −facing). Matches the scene's local +x after its facing rotation (`facingAngle`).
 */
export const doorWidthDir = (f: Facing): { x: number; z: number } => {
  const v = facingVector(f)
  return { x: v.z, z: -v.x }
}

/** Is a roof's ridge along x? (`px`/`nx`) — else along z. */
export const ridgeAlongX = (f: Facing): boolean => f === 'px' || f === 'nx'

/**
 * Every cell a roof anchored at `a` (its min corner) fills: a 45° gable, so the column `k` cells in from
 * the eave holds every cell whose centre is under the slope.
 */
export const roofCells = (a: Cell, span: [number, number], f: Facing): Cell[] => {
  const [sx, sz] = span
  const s = ridgeAlongX(f) ? sz : sx
  const out: Cell[] = []
  for (let j = 0; ; j++) {
    let any = false
    for (let i = 0; i < sx; i++)
      for (let k = 0; k < sz; k++) {
        const c = ridgeAlongX(f) ? k : i
        if (j < Math.min(c + 0.5, s - c - 0.5)) {
          out.push({ x: a.x + i, y: a.y + j, z: a.z + k })
          any = true
        }
      }
    if (!any) break
  }
  return out
}

/** Every cell the piece `b` anchored at `a` fills — the anchor first. */
export const blockCells = (a: Cell, b: Pick<Block, 'kind' | 'facing' | 'span'>): Cell[] => {
  if (b.kind === 'roof') return roofCells(a, b.span ?? [1, 1], b.facing)
  const { w, h } = pieceInfo(b.kind)
  const d = doorWidthDir(b.facing)
  const out: Cell[] = []
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out.push({ x: a.x + d.x * i, y: a.y + j, z: a.z + d.z * i })
  return out
}
/** Every cell a door anchored at `a`, facing `f`, fills — the anchor first. */
export const doorCells = (a: Cell, f: Facing): Cell[] => blockCells(a, { kind: 'door', facing: f })

export const emptyWorld = (size: number, heightCap: number): BlockWorld => ({ size, heightCap, cells: {}, actions: [] })

export const blockAt = (w: BlockWorld, c: Cell): Block | undefined => w.cells[cellKey(c)]
/** Pieces as a child counts them: a door is ONE, though it fills six cells. */
export const blockCount = (w: BlockWorld): number => Object.values(w.cells).filter((b) => !b.anchor).length
/** The cells of the whole piece at `c` (a door: all six; a cube: just `c`), anchor first, or [] when empty. */
export const wholeBlockCells = (w: BlockWorld, c: Cell): Cell[] => {
  const b = blockAt(w, c)
  if (!b) return []
  if (!isMultiCell(b.kind)) return [c]
  const a = b.anchor ?? c
  const ab = blockAt(w, a)
  if (!ab) return [c]
  return blockCells(a, ab).filter((x) => blockAt(w, x)?.kind === ab.kind)
}

const isTile = (k: BlockKind): boolean => pieceInfo(k).shape === 'tile'
const inArea = (w: BlockWorld, c: { x: number; z: number }): boolean => c.x >= 0 && c.z >= 0 && c.x < w.size && c.z < w.size
const inBounds = (w: BlockWorld, c: Cell): boolean => inArea(w, c) && c.y >= 0 && c.y < w.heightCap
const solidAt = (w: BlockWorld, c: Cell): boolean => {
  const b = blockAt(w, c)
  return !!b && isSolid(b.kind)
}
/** A WALL a panel can hang on: a box or stairs — never another panel (a window hung on a door, showcase 2026-11-28). */
const wallAt = (w: BlockWorld, c: Cell, boxOnly = false): boolean => {
  const b = blockAt(w, c)
  return !!b && (pieceInfo(b.kind).shape === 'box' || (!boxOnly && pieceInfo(b.kind).shape === 'stairs'))
}
const panelAt = (w: BlockWorld, c: Cell): boolean => {
  const b = blockAt(w, c)
  return !!b && pieceInfo(b.kind).shape === 'panel'
}
const add = (c: Cell, d: { x: number; z: number }, n = 1, dy = 0): Cell => ({ x: c.x + d.x * n, y: c.y + dy, z: c.z + d.z * n })

/** Round a hit normal to its dominant axis (§4.5: rounded edges skew normals; never trust one raw). */
export const axisNormal = (n: Cell): Cell => {
  const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z)
  if (ay >= ax && ay >= az) return { x: 0, y: Math.sign(n.y) || 1, z: 0 }
  if (ax >= az) return { x: Math.sign(n.x), y: 0, z: 0 }
  return { x: 0, y: 0, z: Math.sign(n.z) }
}

/** The cell a target would fill — the plate cell, or the block's neighbour across the hit face. */
export const targetCell = (t: Target): Cell => {
  if (t.on === 'island') return { x: t.x, y: 0, z: t.z }
  const n = axisNormal(t.normal)
  return { x: t.cell.x + n.x, y: t.cell.y + n.y, z: t.cell.z + n.z }
}

/** The tapped face's outward direction when it is a SIDE face of a block, else null. */
const sideNormal = (t: Target): { x: number; z: number } | null => {
  if (t.on !== 'block') return null
  const n = axisNormal(t.normal)
  return n.y === 0 ? { x: n.x, z: n.z } : null
}

/**
 * The plain facing rule (§4.6): on a SIDE face outward along its normal; on a top face or the plate,
 * towards the camera's nearest horizontal axis — towards the child. Panels and stairs refine it below.
 */
export const facingFor = (t: Target, towardsCamera: { x: number; z: number }): Facing => facingOf(sideNormal(t) ?? towardsCamera)

const free = (w: BlockWorld, cells: Cell[]): boolean => cells.every((c) => inBounds(w, c) && !blockAt(w, c))
const dot = (a: { x: number; z: number }, b: { x: number; z: number }) => a.x * b.x + a.z * b.z

type Fit = { anchor: Cell; facing: Facing; hung: boolean }

/**
 * PANEL WALL-FIT (PRD-04 §4.2, HFXG8): a window, door or fence lines up with the wall beside it. On a side
 * face it hangs on that wall, shifted so it fits. On the plate or a top face every facing × width offset is
 * scored: a GAP between two solid cells (+8), continuing a row from one solid end (+1.5), BACKED by a wall
 * behind its whole bottom row (+3, then it hangs on it — never a fence), standing on a wall that runs its
 * way (+1 per supported bottom cell), facing the child (+0.5), the tapped cell its anchor (+0.25).
 */
const fitPanel = (w: BlockWorld, base: Cell, kind: BlockKind, side: { x: number; z: number } | null, cam: { x: number; z: number }): Fit | null => {
  const { w: pw } = pieceInfo(kind)
  const cellsOf = (a: Cell, f: Facing) => blockCells(a, { kind, facing: f })
  const bottom = (a: Cell, f: Facing) => Array.from({ length: pw }, (_, i) => add(a, doorWidthDir(f), i))
  const backed = (a: Cell, f: Facing) => bottom(a, f).every((c) => wallAt(w, add(c, facingVector(f), -1)))
  if (side) {
    // Hung on the wall: slide it along AND down so as much of it as possible lies on the wall — a 2-high
    // window tapped on a wall's top block would otherwise stick out over it (and lift a roof, showcase 2026-11-28).
    const f = facingOf(side)
    const { h: ph } = pieceInfo(kind)
    let best: { fit: Fit; n: number } | null = null
    for (let v = 0; v < ph; v++)
      for (let o = 0; o < pw; o++) {
        const a = add(base, doorWidthDir(f), -o, -v)
        const cells = cellsOf(a, f)
        if (!free(w, cells)) continue
        // Cells on the wall count; a cell over another panel (a door, a window) counts against.
        const n = cells.filter((c) => wallAt(w, add(c, facingVector(f), -1))).length - cells.filter((c) => panelAt(w, add(c, facingVector(f), -1))).length
        if (!best || n > best.n) best = { fit: { anchor: a, facing: f, hung: kind !== 'fence' }, n }
      }
    return best?.fit ?? null
  }
  let best: { fit: Fit; score: number } | null = null
  for (const f of FACINGS) {
    const d = doorWidthDir(f)
    for (let o = 0; o < pw; o++) {
      const a = add(base, d, -o)
      if (!free(w, cellsOf(a, f))) continue
      const ends = [solidAt(w, add(a, d, -1)), solidAt(w, add(a, d, pw))].filter(Boolean).length
      const back = kind !== 'fence' && backed(a, f)
      const support = a.y > 0 ? bottom(a, f).filter((c) => solidAt(w, { ...c, y: c.y - 1 })).length : 0
      const score = (ends === 2 ? 8 : ends === 1 ? 1.5 : 0) + (back ? 3 : 0) + support + (dot(facingVector(f), cam) > 0 ? 0.5 : 0) + (o === 0 ? 0.25 : 0)
      if (!best || score > best.score) best = { fit: { anchor: a, facing: f, hung: back }, score }
    }
  }
  return best?.fit ?? null
}

/** The wall cell a hung panel's cell `c` hangs against (behind it), or null when there is none. */
const hungWall = (w: BlockWorld, c: Cell, b: Block): Cell | null => {
  const behind = add(c, facingVector(b.facing), -1)
  return wallAt(w, behind) ? behind : null
}

/** Can a plant (soil-only: a vegetable) grow in `c`? The cell under it decides. */
const plantable = (w: BlockWorld, c: Cell, soilOnly: boolean): boolean => {
  if (c.y === 0) {
    const ground = blockAt(w, { x: c.x, y: -1, z: c.z })?.kind
    return soilOnly ? ground === 'soil' : ground === undefined || ground === 'grass' || ground === 'soil'
  }
  const under = blockAt(w, { ...c, y: c.y - 1 })?.kind
  return soilOnly ? under === 'soilBlock' : under === 'grassBlock' || under === 'soilBlock'
}

/**
 * A PAINT STROKE as ONE undo step (PRD-05 §2.2): the last `n` actions merged — per cell the first "before"
 * and the last "after", a cell that ends as it began dropped. Fewer than two actions: unchanged.
 */
export const mergeActions = (w: BlockWorld, n: number): BlockWorld => {
  if (n < 2 || w.actions.length < n) return w
  const tail = w.actions.slice(-n)
  const merged = new Map<string, Change>()
  for (const a of tail)
    for (const ch of a.changes) {
      const k = cellKey(ch.cell)
      const prev = merged.get(k)
      merged.set(k, change(ch.cell, prev ? prev.before : ch.before, ch.after))
    }
  const changes = [...merged.values()].filter((c) => JSON.stringify(c.before) !== JSON.stringify(c.after))
  const kept = w.actions.slice(0, -n)
  return { ...w, actions: changes.length ? [...kept, { t: tail.every((a) => a.t === 'remove') ? 'remove' : 'place', changes }] : kept }
}

/** Stairs on the plate or a top: climb onto a solid block right behind them, else face the child. */
const stairsFacing = (w: BlockWorld, base: Cell, cam: { x: number; z: number }): Facing => {
  let best: { f: Facing; s: number } | null = null
  for (const f of FACINGS) {
    const behind = add(base, facingVector(f), -1)
    const s = (solidAt(w, behind) && !blockAt(w, { ...behind, y: behind.y + 1 }) ? 2 : 0) + (dot(facingVector(f), cam) > 0 ? 0.5 : 0)
    if (!best || s > best.s) best = { f, s }
  }
  return best!.f
}

/** A placed piece's cells as changes: the anchor carries the block, the parts point at it. */
const pieceChanges = (w: BlockWorld, a: Cell, block: Block): Change[] =>
  blockCells(a, block).map((c, i) => change(c, blockAt(w, c), i === 0 ? block : { ...block, anchor: a }))

/** Merge "lift the old cells" + "put the new ones", `before` from `w`; drop cells that end as they began. */
const mergeChanges = (w: BlockWorld, oldCells: Cell[], next: Change[]): Change[] => {
  const merged = new Map<string, Change>()
  for (const c of oldCells) merged.set(cellKey(c), change(c, blockAt(w, c)))
  for (const ch of next) merged.set(cellKey(ch.cell), change(ch.cell, blockAt(w, ch.cell), ch.after))
  return [...merged.values()].filter((c) => JSON.stringify(c.before) !== JSON.stringify(c.after))
}

const without = (w: BlockWorld, cells: Cell[]): BlockWorld => ({ ...w, cells: apply(w, cells.map((c) => change(c, blockAt(w, c))), 'after') })

/** A building's cells to flood at most — a sprawling build can't stall a tap. */
const ROOF_FLOOD_MAX = 1500

/**
 * THE ROOF (PRD-04 §4.4): from any face of a building, flood the BUILDING — every solid block touching
 * the tapped one, in 3D — and cover its footprint's bounding rectangle with ONE gable roof just above its
 * highest block, ridge along the longer side. A ring of walls has air inside — one roof over the whole ring;
 * a 3-high door in 2-high walls lifts the roof to the door's top instead of refusing (probe, 2026-11-28).
 */
const planRoof = (w: BlockWorld, tapped: Cell, color: CrayonColor): Change[] | BounceReason => {
  // A hung window or door is decoration ON a wall face: start from its wall, and never let it widen the
  // footprint (it stood a cell in front, so the roof overhung the wall's face).
  const t0 = blockAt(w, tapped)
  if (t0?.hung) tapped = hungWall(w, tapped, t0) ?? tapped
  if (!solidAt(w, tapped)) return 'no-attach'
  const seen = new Set<string>([cellKey(tapped)])
  const queue = [tapped]
  let x0 = tapped.x, x1 = tapped.x, z0 = tapped.z, z1 = tapped.z, top = tapped.y
  while (queue.length) {
    const c = queue.pop()!
    x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x); z0 = Math.min(z0, c.z); z1 = Math.max(z1, c.z); top = Math.max(top, c.y)
    if (x1 - x0 >= ROOF_MAX || z1 - z0 >= ROOF_MAX || seen.size > ROOF_FLOOD_MAX) return 'no-room'
    for (const d of [{ x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }, { x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 }]) {
      const n = { x: c.x + d.x, y: c.y + d.y, z: c.z + d.z }
      if (seen.has(cellKey(n)) || !solidAt(w, n) || blockAt(w, n)?.hung) continue
      seen.add(cellKey(n))
      queue.push(n)
    }
  }
  // The roof rests on the WALLS (the highest box), not on a door or window poking above them: those run up
  // under the eaves and their cells are simply not the roof's (review 2026-11-28: a 2-high barn with a
  // 3-high door got a roof floating a cell above its walls).
  let wallTop = -1
  for (const k of seen) {
    const c = parseKey(k)
    if (wallAt(w, c, true)) wallTop = Math.max(wallTop, c.y)
  }
  if (wallTop >= 0) top = wallTop
  const span: [number, number] = [x1 - x0 + 1, z1 - z0 + 1]
  const facing: Facing = span[0] >= span[1] ? 'px' : 'pz'
  const anchor = { x: x0, y: top + 1, z: z0 }
  return roofChanges(w, anchor, { kind: 'roof', color, facing, span })
}

/**
 * A roof's cells as changes: a panel under the eaves (a door or window taller than the walls) keeps its
 * cell; anything else in the way — or a panel in the anchor corner — stops it.
 */
const roofChanges = (w: BlockWorld, anchor: Cell, block: Block): Change[] | BounceReason => {
  const cells = blockCells(anchor, block)
  if (cells.some((c) => c.y >= w.heightCap)) return 'too-high'
  const mine = cells.filter((c) => !panelAt(w, c))
  if (blockAt(w, anchor) || mine.some((c) => blockAt(w, c))) return 'no-room'
  return mine.map((c, i) => change(c, undefined, i === 0 ? block : { ...block, anchor }))
}

/** Turn the placed piece at `at` a quarter (PRD-04 §2.2): panels and the roof swap plane, the rest step round. */
const planTurn = (w: BlockWorld, at: Cell, cam: { x: number; z: number }): Change[] | BounceReason => {
  const cells = wholeBlockCells(w, at)
  const a = cells[0]
  const b = blockAt(w, a)!
  const lifted = without(w, cells)
  const shape = pieceInfo(b.kind).shape
  let next: { anchor: Cell; block: Block } | null = null
  if (shape === 'roof') {
    const block: Block = { kind: b.kind, color: b.color, facing: ridgeAlongX(b.facing) ? 'pz' : 'px', span: b.span }
    const ch = roofChanges(lifted, a, block)
    if (typeof ch === 'string') return 'no-room'
    return mergeChanges(w, cells, ch)
  } else if (shape === 'panel') {
    // The other plane, facing the child; shifted along it so it fits (a door turned in a corner).
    const r = turnRight(b.facing), l = turnRight(turnRight(r))
    const f = dot(facingVector(r), cam) >= dot(facingVector(l), cam) ? r : l
    for (let o = 0; o < pieceInfo(b.kind).w && !next; o++) {
      const an = add(a, doorWidthDir(f), -o)
      const block: Block = { kind: b.kind, color: b.color, facing: f }
      if (free(lifted, blockCells(an, block))) next = { anchor: an, block }
    }
  } else {
    const block: Block = { kind: b.kind, color: b.color, facing: turnRight(b.facing) }
    if (free(lifted, blockCells(a, block))) next = { anchor: a, block }
  }
  if (!next) return 'no-room'
  return mergeChanges(w, cells, pieceChanges(lifted, next.anchor, next.block))
}

/** A colour cube on a tinted piece (roof, flower) repaints it, whole (PRD-04 §2.9). */
const planPaint = (w: BlockWorld, at: Cell, color: CrayonColor): Change[] | BounceReason => {
  const cells = wholeBlockCells(w, at)
  if (blockAt(w, cells[0])?.color === color) return 'occupied'
  return cells.map((c) => {
    const b = blockAt(w, c)!
    return change(c, b, { ...b, color })
  })
}

type Plan = { changes: Change[]; did: PlaceKind }

/** The road's width in cells (owner 2026-11-29: "asfalt/road 3 blocks wide implicit, with one click"). */
export const ROAD_WIDTH = 3
const isRoad = (w: BlockWorld, x: number, z: number) => blockAt(w, { x, y: -1, z })?.kind === 'asphalt'
/** A road cell's run: its facing's axis (pz/nz → along z). */
const roadAlongX = (f: Facing) => f === 'px' || f === 'nx'
/** The cells ACROSS a road at (x, z): `ROAD_WIDTH` of them centred there, perpendicular to the run. */
const crossCells = (x: number, z: number, alongX: boolean): Cell[] =>
  [-1, 0, 1].map((o) => (alongX ? { x, y: -1, z: z + o } : { x: x + o, y: -1, z }))
/**
 * The road's cross-section through (x, z): road cells across it running the SAME way. Roads laid side by
 * side (a multiple of ROAD_WIDTH) are told apart in threes from the low side, so a new road beside an old
 * one never borrows the old one's cells; otherwise a window of ROAD_WIDTH around (x, z).
 */
const crossOf = (w: BlockWorld, x: number, z: number, alongX: boolean): Cell[] => {
  const axisAt = (o: number) => {
    const b = blockAt(w, alongX ? { x, y: -1, z: z + o } : { x: x + o, y: -1, z })
    return b?.kind === 'asphalt' ? roadAlongX(b.facing) : null
  }
  let lo = 0, hi = 0
  while (lo < 12 && axisAt(-(lo + 1)) === alongX) lo++
  while (hi < 12 && axisAt(hi + 1) === alongX) hi++
  const total = lo + hi + 1
  const cell = (o: number): Cell => (alongX ? { x, y: -1, z: z + o } : { x: x + o, y: -1, z })
  if (total < ROAD_WIDTH) return Array.from({ length: total }, (_, i) => cell(i - lo))
  const start = total % ROAD_WIDTH === 0 ? -(lo % ROAD_WIDTH) : Math.max(-lo, Math.min(-1, hi - (ROAD_WIDTH - 1)))
  return Array.from({ length: ROAD_WIDTH }, (_, i) => cell(start + i))
}

/**
 * Where a vehicle tapped at `c` goes: `c` itself off a road or in a lane; on a 3-wide road's MIDDLE cell, the
 * free lane on the side the tap landed (`fx`/`fz`, 0..1 in the cell), else the other lane; null if both lanes
 * there are taken.
 */
const laneFor = (w: BlockWorld, c: Cell, fx?: number, fz?: number): Cell | null => {
  const b = blockAt(w, { x: c.x, y: -1, z: c.z })
  if (c.y !== 0 || b?.kind !== 'asphalt') return c
  const alongX = roadAlongX(b.facing)
  const cross = crossOf(w, c.x, c.z, alongX)
  if (cross.length !== ROAD_WIDTH || cross.findIndex((q) => q.x === c.x && q.z === c.z) !== 1) return c
  const f = (alongX ? fz : fx) ?? 0.5
  const order = f < 0.5 ? [cross[0], cross[2]] : [cross[2], cross[0]]
  const free = order.map((q) => ({ x: q.x, y: 0, z: q.z })).find((q) => !blockAt(w, q))
  return free ?? null
}

/**
 * A vehicle set on a road drives ALONG it, keeping right as in Denmark (owner 2026-11-29: cars stood across
 * the lanes): the lane on the right of the way it drives. The middle cell faces the +axis way. Null off a road.
 */
const roadFacing = (w: BlockWorld, c: Cell): Facing | null => {
  const b = blockAt(w, { x: c.x, y: -1, z: c.z })
  if (b?.kind !== 'asphalt') return null
  const alongX = roadAlongX(b.facing)
  const cross = crossOf(w, c.x, c.z, alongX)
  const i = cross.findIndex((q) => q.x === c.x && q.z === c.z)
  // Heading +x, the right hand is +z; heading +z, it is -x.
  if (alongX) return i === 0 && cross.length > 1 ? 'nx' : 'px'
  return i === cross.length - 1 && cross.length > 1 ? 'nz' : 'pz'
}

/**
 * ASPHALT LAYS A ROAD, three cells wide, in one tap (owner 2026-11-29). Where it runs:
 *   - next to the END of a road it CONTINUES it, lined up with that road's lanes (a finger a cell off still
 *     builds a straight road); beside a road's SIDE it starts a branch running away from it;
 *   - alone, it runs away from the viewer (`towardsCamera`'s axis) — and a paint stroke passes its own
 *     direction there, so a drag lays the road along the finger.
 * Tapped on a LONE road piece (just its three cells) it turns a quarter round its middle; on a longer road
 * it is a no-op. Other surfaces under it swap (one undo step for the whole piece).
 */
const planRoad = (w: BlockWorld, t: { x: number; z: number }, held: Held, cam: { x: number; z: number }): Plan | BounceReason => {
  const at = { x: t.x, y: -1, z: t.z }
  if (!inArea(w, at)) return 'outside'
  const was = blockAt(w, at)
  const lay = (cells: Cell[], alongX: boolean, remove: Cell[] = [], did: PlaceKind = 'place'): Plan | BounceReason => {
    const facing: Facing = alongX ? 'px' : 'pz'
    const changes: Change[] = remove.map((c) => change(c, blockAt(w, c), undefined))
    let added = 0
    for (const c of cells) {
      if (!inArea(w, c)) continue
      const b = blockAt(w, c)
      if (b?.kind === 'asphalt' && !remove.some((r) => r.x === c.x && r.z === c.z)) continue
      const i = changes.findIndex((ch) => ch.cell.x === c.x && ch.cell.z === c.z)
      const next: Block = { kind: 'asphalt', color: held.color, facing }
      if (i >= 0) changes[i] = change(c, changes[i].before, next)
      else {
        changes.push(change(c, b, next))
        if (!b) added++
      }
    }
    const real = changes.filter((ch) => JSON.stringify(ch.before) !== JSON.stringify(ch.after))
    if (!real.length) return 'occupied'
    if (blockCount(w) + added > MAX_BLOCKS) return 'full'
    return { changes: real, did }
  }
  if (was?.kind === 'asphalt') {
    // A lone piece (exactly its three cells in a line) turns round its middle; anything longer stays.
    const alongX = roadAlongX(was.facing)
    const seen = new Set<string>([`${at.x},${at.z}`])
    const queue = [at]
    while (queue.length && seen.size <= ROAD_WIDTH) {
      const c = queue.pop()!
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = `${c.x + dx},${c.z + dz}`
        if (!seen.has(k) && isRoad(w, c.x + dx, c.z + dz)) {
          seen.add(k)
          queue.push({ x: c.x + dx, y: -1, z: c.z + dz })
        }
      }
    }
    const piece = crossOf(w, at.x, at.z, alongX)
    if (seen.size !== ROAD_WIDTH || piece.length !== ROAD_WIDTH) return 'occupied'
    const mid = alongX ? { x: at.x, z: piece.reduce((s, c) => s + c.z, 0) / ROAD_WIDTH } : { x: piece.reduce((s, c) => s + c.x, 0) / ROAD_WIDTH, z: at.z }
    return lay(crossCells(mid.x, mid.z, !alongX), !alongX, piece, 'turn')
  }
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const
  // A road's END first - straight behind, or one cell off to either side (owner 2026-11-29: a drifting
  // finger jogged the road a cell sideways): carry its cross-section one cell on, in line with its lanes.
  for (const [dx, dz] of DIRS)
    for (const off of [0, -1, 1]) {
      const nx = at.x - dx + (dx === 0 ? off : 0), nz = at.z - dz + (dz === 0 ? off : 0)
      const n = blockAt(w, { x: nx, y: -1, z: nz })
      if (n?.kind !== 'asphalt' || roadAlongX(n.facing) !== (dx !== 0)) continue
      // Only where that road really ENDS (beside its side is a branch, below).
      if (isRoad(w, nx + dx, nz + dz)) continue
      const alongX = dx !== 0
      const cross = crossOf(w, nx, nz, alongX)
      if (cross.length < ROAD_WIDTH) {
        if (off === 0) return lay(crossCells(at.x, at.z, alongX), alongX)
        continue
      }
      const next = cross.map((c) => ({ x: c.x + dx, y: -1, z: c.z + dz }))
      if (next.some((c) => Math.abs(c.x - at.x) + Math.abs(c.z - at.z) <= 1)) return lay(next, alongX)
    }
  // Beside a road's SIDE: a branch running away from it. Near the road's END it shifts to sit flush with
  // it - a CORNER, not a stub sticking out past it (owner 2026-11-29: "test all variations").
  for (const [dx, dz] of DIRS) {
    const nx = at.x - dx, nz = at.z - dz
    if (!isRoad(w, nx, nz)) continue
    const alongX = dx !== 0
    // The touched road's extent along the branch's cross direction, in the row it touches.
    const step = alongX ? { x: 0, z: 1 } : { x: 1, z: 0 }
    let lo = 0, hi = 0
    while (lo < 8 && isRoad(w, nx - step.x * (lo + 1), nz - step.z * (lo + 1))) lo++
    while (hi < 8 && isRoad(w, nx + step.x * (hi + 1), nz + step.z * (hi + 1))) hi++
    let shift = 0
    if (lo + hi + 1 >= ROAD_WIDTH) shift = hi < 1 ? hi - 1 : lo < 1 ? 1 - lo : 0
    return lay(crossCells(at.x + step.x * shift, at.z + step.z * shift, alongX), alongX)
  }
  const alongX = Math.abs(cam.x) >= Math.abs(cam.z)
  return lay(crossCells(at.x, at.z, alongX), alongX)
}

/** The cells a held piece would change, and what goes in them — or why it can't. Pure planning. */
const plan = (w: BlockWorld, t: Target, held: Held, cam: { x: number; z: number }, moving = false): Plan | BounceReason => {
  const info = pieceInfo(held.kind)
  const wrap = (p: Change[] | BounceReason, did: PlaceKind = 'place'): Plan | BounceReason => (typeof p === 'string' ? p : { changes: p, did })
  if (t.on === 'block') {
    const on = blockAt(w, t.cell)
    if (!on) return 'no-attach'
    const onInfo = pieceInfo(on.kind)
    if (!moving) {
      if (held.kind === 'cube' && onInfo.tinted && on.kind !== 'cube') return wrap(planPaint(w, t.cell, held.color), 'paint')
      if (held.kind === on.kind && onInfo.turns) return wrap(planTurn(w, t.cell, cam), 'turn')
    }
    if (held.kind === 'roof') {
      if (!onInfo.attach) return 'no-attach'
      if (blockCount(w) >= MAX_BLOCKS) return 'full'
      return wrap(planRoof(w, t.cell, held.color))
    }
    if (!onInfo.attach) return 'no-attach'
    // A HUNG window/door sits a cell in front of its wall: a piece tapped onto its top or side belongs IN
    // THE WALL LINE behind it (owner 2026-11-28: bricks stacked on a hung window stood a cell proud of the
    // wall — "the gap between the top layers"). Its front face still takes a piece in front of it.
    // (Even above the wall's top: a window taller than its wall still means "build on in the wall line".)
    const behind = on.hung ? add(t.cell, facingVector(on.facing), -1) : null
    if (behind) {
      const n = axisNormal(t.normal), f = facingVector(on.facing)
      if (!(n.y === 0 && n.x === f.x && n.z === f.z)) t = { on: 'block', cell: behind, normal: t.normal }
    }
  }
  if (held.kind === 'roof') return 'no-attach' // a roof needs a building under it
  if (info.shape === 'tile') {
    // Tiles go on the ground only, under whatever stands there (§4.5).
    if (t.on !== 'island') return 'no-attach'
    if (held.kind === 'asphalt') return planRoad(w, t, held, cam)
    const c = { x: t.x, y: -1, z: t.z }
    if (!inArea(w, c)) return 'outside'
    const was = blockAt(w, c)
    if (was) {
      // The same surface again: a bridge turns (its rails), anything else is a no-op. ANOTHER surface swaps
      // it, one undo step (PRD-05 §2.5) — the ground is paint, not a block.
      if (was.kind === held.kind) return info.turns ? wrap([change(c, was, { ...was, facing: turnRight(was.facing) })], 'turn') : 'occupied'
      return wrap([change(c, was, { kind: held.kind, color: held.color, facing: facingFor(t, cam) })])
    }
    if (blockCount(w) >= MAX_BLOCKS) return 'full'
    return wrap([change(c, undefined, { kind: held.kind, color: held.color, facing: facingFor(t, cam) })])
  }
  // NEVER a replace (owner QHYV8): the piece goes in the empty cell across the tapped face, or nowhere.
  let base = targetCell(t)
  // A VEHICLE tapped on a road's MIDDLE (its centre line) snaps to a lane (owner 2026-11-29: "cars snap to
  // a lane, right lane facing forward") - the lane on the side of the tap, else the other one.
  if (t.on === 'island' && info.tab === 'trafik' && !info.onWater) {
    const lane = laneFor(w, base, t.fx, t.fz)
    if (lane === null) return 'occupied'
    base = lane
  }
  if (!inBounds(w, base)) return base.y >= w.heightCap ? 'too-high' : 'outside'
  if (blockAt(w, base)) return 'occupied'
  if (blockCount(w) >= MAX_BLOCKS) return 'full'
  const side = sideNormal(t)
  // Trees, animals, people and the fence stand on something: a wall's side won't hold them (§4.6) — and
  // only the ground, a tile or a BOX's top will: on a door's thin edge or a stair's front step they'd float.
  if (info.support && (side || (base.y > 0 && !wallAt(w, { ...base, y: base.y - 1 }, true)))) return 'no-attach'
  // The boat and the fish live in the pond: on a water tile only.
  if (info.onWater && !(base.y === 0 && blockAt(w, { x: base.x, y: -1, z: base.z })?.kind === 'water')) return 'no-attach'
  // PLANTS grow in the ground (PRD-05 §2.3, like Minecraft): grass or soil, as a tile or a block, or the
  // plain ground; vegetables only in soil. A soft no on asphalt, paving, sand, snow, path, water, a bridge,
  // stepping stones and on other boxes.
  if (info.plant && !plantable(w, base, !!info.soilOnly)) return 'no-attach'
  let anchor = base
  let facing = facingFor(t, cam)
  let hung = false
  if (info.shape === 'panel') {
    const fit = fitPanel(w, base, held.kind, side, cam)
    if (!fit) return 'no-room'
    ;({ anchor, facing, hung } = fit)
  } else if (info.shape === 'stairs' && !side) {
    facing = stairsFacing(w, base, cam)
  } else if (info.tab === 'trafik' && !info.onWater && base.y === 0) {
    facing = roadFacing(w, base) ?? facing
  }
  const block: Block = { kind: held.kind, color: held.color, facing, ...(hung ? { hung: true as const } : {}) }
  const cells = blockCells(anchor, block)
  for (const c of cells) if (!inBounds(w, c) || blockAt(w, c)) return c.y >= w.heightCap ? 'too-high' : 'no-room'
  return wrap(pieceChanges(w, anchor, block))
}

/** Why a target can't take this piece, or null when it can. */
export const whyNot = (w: BlockWorld, t: Target, held: Held = { kind: 'cube', color: 'roed' }, towardsCamera = { x: 0, z: 1 }): BounceReason | null => {
  const p = plan(w, t, held, towardsCamera)
  return typeof p === 'string' ? p : null
}

/** The cells a placement would change (probe and test aid), or null when it would bounce. */
export const previewCells = (w: BlockWorld, t: Target, held: Held, towardsCamera: { x: number; z: number }): Cell[] | null => {
  const p = plan(w, t, held, towardsCamera)
  return typeof p === 'string' ? null : p.changes.filter((c) => c.after).map((c) => c.cell)
}

/**
 * What the GHOST shows (PRD-04 §2b): the piece as it would stand after this tap — its anchor and block —
 * or null when the tap would bounce.
 */
export const previewPiece = (w: BlockWorld, t: Target, held: Held, towardsCamera: { x: number; z: number }): { anchor: Cell; block: Block; did: PlaceKind } | null => {
  const p = plan(w, t, held, towardsCamera)
  if (typeof p === 'string') return null
  const a = p.changes.find((c) => c.after && !c.after.anchor)
  return a?.after ? { anchor: a.cell, block: a.after, did: p.did } : null
}

const apply = (w: BlockWorld, changes: Change[], take: 'before' | 'after'): Record<string, Block> => {
  const cells = { ...w.cells }
  for (const c of changes) {
    const b = c[take]
    if (b) cells[cellKey(c.cell)] = b
    else delete cells[cellKey(c.cell)]
  }
  return cells
}

/** The anchor cell a change set ends with (where the piece now stands), for the pop and the spin. */
const anchorOf = (changes: Change[]): Cell => (changes.find((c) => c.after && !c.after.anchor) ?? changes[0]).cell

/**
 * THE resolver — the only way a gesture with a piece in hand changes the world (§4.3): place, turn or
 * repaint. `towardsCamera` decides the facing on a top face or the plate. A bounce returns the world unchanged.
 */
export const resolvePlacement = (w: BlockWorld, t: Target, held: Held, towardsCamera: { x: number; z: number }): PlaceResult => {
  const p = plan(w, t, held, towardsCamera)
  if (typeof p === 'string') return { bounce: p, world: w }
  return { placed: { ...w, cells: apply(w, p.changes, 'after'), actions: [...w.actions, { t: 'place', changes: p.changes }] }, cell: anchorOf(p.changes), did: p.did }
}

/**
 * MOVE a placed piece (owner T59B2: "tap, hold and move it — in all axes"): lift the whole piece at `from`
 * and place it where `t` points, through the same planning as a new one (never a turn or a repaint). ONE
 * action: undo puts it back. A bounce leaves the world unchanged. Targets on the lifted piece itself are the
 * caller's to ignore (the scene's pick skips them).
 */
export const moveBlock = (w: BlockWorld, from: Cell, t: Target, towardsCamera: { x: number; z: number }): PlaceResult => {
  const cells = wholeBlockCells(w, from)
  const b = cells.length ? blockAt(w, cells[0]) : undefined
  if (!b) return { bounce: 'no-attach', world: w }
  const p = plan(without(w, cells), t, { kind: b.kind, color: b.color }, towardsCamera, true)
  if (typeof p === 'string') return { bounce: p, world: w }
  const changes = mergeChanges(w, cells, p.changes)
  if (!changes.length) return { bounce: 'occupied', world: w }
  return { placed: { ...w, cells: apply(w, changes, 'after'), actions: [...w.actions, { t: 'place', changes }] }, cell: anchorOf(p.changes), did: 'place' }
}

/** The eraser: take the piece at `cell` off — a door or a roof goes whole, from any part. Null when empty. */
/** What the eraser takes at `cell`: a whole piece - for a ROAD its three cells across, in order. */
export const eraseCells = (w: BlockWorld, cell: Cell): Cell[] => {
  const b = blockAt(w, cell)
  return b?.kind === 'asphalt' && cell.y === -1 ? crossOf(w, cell.x, cell.z, roadAlongX(b.facing)) : wholeBlockCells(w, cell)
}

export const removeBlock = (w: BlockWorld, cell: Cell): BlockWorld | null => {
  // A ROAD goes a whole piece at a time - its three cells across (owner 2026-11-29: the eraser took one
  // cell and left a ragged strip).
  const cells = eraseCells(w, cell)
  if (!cells.length) return null
  const changes: Change[] = cells.map((c) => change(c, blockAt(w, c)))
  return { ...w, cells: apply(w, changes, 'after'), actions: [...w.actions, { t: 'remove', changes }] }
}

/** The ground tile at (x, z), if any — the eraser's target when the ground there is tapped. */
export const tileAt = (w: BlockWorld, x: number, z: number): Cell | null => (blockAt(w, { x, y: -1, z }) ? { x, y: -1, z } : null)

/**
 * "Ny byggeplade" as ONE undoable action (owner 2026-11-07: a clear by accident must never be final) —
 * every piece removed, Fortryd puts them all back. An empty world is returned unchanged.
 */
export const clearWorld = (w: BlockWorld): BlockWorld => {
  const changes = Object.entries(w.cells).map(([k, b]) => change(parseKey(k), b))
  if (!changes.length) return w
  return { ...w, cells: {}, actions: [...w.actions, { t: 'remove', changes }] }
}

/** Undo the last place, turn, repaint or removal (§2.2.11: unlimited). Restores every cell's "before". */
export const undo = (w: BlockWorld): BlockWorld | null => {
  const last = w.actions[w.actions.length - 1]
  if (!last) return null
  return { ...w, cells: apply(w, last.changes, 'before'), actions: w.actions.slice(0, -1) }
}

/**
 * A FLOATER SWIMS (owner 2026-11-29: "float in the entire floatable area" - its home follows it): the piece
 * at `from` moves to the free water cell `to` next to it, facing the way it swam. Not an undo step - the
 * history is REWRITTEN so it stays true: from the action that brought the piece to `from` on, every change at
 * `from` is that piece's own (nothing else can be there while it is), so it now says `to`. Undoing its
 * placement then takes it from where it swam to; a move undone puts it back where it came from. The redo
 * stack is rewritten the same way. Refused (null) when `to` appears anywhere in that rewritten span or the
 * redo stack (an undo/redo there would then land on the swimmer), or isn't free open water.
 */
export const relocate = (w: BlockWorld, from: Cell, to: Cell, redoStack: readonly Action[] = []): { world: BlockWorld; redo: Action[] } | null => {
  const b = blockAt(w, from)
  if (!b || b.anchor || from.y !== 0 || to.y !== 0 || Math.abs(from.x - to.x) + Math.abs(from.z - to.z) !== 1) return null
  if (pieceInfo(b.kind).shape !== 'object' || !inArea(w, to) || blockAt(w, to)) return null
  if (blockAt(w, { x: to.x, y: -1, z: to.z })?.kind !== 'water') return null
  const fk = cellKey(from), tk = cellKey(to)
  // The action that brought it here: the last one that filled `from` from empty.
  let k = -1
  for (let i = w.actions.length - 1; i >= 0 && k < 0; i--) if (w.actions[i].changes.some((c) => cellKey(c.cell) === fk && !c.before && c.after)) k = i
  if (k < 0) return null
  const touches = (a: Action, key: string) => a.changes.some((c) => cellKey(c.cell) === key)
  if (w.actions.slice(k).some((a) => touches(a, tk)) || redoStack.some((a) => touches(a, tk))) return null
  const facing = facingOf({ x: to.x - from.x, z: to.z - from.z })
  const rewrite = (a: Action): Action =>
    touches(a, fk) ? { ...a, changes: a.changes.map((c) => (cellKey(c.cell) === fk ? { ...c, cell: { ...to } } : c)) } : a
  const cells = { ...w.cells }
  delete cells[fk]
  cells[tk] = { ...b, facing }
  const actions = [...w.actions.slice(0, k), ...w.actions.slice(k).map(rewrite)]
  // It swam round to face the way it went: the latest change that left it here says so, and so does the
  // first pending redo that finds it (an undo-all / redo-all then ends exactly where it is now).
  const swum = { ...b, facing }
  for (let i = actions.length - 1; i >= k; i--) {
    const j = actions[i].changes.findIndex((c) => cellKey(c.cell) === tk && c.after)
    if (j >= 0) {
      actions[i] = { ...actions[i], changes: actions[i].changes.map((c, n) => (n === j ? { ...c, after: swum } : c)) }
      break
    }
  }
  const redo = redoStack.map(rewrite)
  const r = redo.length ? redo.length - 1 : -1
  // The redo stack is newest last: the next redo is the LAST entry.
  for (let i = r; i >= 0; i--) {
    const j = redo[i].changes.findIndex((c) => cellKey(c.cell) === tk && c.before)
    if (j >= 0) {
      redo[i] = { ...redo[i], changes: redo[i].changes.map((c, n) => (n === j ? { ...c, before: swum } : c)) }
      break
    }
    if (redo[i].changes.some((c) => cellKey(c.cell) === tk)) break
  }
  return { world: { ...w, cells, actions }, redo }
}

/** REDO (owner 2026-11-29): put an undone action back, exactly as it was. */
export const redo = (w: BlockWorld, a: BlockWorld['actions'][number]): BlockWorld => ({ ...w, cells: apply(w, a.changes, 'after'), actions: [...w.actions, a] })

// ----- session (§4.12, PRD-04 §4.7): v2, the ACTION LIST, colours by palette ID (never an index) ---------

/** `anchor` as "x,y,z" ('' for none); flags: `h` hung, `r<sx>x<sz>` a roof's span. */
type SavedBlock = [kind: string, color: string, facing: string, anchor: string, flags: string]
type SavedChange = [x: number, y: number, z: number, before: SavedBlock | 0, after: SavedBlock | 0]
type SavedAction = { t: 'p' | 'r'; c: SavedChange[] }
/** The session format. A v1 session (a bare array, 1×1 windows) is ignored whole. */
export const SESSION_VERSION = 2

const saveBlock = (b?: Block): SavedBlock | 0 =>
  b ? [b.kind, b.color, b.facing, b.anchor ? cellKey(b.anchor) : '', `${b.hung ? 'h' : ''}${b.span ? `r${b.span[0]}x${b.span[1]}` : ''}`] : 0
const loadBlock = (s: unknown): Block | undefined | null => {
  if (s === 0) return undefined
  if (!Array.isArray(s) || s.length !== 5) return null
  const [kind, color, facing, anchor, flags] = s as SavedBlock
  if (!(BLOCK_KINDS as readonly string[]).includes(kind) || !(PALETTE_13 as readonly string[]).includes(color) || !(FACINGS as readonly string[]).includes(facing)) return null
  if (typeof anchor !== 'string' || typeof flags !== 'string') return null
  let a: Cell | undefined
  if (anchor !== '') {
    if (!/^-?\d+,-?\d+,-?\d+$/.test(anchor)) return null
    a = parseKey(anchor)
  }
  const m = /^(h)?(?:r(\d+)x(\d+))?$/.exec(flags)
  if (!m) return null
  const span: [number, number] | undefined = m[2] ? [Number(m[2]), Number(m[3])] : undefined
  if (span && (kind !== 'roof' || span[0] < 1 || span[1] < 1 || span[0] > ROOF_MAX || span[1] > ROOF_MAX)) return null
  return { kind: kind as BlockKind, color: color as CrayonColor, facing: facing as Facing, ...(a ? { anchor: a } : {}), ...(m[1] ? { hung: true as const } : {}), ...(span ? { span } : {}) }
}

export const serialiseWorld = (w: BlockWorld): string =>
  JSON.stringify({
    v: SESSION_VERSION,
    a: w.actions.map((a): SavedAction => ({
      t: a.t === 'place' ? 'p' : 'r',
      c: a.changes.map((c) => [c.cell.x, c.cell.y, c.cell.z, saveBlock(c.before), saveBlock(c.after)]),
    })),
  })

/** A cell may hold this block: tiles only at y = −1, everything else inside the build volume. */
const fits = (w: BlockWorld, c: Cell, b?: Block): boolean => !b || (isTile(b.kind) ? c.y === -1 && inArea(w, c) : inBounds(w, c))

/**
 * Replay a saved action list onto a fresh world. An action that no longer fits (a level change shrank the
 * plate, an unknown kind, a cell that doesn't hold its "before") is dropped whole, and an older session
 * format is ignored — a stale session degrades, never crashes.
 */
export const restoreWorld = (fresh: BlockWorld, raw: string | null): BlockWorld => {
  if (!raw) return fresh
  let saved: unknown
  try {
    saved = JSON.parse(raw)
  } catch {
    return fresh
  }
  const list = (saved as { v?: unknown; a?: unknown } | null)?.v === SESSION_VERSION ? (saved as { a: unknown }).a : null
  if (!Array.isArray(list)) return fresh
  let w = fresh
  for (const item of list) {
    const a = item as SavedAction
    if (!a || (a.t !== 'p' && a.t !== 'r') || !Array.isArray(a.c) || !a.c.length) continue
    const changes: Change[] = []
    let ok = true
    for (const sc of a.c) {
      if (!Array.isArray(sc) || sc.length !== 5) { ok = false; break }
      const [x, y, z, sb, sa] = sc
      const cell = { x, y, z }
      const before = loadBlock(sb), after = loadBlock(sa)
      if (before === null || after === null || ![x, y, z].every(Number.isInteger) || !fits(w, cell, before) || !fits(w, cell, after) || (!before && !after)) { ok = false; break }
      const now = blockAt(w, cell)
      if (JSON.stringify(now) !== JSON.stringify(before)) { ok = false; break }
      changes.push(change(cell, before, after))
    }
    if (!ok) continue
    w = { ...w, cells: apply(w, changes, 'after'), actions: [...w.actions, { t: a.t === 'p' ? 'place' : 'remove', changes }] }
  }
  return w
}

/** Every piece as a list — what the scene draws (a multi-cell piece's parts included; the scene skips them). */
export const blockList = (w: BlockWorld): { cell: Cell; block: Block }[] =>
  Object.entries(w.cells).map(([k, block]) => ({ cell: parseKey(k), block }))
