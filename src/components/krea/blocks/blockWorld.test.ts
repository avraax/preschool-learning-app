import { test } from 'node:test'
import { BLOCK_KINDS, pieceInfo, type BlockKind } from './blockKinds.ts'
import assert from 'node:assert/strict'
import {
  axisNormal,
  blockAt,
  blockCount,
  doorCells,
  MAX_BLOCKS,
  moveBlock,
  clearWorld,
  emptyWorld,
  facingFor,
  previewCells,
  removeBlock,
  resolvePlacement,
  restoreWorld,
  serialiseWorld,
  targetCell,
  tileAt,
  undo,
  redo,
  relocate,
  mergeActions,
  type BlockWorld,
  type Held,
  type PlaceResult,
  type Target,
} from './blockWorld.ts'

const red: Held = { kind: 'cube', color: 'roed' }
const blue: Held = { kind: 'cube', color: 'blaa' }
const door: Held = { kind: 'door', color: 'roed' }
const window_: Held = { kind: 'window', color: 'roed' }
/** The camera's nearest horizontal axis: +z (towards the child). */
const T = { x: 0, z: 1 }
const cube = (h: Held) => ({ ...h, facing: 'pz' as const })
const up = { x: 0, y: 1, z: 0 }
const placed = (r: PlaceResult): BlockWorld => {
  assert.ok('placed' in r, `expected a placement, got ${'bounce' in r ? r.bounce : '?'}`)
  return r.placed
}
const put = (w: BlockWorld, t: Target, h: Held) => placed(resolvePlacement(w, t, h, T))

test('a tap on the plate places on layer 0; a tap on a face attaches across that face', () => {
  let w = emptyWorld(6, 8)
  w = put(w, { on: 'island', x: 2, z: 3 }, red)
  assert.deepEqual(blockAt(w, { x: 2, y: 0, z: 3 }), cube(red))
  w = put(w, { on: 'block', cell: { x: 2, y: 0, z: 3 }, normal: up }, blue)
  assert.deepEqual(blockAt(w, { x: 2, y: 1, z: 3 }), cube(blue))
  // Any face, no physics: an overhang off the side of the top block is fine.
  w = put(w, { on: 'block', cell: { x: 2, y: 1, z: 3 }, normal: { x: 1, y: 0, z: 0 } }, red)
  assert.deepEqual(blockAt(w, { x: 3, y: 1, z: 3 }), { ...red, facing: 'px' })
  assert.equal(blockCount(w), 3)
})

// §4.5: a hit near a rounded edge has a skewed normal; it must snap to ONE axis, never place diagonally.
test('a skewed normal near an edge rounds to its dominant axis', () => {
  assert.deepEqual(axisNormal({ x: 0.62, y: 0.55, z: 0.1 }), { x: 1, y: 0, z: 0 })
  assert.deepEqual(axisNormal({ x: 0.3, y: 0.9, z: -0.4 }), { x: 0, y: 1, z: 0 })
  assert.deepEqual(axisNormal({ x: -0.1, y: 0.2, z: -0.97 }), { x: 0, y: 0, z: -1 })
  const c = targetCell({ on: 'block', cell: { x: 1, y: 0, z: 1 }, normal: { x: 0.6, y: 0.58, z: 0.55 } })
  assert.equal(Math.abs(c.x - 1) + Math.abs(c.y) + Math.abs(c.z - 1), 1, 'exactly one step from the block')
})

// §2.4.16 / §4.5: a bounce leaves the world UNCHANGED — the very same object, not an equal copy.
test('every bounce returns the world unchanged', () => {
  let w = emptyWorld(6, 3)
  w = put(w, { on: 'island', x: 0, z: 0 }, red)
  const cases: [Target, Held, string][] = [
    [{ on: 'island', x: 0, z: 0 }, blue, 'occupied'],
    [{ on: 'island', x: 6, z: 0 }, blue, 'outside'],
    [{ on: 'block', cell: { x: 0, y: 0, z: 0 }, normal: { x: -1, y: 0, z: 0 } }, blue, 'outside'],
    [{ on: 'block', cell: { x: 4, y: 0, z: 4 }, normal: up }, blue, 'no-attach'],
  ]
  for (const [t, h, why] of cases) {
    const r = resolvePlacement(w, t, h, T)
    assert.ok('bounce' in r, why)
    assert.equal(r.bounce, why)
    assert.equal(r.world, w, `${why}: the world changed`)
  }
  // The height cap: a 3-high tower takes no 4th.
  w = put(w, { on: 'block', cell: { x: 0, y: 0, z: 0 }, normal: up }, red)
  w = put(w, { on: 'block', cell: { x: 0, y: 1, z: 0 }, normal: up }, red)
  const top = resolvePlacement(w, { on: 'block', cell: { x: 0, y: 2, z: 0 }, normal: up }, red, T)
  assert.ok('bounce' in top && top.bounce === 'too-high' && top.world === w)
})

test('undo takes back places and removals, in order, all the way to empty', () => {
  const w0 = emptyWorld(6, 8)
  const w1 = put(w0, { on: 'island', x: 1, z: 1 }, red)
  const w2 = put(w1, { on: 'island', x: 2, z: 1 }, blue)
  const w3 = removeBlock(w2, { x: 1, y: 0, z: 1 })!
  assert.equal(blockCount(w3), 1)
  const u1 = undo(w3)!
  assert.deepEqual(u1.cells, w2.cells, 'undoing the eraser brings the red block back')
  const u2 = undo(u1)!
  assert.deepEqual(u2.cells, w1.cells)
  const u3 = undo(u2)!
  assert.deepEqual(u3.cells, {})
  assert.equal(undo(u3), null)
  assert.equal(removeBlock(u3, { x: 0, y: 0, z: 0 }), null, 'erasing nothing is a no-op')
})

// Owner, 2026-11-07 (6BC2N): a door is 2 wide × 3 tall — one block to a child, six cells to the world.
test('a door fills 2×3 cells to the right of its anchor, counts as one block, and goes whole from any part', () => {
  let w = emptyWorld(8, 8)
  w = put(w, { on: 'island', x: 3, z: 3 }, door)
  // Facing the child (pz): it grows to +x (the right as seen from the front) and up.
  assert.deepEqual(blockAt(w, { x: 3, y: 0, z: 3 }), { ...door, facing: 'pz' })
  for (const c of [{ x: 4, y: 0, z: 3 }, { x: 3, y: 2, z: 3 }, { x: 4, y: 2, z: 3 }])
    assert.deepEqual(blockAt(w, c), { ...door, facing: 'pz', anchor: { x: 3, y: 0, z: 3 } }, JSON.stringify(c))
  assert.equal(Object.keys(w.cells).length, 6)
  assert.equal(blockCount(w), 1)
  assert.deepEqual(previewCells(w, { on: 'island', x: 0, z: 6 }, door, T)?.length, 6)
  assert.deepEqual(doorCells({ x: 0, y: 0, z: 0 }, 'px')[1], { x: 0, y: 0, z: -1 }, 'facing east it grows to −z')
  // Its top is a full cell: a block can sit on it.
  w = put(w, { on: 'block', cell: { x: 4, y: 2, z: 3 }, normal: up }, red)
  const gone = removeBlock(w, { x: 4, y: 1, z: 3 })!
  assert.equal(blockCount(gone), 1, 'erasing any part takes the whole door (the red block stays)')
  assert.deepEqual(undo(gone)!.cells, w.cells, 'undo brings all six back')
  // No room → it bounces, unchanged: too low, a block in the way, off the edge.
  const low = emptyWorld(8, 2)
  const r = resolvePlacement(low, { on: 'island', x: 2, z: 2 }, door, T)
  assert.ok('bounce' in r && r.bounce === 'no-room' && r.world === low)
  // A block in the way or the plate's edge: the door shifts along its front to fit (PRD-04 §4.2), never over them.
  const blocked = put(emptyWorld(8, 8), { on: 'island', x: 3, z: 3 }, red)
  const r2 = put(blocked, { on: 'island', x: 2, z: 3 }, door)
  assert.equal(blockAt(r2, { x: 3, y: 0, z: 3 })?.kind, 'cube', 'the red block stays')
  assert.equal(blockAt(r2, { x: 2, y: 0, z: 3 })?.kind, 'door')
  const r3 = put(emptyWorld(8, 8), { on: 'island', x: 7, z: 0 }, door)
  assert.equal(Object.keys(r3.cells).length, 6, 'at the edge it grows inwards')
})

// Owner, 2026-11-07 (QHYV8): "I just wanted it on top" — NOTHING replaces a block, ever.
test('a window or door tapped onto a wall hangs on it in the cell in front; the wall stays', () => {
  let w = emptyWorld(8, 8)
  w = put(w, { on: 'island', x: 4, z: 4 }, { kind: 'brick', color: 'roed' })
  const wall = w
  const side = { on: 'block' as const, cell: { x: 4, y: 0, z: 4 }, normal: { x: -1, y: 0, z: 0 } }
  w = put(w, side, window_)
  assert.equal(blockAt(w, { x: 4, y: 0, z: 4 })?.kind, 'brick', 'the wall block is still there')
  assert.deepEqual(blockAt(w, { x: 3, y: 0, z: 4 }), { ...window_, facing: 'nx', hung: true }, 'the window hangs on its west side, looking west')
  assert.deepEqual(undo(w)!.cells, wall.cells)
  // On top: on top, never instead of.
  const top = put(wall, { on: 'block', cell: { x: 4, y: 0, z: 4 }, normal: up }, window_)
  assert.equal(blockAt(top, { x: 4, y: 0, z: 4 })?.kind, 'brick')
  assert.equal(blockAt(top, { x: 4, y: 1, z: 4 })?.kind, 'window')
  // On the plate it stands on its own, facing the child.
  const free = put(emptyWorld(8, 8), { on: 'island', x: 1, z: 1 }, window_)
  assert.deepEqual(blockAt(free, { x: 1, y: 0, z: 1 }), { ...window_, facing: 'pz' })
})

// §4.6: a special's direction is never the child's job.
test('specials face outward on a side face and towards the child on top or on the plate', () => {
  let w = emptyWorld(8, 8)
  w = put(w, { on: 'island', x: 3, z: 3 }, red)
  w = placed(resolvePlacement(w, { on: 'block', cell: { x: 3, y: 0, z: 3 }, normal: up }, { kind: 'window', color: 'blaa' }, { x: 0, z: -1 }))
  assert.deepEqual(blockAt(w, { x: 3, y: 1, z: 3 }), { kind: 'window', color: 'blaa', facing: 'nz' }, 'a window on top faces the child')
  assert.equal(facingFor({ on: 'block', cell: { x: 0, y: 0, z: 0 }, normal: { x: 0.2, y: 0.1, z: -0.9 } }, T), 'nz')
})

test('a material box builds like a cube, and a door stands against it', () => {
  const wood: Held = { kind: 'wood', color: 'roed' }
  let w = emptyWorld(8, 8)
  w = put(w, { on: 'island', x: 3, z: 3 }, wood)
  w = put(w, { on: 'block', cell: { x: 3, y: 0, z: 3 }, normal: up }, { kind: 'glass', color: 'roed' })
  assert.equal(blockAt(w, { x: 3, y: 1, z: 3 })?.kind, 'glass', 'a box stacks on a material box')
  w = put(w, { on: 'block', cell: { x: 3, y: 0, z: 3 }, normal: { x: 0, y: 0, z: 1 } }, door)
  assert.equal(blockAt(w, { x: 3, y: 0, z: 3 })?.kind, 'wood', 'the wooden box stays')
  assert.equal(blockAt(w, { x: 3, y: 0, z: 4 })?.kind, 'door', 'the door stands in front of it')
  assert.deepEqual(restoreWorld(emptyWorld(8, 8), serialiseWorld(w)).cells, w.cells, 'a session with materials and a door round-trips')
})

test('a session round-trips exactly — doors, an erased door, undo after resume', () => {
  let w = emptyWorld(8, 8)
  w = put(w, { on: 'island', x: 3, z: 3 }, red)
  w = put(w, { on: 'block', cell: { x: 3, y: 0, z: 3 }, normal: up }, blue)
  w = put(w, { on: 'block', cell: { x: 3, y: 0, z: 3 }, normal: { x: 1, y: 0, z: 0 } }, door)
  w = removeBlock(w, { x: 4, y: 2, z: 3 })!
  const raw = serialiseWorld(w)
  assert.match(raw, /"roed"/)
  const back = restoreWorld(emptyWorld(8, 8), raw)
  assert.deepEqual(back.cells, w.cells)
  assert.deepEqual(back.actions, w.actions)
  assert.deepEqual(undo(back)!.cells, undo(w)!.cells)
})

test('a stale, older or corrupt session degrades to what still fits, never a crash', () => {
  const fresh = emptyWorld(6, 8)
  assert.equal(restoreWorld(fresh, null), fresh)
  assert.equal(restoreWorld(fresh, 'not json'), fresh)
  assert.equal(blockCount(restoreWorld(fresh, JSON.stringify([['p', 1, 0, 1, 'gul']]))), 0, 'a W1/W2-format session is ignored')
  assert.equal(blockCount(restoreWorld(fresh, JSON.stringify([{ t: 'p', c: [[1, 0, 1, 0, ['cube', 'gul', 'pz', '', '']]] }]))), 0, 'a bare action list without { v: 2 } (the v1 shape, 1×1 windows) is ignored')
  const raw = JSON.stringify({ v: 2, a: [
    { t: 'p', c: [[7, 0, 7, 0, ['cube', 'roed', 'pz', '', '']]] }, // off a 6-plate
    { t: 'p', c: [[1, 0, 1, 0, ['wheel', 'roed', 'pz', '', '']]] }, // a kind that left the set
    { t: 'p', c: [[2, 0, 2, 0, ['cow', 'roed', 'pz', '', 'r2x2']]] }, // a span on a non-roof
    { t: 'p', c: [[3, 0, 3, 0, ['water', 'roed', 'pz', '', '']]] }, // a tile above the ground
    { t: 'p', c: [[1, 0, 1, 0, ['cube', 'gul', 'pz', '', '']]] },
    'junk',
  ] })
  const w = restoreWorld(fresh, raw)
  assert.equal(blockCount(w), 1)
  assert.deepEqual(blockAt(w, { x: 1, y: 0, z: 1 }), { kind: 'cube', color: 'gul', facing: 'pz' })
})

// Svær's horizon ground is limited by BLOCKS, not area (owner G9BA8): the instance buffers are sized to it.
test('a world holds at most MAX_BLOCKS — the next one bounces, unchanged', () => {
  const size = 128
  let w = emptyWorld(size, 1)
  const cells: Record<string, { kind: 'cube'; color: 'roed'; facing: 'pz' }> = {}
  for (let i = 0; i < MAX_BLOCKS; i++) cells[`${i % size},0,${Math.floor(i / size)}`] = { kind: 'cube', color: 'roed', facing: 'pz' }
  w = { ...w, cells }
  assert.equal(blockCount(w), MAX_BLOCKS)
  const r = resolvePlacement(w, { on: 'island', x: 127, z: 127 }, red, T)
  assert.ok('bounce' in r && r.bounce === 'full' && r.world === w)
})

// Owner T59B2: press, hold and drag a placed block anywhere a new one could go — one action, undo returns it.
test('moving a block lifts it whole and lands it like a new one; undo puts it back', () => {
  let w = emptyWorld(8, 8)
  w = put(w, { on: 'island', x: 1, z: 1 }, red)
  w = put(w, { on: 'island', x: 5, z: 5 }, blue)
  const before = w
  // Onto the top of the blue one: "in all axes".
  const r = moveBlock(w, { x: 1, y: 0, z: 1 }, { on: 'block', cell: { x: 5, y: 0, z: 5 }, normal: up }, T)
  assert.ok('placed' in r)
  const m = r.placed
  assert.equal(blockAt(m, { x: 1, y: 0, z: 1 }), undefined, 'gone from where it was')
  assert.equal(blockAt(m, { x: 5, y: 1, z: 5 })?.color, 'roed', 'on top of the blue one')
  assert.equal(blockCount(m), 2)
  assert.equal(m.actions.length, before.actions.length + 1, 'one action')
  assert.deepEqual(undo(m)!.cells, before.cells, 'undo puts it back')
  // A door moves whole, all six cells.
  let d = put(emptyWorld(8, 8), { on: 'island', x: 0, z: 0 }, door)
  const rd = moveBlock(d, { x: 1, y: 2, z: 0 }, { on: 'island', x: 3, z: 4 }, T)
  assert.ok('placed' in rd)
  d = rd.placed
  assert.equal(Object.keys(d.cells).length, 6)
  assert.equal(blockAt(d, { x: 3, y: 0, z: 4 })?.kind, 'door')
  // Nowhere to go → unchanged.
  const bad = moveBlock(before, { x: 1, y: 0, z: 1 }, { on: 'island', x: 5, z: 5 }, T)
  assert.ok('bounce' in bad && bad.world === before)
  // A serialised session with a move round-trips.
  assert.deepEqual(restoreWorld(emptyWorld(8, 8), serialiseWorld(m)).cells, m.cells)
})

// ----- PRD-04 (HFXG8, owner 2026-11-28) ------------------------------------------------------------------

const solid = (w: BlockWorld, cells: [number, number, number][], h: Held = red): BlockWorld => {
  const next: Record<string, { kind: Held['kind']; color: Held['color']; facing: 'pz' }> = { ...(w.cells as Record<string, never>) }
  for (const [x, y, z] of cells) next[`${x},${y},${z}`] = { kind: h.kind, color: h.color, facing: 'pz' }
  return { ...w, cells: next }
}
const row = (y: number, z: number, x0: number, x1: number): [number, number, number][] => Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y, z])
const kindsAt = (w: BlockWorld, cells: [number, number, number][]) => cells.map(([x, y, z]) => blockAt(w, { x, y, z })?.kind)

// HFXG8: "the door snaps a bit weird to the surrounding blox" — in a 2-wide gap it faced the camera, across the gap.
test('a door tapped into a 2-wide gap between two walls fills the gap, in the wall line', () => {
  // Two walls along x at z = 0 and z = 3, 3 high; the gap between their ends at x = 3 is z = 1..2.
  let w = emptyWorld(8, 8)
  for (const y of [0, 1, 2]) w = solid(w, [...row(y, 0, 0, 3), ...row(y, 3, 0, 3)])
  // The camera looks along z (the old rule faced the door ±z — ACROSS the gap): every camera, every gap cell.
  for (const cam of [{ x: 0, z: 1 }, { x: 0, z: -1 }, { x: 1, z: 0 }])
    for (const z of [1, 2]) {
      const r = resolvePlacement(w, { on: 'island', x: 3, z }, door, cam)
      assert.ok('placed' in r, `gap cell z=${z}`)
      const d = r.placed
      assert.deepEqual(kindsAt(d, [[3, 0, 1], [3, 0, 2], [3, 2, 1], [3, 2, 2]]), ['door', 'door', 'door', 'door'], `fills the gap (cam ${JSON.stringify(cam)}, z=${z})`)
      const a = blockAt(d, r.cell)!
      assert.ok(a.facing === 'px' || a.facing === 'nx', 'it faces out of the gap')
      assert.equal(a.hung, undefined, 'centred in the wall line, not hung at the back of its cell')
    }
})

test('a window on top of a wall lies along the wall, whichever way the camera looks', () => {
  const w = solid(emptyWorld(8, 8), row(0, 2, 1, 4))
  for (const cam of [{ x: 1, z: 0 }, { x: 0, z: 1 }, { x: -1, z: 0 }]) {
    const r = resolvePlacement(w, { on: 'block', cell: { x: 2, y: 0, z: 2 }, normal: up }, window_, cam)
    assert.ok('placed' in r)
    const f = blockAt(r.placed, r.cell)!.facing
    assert.ok(f === 'pz' || f === 'nz', `along the wall (x), facing out of it — got ${f} for cam ${JSON.stringify(cam)}`)
    assert.ok(Object.keys(r.placed.cells).filter((k) => k.endsWith(',2') && k.split(',')[1] === '1').length >= 2, 'two cells along the wall top')
  }
})

test('a window tapped on the ground in front of a wall hangs on it; a window on its own is 2×2 and centred', () => {
  let w = emptyWorld(8, 8)
  for (const y of [0, 1]) w = solid(w, row(y, 0, 0, 5))
  const r = resolvePlacement(w, { on: 'island', x: 2, z: 1 }, window_, { x: 1, z: 0 })
  assert.ok('placed' in r)
  const b = blockAt(r.placed, r.cell)!
  assert.equal(b.facing, 'pz', 'looking away from the wall')
  assert.equal(b.hung, true, 'hung on the wall behind it')
  // Tapped on the side of a 3-high wall's TOP block, a 2-high window slides down onto the wall, not over it.
  let tall = emptyWorld(8, 8)
  for (const y of [0, 1, 2]) tall = solid(tall, row(y, 0, 0, 5))
  const onTop = resolvePlacement(tall, { on: 'block', cell: { x: 2, y: 2, z: 0 }, normal: { x: 0, y: 0, z: 1 } }, window_, T)
  assert.ok('placed' in onTop)
  assert.equal(onTop.cell.y, 1, 'its top row lies against the wall\'s top block')
  assert.equal(blockAt(onTop.placed, onTop.cell)!.hung, true)
  // A wall block with a door beside it: the window hangs on the WALL, never over the door's face.
  let wd = solid(emptyWorld(8, 8), [[2, 0, 0], [2, 1, 0], [1, 0, 0], [1, 1, 0]])
  wd = put(wd, { on: 'island', x: 3, z: 0 }, door)
  assert.ok(Object.keys(wd.cells).filter((k) => wd.cells[k].kind === 'door').every((k) => Number(k.split(',')[0]) >= 3), 'the door stands right of the wall')
  const wr = resolvePlacement(wd, { on: 'block', cell: { x: 2, y: 0, z: 0 }, normal: { x: 0, y: 0, z: 1 } }, window_, T)
  assert.ok('placed' in wr)
  for (const k of Object.keys(wr.placed.cells).filter((k) => wr.placed.cells[k].kind === 'window')) assert.ok(Number(k.split(',')[0]) <= 2, `window cell ${k} hangs over the door`)
  const alone = put(emptyWorld(8, 8), { on: 'island', x: 1, z: 1 }, window_)
  assert.equal(Object.keys(alone.cells).length, 4, 'a window is 2 wide × 2 tall')
  assert.equal(blockCount(alone), 1)
  assert.equal(blockAt(alone, { x: 1, y: 0, z: 1 })!.hung, undefined)
})

// Owner 2026-11-28: "all objects should have the tap for rotate".
test('tapping a placed piece with the same piece turns it — one undoable action through the one resolver', () => {
  const cow: Held = { kind: 'cow', color: 'roed' }
  let w = put(emptyWorld(8, 8), { on: 'island', x: 2, z: 2 }, cow)
  assert.equal(blockAt(w, { x: 2, y: 0, z: 2 })!.facing, 'pz')
  const r = resolvePlacement(w, { on: 'block', cell: { x: 2, y: 0, z: 2 }, normal: up }, cow, T)
  assert.ok('placed' in r && r.did === 'turn')
  assert.equal(blockAt(r.placed, { x: 2, y: 0, z: 2 })!.facing, 'px', 'a quarter turn')
  assert.equal(blockCount(r.placed), 1, 'turned, not a second cow')
  assert.deepEqual(undo(r.placed)!.cells, w.cells, 'undo turns it back')
  // A window turns into the other plane (a 2-wide panel turned in place).
  w = put(emptyWorld(8, 8), { on: 'island', x: 3, z: 3 }, window_)
  const tw = resolvePlacement(w, { on: 'block', cell: { x: 4, y: 1, z: 3 }, normal: { x: 0, y: 0, z: 1 } }, window_, T)
  assert.ok('placed' in tw && tw.did === 'turn')
  const f = blockAt(tw.placed, tw.cell)!.facing
  assert.ok(f === 'px' || f === 'nx', `the other plane, got ${f}`)
  assert.equal(blockCount(tw.placed), 1)
  // Cubes and boxes never turn: the same cube stacks.
  const c = put(put(emptyWorld(8, 8), { on: 'island', x: 1, z: 1 }, red), { on: 'block', cell: { x: 1, y: 0, z: 1 }, normal: up }, red)
  assert.equal(blockCount(c), 2)
  // A turn with no room bounces, unchanged.
  let tight = put(emptyWorld(8, 8), { on: 'island', x: 3, z: 3 }, door)
  tight = solid(tight, [[3, 0, 2], [3, 0, 4], [4, 0, 2], [4, 0, 4], [2, 0, 3], [5, 0, 3]])
  const no = resolvePlacement(tight, { on: 'block', cell: { x: 3, y: 0, z: 3 }, normal: { x: 0, y: 0, z: 1 } }, door, T)
  assert.ok('bounce' in no && no.world === tight)
})

test('nothing attaches to nature, animals, the fence or the roof; a colour cube repaints a roof or a flower', () => {
  let w = put(emptyWorld(8, 8), { on: 'island', x: 1, z: 1 }, { kind: 'cow', color: 'roed' })
  w = put(w, { on: 'island', x: 3, z: 3 }, { kind: 'flower', color: 'gul' })
  w = put(w, { on: 'island', x: 5, z: 5 }, { kind: 'appleTree', color: 'roed' })
  assert.deepEqual(kindsAt(w, [[5, 0, 5], [5, 1, 5], [5, 2, 5]]), ['appleTree', 'appleTree', 'appleTree'], 'a tree is 3 tall')
  for (const t of [{ x: 1, y: 0, z: 1 }, { x: 5, y: 2, z: 5 }]) {
    const r = resolvePlacement(w, { on: 'block', cell: t, normal: up }, { kind: 'brick', color: 'roed' }, T)
    assert.ok('bounce' in r && r.bounce === 'no-attach' && r.world === w, JSON.stringify(t))
  }
  const p = resolvePlacement(w, { on: 'block', cell: { x: 3, y: 0, z: 3 }, normal: up }, blue, T)
  assert.ok('placed' in p && p.did === 'paint')
  assert.equal(blockAt(p.placed, { x: 3, y: 0, z: 3 })!.color, 'blaa', 'the flower is blue now')
  assert.deepEqual(undo(p.placed)!.cells, w.cells)
  const cubeOnCow = resolvePlacement(w, { on: 'block', cell: { x: 1, y: 0, z: 1 }, normal: up }, blue, T)
  assert.ok('bounce' in cubeOnCow, 'a fixed-look animal is not repainted')
  // A wall's side holds no tree or animal (they stand on something).
  const wall = solid(emptyWorld(8, 8), [[4, 1, 4], [4, 0, 4]])
  const side = resolvePlacement(wall, { on: 'block', cell: { x: 4, y: 1, z: 4 }, normal: { x: 1, y: 0, z: 0 } }, { kind: 'dog', color: 'roed' }, T)
  assert.ok('bounce' in side && side.bounce === 'no-attach')
  // Not on a door's thin top edge, nor a stair's front step — they would float there (review 2026-11-28).
  const dw = put(emptyWorld(8, 8), { on: 'island', x: 1, z: 1 }, door)
  const onDoor = resolvePlacement(dw, { on: 'block', cell: { x: 1, y: 2, z: 1 }, normal: up }, { kind: 'dog', color: 'roed' }, T)
  assert.ok('bounce' in onDoor && onDoor.bounce === 'no-attach', 'a dog on a door')
  const sw = put(emptyWorld(8, 8), { on: 'island', x: 4, z: 4 }, { kind: 'stairs', color: 'roed' })
  const onStairs = resolvePlacement(sw, { on: 'block', cell: { x: 4, y: 0, z: 4 }, normal: up }, { kind: 'cat', color: 'roed' }, T)
  assert.ok('bounce' in onStairs && onStairs.bounce === 'no-attach', 'a cat on a stair')
  // On top of a wall, yes.
  assert.equal(blockAt(put(wall, { on: 'block', cell: { x: 4, y: 1, z: 4 }, normal: up }, { kind: 'dog', color: 'roed' }), { x: 4, y: 2, z: 4 })?.kind, 'dog')
})

test('a roof tapped on a ring of walls covers the whole ring in one piece; it erases whole and turns its ridge', () => {
  // The HFXG8 build: a 4×4 ring of cubes, 2 high, air inside.
  let w = emptyWorld(10, 10)
  for (const y of [0, 1]) w = solid(w, [...row(y, 0, 0, 3), ...row(y, 3, 0, 3), [0, y, 1], [0, y, 2], [3, y, 1], [3, y, 2]])
  const roof: Held = { kind: 'roof', color: 'roed' }
  // Tapped on the SIDE of the bottom layer: it climbs to the top.
  const r = resolvePlacement(w, { on: 'block', cell: { x: 0, y: 0, z: 1 }, normal: { x: -1, y: 0, z: 0 } }, roof, T)
  assert.ok('placed' in r && r.did === 'place')
  const a = blockAt(r.placed, r.cell)!
  assert.deepEqual(r.cell, { x: 0, y: 2, z: 0 }, 'anchored at the min corner above the walls')
  assert.deepEqual(a.span, [4, 4])
  assert.equal(blockCount(r.placed), blockCount(w) + 1, 'ONE piece')
  for (const x of [0, 1, 2, 3]) for (const z of [0, 1, 2, 3]) assert.equal(blockAt(r.placed, { x, y: 2, z })?.kind, 'roof', `covers ${x},${z}`)
  assert.equal(blockAt(r.placed, { x: 1, y: 3, z: 1 })?.kind, 'roof', 'the ridge rises a second cell in the middle')
  assert.equal(blockAt(r.placed, { x: 1, y: 3, z: 0 }), undefined, 'the eave row is one cell')
  assert.deepEqual(removeBlock(r.placed, { x: 2, y: 3, z: 2 })!.cells, w.cells, 'erased whole from any part')
  const t = resolvePlacement(r.placed, { on: 'block', cell: { x: 1, y: 2, z: 1 }, normal: up }, roof, T)
  assert.ok('placed' in t && t.did === 'turn')
  assert.notEqual(blockAt(t.placed, t.cell)!.facing, a.facing, 'the ridge turned')
  // A 3-high door in 2-high walls: the roof rests on the WALLS; the door's top runs up under the eaves and
  // keeps its cell (review 2026-11-28: a roof lifted over the door floated a cell above the walls).
  const withDoor = put(w, { on: 'block', cell: { x: 1, y: 0, z: 3 }, normal: { x: 0, y: 0, z: 1 } }, door)
  const rd = resolvePlacement(withDoor, { on: 'block', cell: { x: 3, y: 1, z: 3 }, normal: up }, roof, T)
  assert.ok('placed' in rd, 'the door does not block the roof')
  assert.equal(rd.cell.y, 2, 'on the walls')
  const doorTop = Object.keys(rd.placed.cells).find((k) => k.split(',')[1] === '2' && rd.placed.cells[k].kind === 'door')
  assert.ok(doorTop, 'the door keeps its top cell under the eaves')
  assert.deepEqual(removeBlock(rd.placed, rd.cell)!.cells, withDoor.cells, 'erasing the roof leaves the door whole')
  // A roof needs a building: on the plate it bounces.
  const g = resolvePlacement(w, { on: 'island', x: 7, z: 7 }, roof, T)
  assert.ok('bounce' in g && g.bounce === 'no-attach')
})

test('water and path tiles lie under what stands on them; the eraser finds them on the ground', () => {
  const water: Held = { kind: 'water', color: 'roed' }
  let w = put(emptyWorld(8, 8), { on: 'island', x: 2, z: 2 }, water)
  assert.equal(blockAt(w, { x: 2, y: -1, z: 2 })?.kind, 'water', 'at y = −1')
  w = put(w, { on: 'island', x: 2, z: 2 }, { kind: 'duck', color: 'roed' })
  assert.equal(blockAt(w, { x: 2, y: 0, z: 2 })?.kind, 'duck', 'the duck stands on the pond')
  const again = resolvePlacement(w, { on: 'island', x: 2, z: 2 }, water, T)
  assert.ok('bounce' in again && again.bounce === 'occupied')
  const onBlock = resolvePlacement(solid(w, [[5, 0, 5]]), { on: 'block', cell: { x: 5, y: 0, z: 5 }, normal: up }, water, T)
  assert.ok('bounce' in onBlock && onBlock.bounce === 'no-attach', 'tiles go on the ground only')
  const t = tileAt(w, 2, 2)!
  assert.equal(blockAt(removeBlock(w, t)!, { x: 2, y: -1, z: 2 }), undefined)
  assert.equal(tileAt(w, 3, 3), null)
})

test('a v2 session round-trips hung panels, roofs, tiles, turns and repaints exactly', () => {
  let w = emptyWorld(10, 10)
  w = put(w, { on: 'island', x: 1, z: 1 }, { kind: 'path', color: 'roed' })
  w = put(w, { on: 'island', x: 4, z: 4 }, red)
  w = put(w, { on: 'block', cell: { x: 4, y: 0, z: 4 }, normal: { x: 1, y: 0, z: 0 } }, window_)
  w = put(w, { on: 'block', cell: { x: 4, y: 0, z: 4 }, normal: up }, { kind: 'roof', color: 'gul' })
  w = put(w, { on: 'island', x: 8, z: 8 }, blue)
  w = put(w, { on: 'island', x: 7, z: 7 }, { kind: 'horse', color: 'roed' })
  w = put(w, { on: 'block', cell: { x: 7, y: 1, z: 7 }, normal: up }, { kind: 'horse', color: 'roed' })
  const raw = serialiseWorld(w)
  assert.match(raw, /^\{"v":2,/)
  const back = restoreWorld(emptyWorld(10, 10), raw)
  assert.deepEqual(back.cells, w.cells)
  assert.deepEqual(back.actions, w.actions)
  assert.deepEqual(undo(back)!.cells, undo(w)!.cells)
})

// Owner 2026-11-28 (screenshot): bricks stacked on a hung window stood a cell in front of the wall.
test('a piece tapped onto a hung window\'s top or side goes into the wall line; its front still takes one in front', () => {
  // A 2-high brick wall along x at z = 0; a window hung on its front (+z) face.
  let w = emptyWorld(10, 10)
  for (const y of [0, 1]) w = solid(w, row(y, 0, 0, 5), { kind: 'brick', color: 'roed' })
  w = put(w, { on: 'block', cell: { x: 2, y: 0, z: 0 }, normal: { x: 0, y: 0, z: 1 } }, window_)
  const win = Object.keys(w.cells).filter((k) => w.cells[k].kind === 'window')
  assert.ok(win.every((k) => k.endsWith(',1')) && w.cells[win[0]].hung, 'the window hangs in front (z = 1)')
  const [wx, wy] = win.map((k) => k.split(',').map(Number)).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]
  // On its top: the brick lands ABOVE THE WALL (z = 0), not above the window (z = 1).
  const top = put(w, { on: 'block', cell: { x: wx, y: wy, z: 1 }, normal: up }, { kind: 'brick', color: 'roed' })
  assert.equal(blockAt(top, { x: wx, y: wy + 1, z: 0 })?.kind, 'brick', 'in the wall line')
  assert.equal(blockAt(top, { x: wx, y: wy + 1, z: 1 }), undefined, 'not a cell proud of the wall')
  // On its front face: a piece in front of it, as before.
  const front = put(w, { on: 'block', cell: { x: wx, y: 0, z: 1 }, normal: { x: 0, y: 0, z: 1 } }, red)
  assert.equal(blockAt(front, { x: wx, y: 0, z: 2 })?.kind, 'cube')
  // A roof on that wall ignores the window: its footprint stays the wall's (z 0 only).
  const r = resolvePlacement(w, { on: 'block', cell: { x: wx, y: wy, z: 1 }, normal: up }, { kind: 'roof', color: 'roed' }, T)
  assert.ok('placed' in r)
  assert.deepEqual(blockAt(r.placed, r.cell)!.span, [6, 1], 'the roof covers the wall, not the window in front')
})

// ----- PRD-05 (2F45Y, owner 2026-11-29): the ground ------------------------------------------------------
test('plants grow in grass, soil and the plain ground — not on asphalt; vegetables only in soil', () => {
  let w = emptyWorld(10, 10)
  // (Asphalt lays a 3-wide road: here running along x, so its cross-section stays in column 3.)
  for (const [x, k] of [[1, 'grass'], [2, 'soil'], [3, 'asphalt'], [4, 'paving'], [5, 'water']] as const) w = placed(resolvePlacement(w, { on: 'island', x, z: 1 }, { kind: k, color: 'roed' }, k === 'asphalt' ? { x: 1, z: 0 } : T))
  const flower: Held = { kind: 'flower', color: 'gul' }
  const ok = (x: number, h: Held, ww = w) => 'placed' in resolvePlacement(ww, { on: 'island', x, z: 1 }, h, T)
  assert.deepEqual([1, 2, 3, 4, 5, 7].map((x) => ok(x, flower)), [true, true, false, false, false, true], 'grass, soil, asphalt, paving, water, plain')
  const carrot: Held = { kind: 'carrot', color: 'roed' }
  assert.deepEqual([1, 2, 7].map((x) => ok(x, carrot)), [false, true, false], 'a carrot only in soil')
  // On blocks: a grass/soil block yes, a brick box no.
  let b = put(emptyWorld(10, 10), { on: 'island', x: 1, z: 1 }, { kind: 'grassBlock', color: 'roed' })
  b = put(b, { on: 'island', x: 3, z: 1 }, { kind: 'brick', color: 'roed' })
  assert.ok('placed' in resolvePlacement(b, { on: 'block', cell: { x: 1, y: 0, z: 1 }, normal: up }, { kind: 'appleTree', color: 'roed' }, T), 'a tree on a grass block')
  assert.ok('bounce' in resolvePlacement(b, { on: 'block', cell: { x: 3, y: 0, z: 1 }, normal: up }, flower, T), 'no flower on a brick box')
  // Not plants: a fence or a cow stand on asphalt as before.
  assert.ok(ok(3, { kind: 'cow', color: 'roed' }) && ok(3, { kind: 'fence', color: 'roed' }))
})

test('another surface swaps the ground (one undo); the bridge turns; boats and fish keep to water', () => {
  let w = put(emptyWorld(8, 8), { on: 'island', x: 2, z: 2 }, { kind: 'grass', color: 'roed' })
  const g = w
  w = put(w, { on: 'island', x: 2, z: 2 }, { kind: 'paving', color: 'roed' })
  assert.equal(blockAt(w, { x: 2, y: -1, z: 2 })?.kind, 'paving', 'swapped')
  assert.deepEqual(undo(w)!.cells, g.cells, 'undo brings the grass back')
  assert.ok('bounce' in resolvePlacement(w, { on: 'island', x: 2, z: 2 }, { kind: 'paving', color: 'roed' }, T), 'the same surface is a no-op')
  let p = put(emptyWorld(8, 8), { on: 'island', x: 4, z: 4 }, { kind: 'water', color: 'roed' })
  p = put(p, { on: 'island', x: 4, z: 4 }, { kind: 'bridge', color: 'roed' })
  const f0 = blockAt(p, { x: 4, y: -1, z: 4 })!.facing
  const t = resolvePlacement(p, { on: 'island', x: 4, z: 4 }, { kind: 'bridge', color: 'roed' }, T)
  assert.ok('placed' in t && t.did === 'turn' && blockAt(t.placed, { x: 4, y: -1, z: 4 })!.facing !== f0)
  assert.ok('placed' in resolvePlacement(p, { on: 'island', x: 4, z: 4 }, { kind: 'girl', color: 'roed' }, T), 'a person stands on the bridge')
  assert.ok('bounce' in resolvePlacement(p, { on: 'island', x: 4, z: 4 }, { kind: 'boat', color: 'roed' }, T), 'no boat on a bridge')
})

test('a paint stroke is ONE undo step: mergeActions folds the last n actions per cell', () => {
  let w = emptyWorld(8, 8)
  w = put(w, { on: 'island', x: 0, z: 0 }, red)
  const before = w
  for (let x = 1; x <= 5; x++) w = put(w, { on: 'island', x, z: 3 }, { kind: 'grass', color: 'roed' })
  w = put(w, { on: 'island', x: 3, z: 3 }, { kind: 'soil', color: 'roed' }) // a swap within the stroke
  const m = mergeActions(w, 6)
  assert.equal(m.actions.length, before.actions.length + 1, 'one action')
  assert.deepEqual(m.cells, w.cells)
  assert.deepEqual(undo(m)!.cells, before.cells, 'one undo takes the whole stroke back')
  assert.equal(mergeActions(w, 1), w, 'a single action stays as it is')
  assert.deepEqual(restoreWorld(emptyWorld(8, 8), serialiseWorld(m)).cells, m.cells, 'a merged stroke round-trips')
})

test('"Ny byggeplade" is one undoable action — Fortryd brings every block back', () => {
  let w = emptyWorld(8, 8)
  w = put(w, { on: 'island', x: 1, z: 1 }, red)
  w = put(w, { on: 'island', x: 3, z: 3 }, door)
  const c = clearWorld(w)
  assert.equal(blockCount(c), 0)
  assert.deepEqual(undo(c)!.cells, w.cells)
  assert.equal(clearWorld(emptyWorld(8, 8)).actions.length, 0, 'an empty plate adds no action')
})

// Owner 2026-11-29: "the road 3 blocks wide implicit, with one click".
test('asphalt lays a 3-wide road in one tap: runs away from the viewer, continues a road, turns when lone', () => {
  const road: Held = { kind: 'asphalt', color: 'roed' }
  const roads = (w: BlockWorld) => w.cells && [...Array(12).keys()].flatMap((x) => [...Array(12).keys()].filter((z) => blockAt(w, { x, y: -1, z })?.kind === 'asphalt').map((z) => `${x},${z}`)).sort()
  // Alone, the camera towards +z: the road runs along z, its three cells across x. One undo takes it.
  const w0 = emptyWorld(12, 12)
  let w = put(w0, { on: 'island', x: 5, z: 5 }, road)
  assert.deepEqual(roads(w), ['4,5', '5,5', '6,5'])
  assert.deepEqual(undo(w)!.cells, w0.cells, 'one undo takes the whole piece')
  // At its end, a cell OFF its middle still continues it in line.
  w = put(w, { on: 'island', x: 6, z: 6 }, road)
  assert.deepEqual(roads(w), ['4,5', '4,6', '5,5', '5,6', '6,5', '6,6'])
  // A finger drifting a cell OFF the road's side still continues it in line - no jog (owner 2026-11-29).
  const drift = put(w, { on: 'island', x: 7, z: 7 }, road)
  assert.deepEqual(roads(drift).filter((k) => k.endsWith(',7')), ['4,7', '5,7', '6,7'])
  // Right beside a road's side (not its end) a BRANCH starts there, joined to it.
  const side = put(drift, { on: 'island', x: 3, z: 6 }, road)
  assert.deepEqual(roads(side).filter((k) => k.startsWith('3,')), ['3,5', '3,6', '3,7'])
  // A CORNER: a road started beside another road's END sits flush with it (no stub past the end).
  let L = placed(resolvePlacement(w0, { on: 'island', x: 2, z: 5 }, road, { x: 1, z: 0 }))
  for (const x of [3, 4, 5]) L = placed(resolvePlacement(L, { on: 'island', x, z: 5 }, road, { x: 1, z: 0 }))
  // The x road ends at column 5 (rows 4-6); a road going +z from beside its end, tapped at column 5.
  L = placed(resolvePlacement(L, { on: 'island', x: 5, z: 7 }, road, { x: 0, z: 1 }))
  assert.deepEqual(roads(L).filter((k) => k.endsWith(',7')), ['3,7', '4,7', '5,7'], 'flush with the end, not 4-6')
  // A road laid ALONGSIDE another (touching) keeps its own three rows as it is dragged on.
  let P = w0
  for (const x of [1, 2, 3, 4]) P = placed(resolvePlacement(P, { on: 'island', x, z: 3 }, road, { x: 1, z: 0 }))
  for (const x of [1, 2, 3, 4]) P = placed(resolvePlacement(P, { on: 'island', x, z: 6 }, road, { x: 1, z: 0 }))
  assert.deepEqual(roads(P).filter((k) => k.startsWith('4,')), ['4,2', '4,3', '4,4', '4,5', '4,6', '4,7'])
  // Vehicles on the road drive along it, keeping right; off the road they face the camera as before.
  const car = (x: number, z: number, ww = w) => blockAt(placed(resolvePlacement(ww, { on: 'island', x, z }, { kind: 'golf', color: 'roed' }, T)), { x, y: 0, z })!.facing
  assert.deepEqual([car(4, 5), car(6, 5), car(8, 8)], ['pz', 'nz', 'pz'], 'road along z: -x lane heads +z, +x lane heads -z')
  // The eraser takes a whole road piece (its three cells across), one undo brings it back.
  const er = removeBlock(w, { x: 4, y: -1, z: 6 })!
  assert.deepEqual(roads(er), ['4,5', '5,5', '6,5'])
  assert.deepEqual(undo(er)!.cells, w.cells)
  // A car tapped on the road's MIDDLE snaps to the lane on that side (keeping right), else the other lane.
  const golf: Held = { kind: 'golf', color: 'roed' }
  const tapAt = (ww: BlockWorld, fx: number) => resolvePlacement(ww, { on: 'island', x: 5, z: 5, fx, fz: 0.5 }, golf, T)
  const lo = placed(tapAt(w, 0.2))
  assert.equal(blockAt(lo, { x: 4, y: 0, z: 5 })?.facing, 'pz', 'tapped left of the line: the -x lane, heading +z')
  assert.ok(!blockAt(lo, { x: 5, y: 0, z: 5 }), 'never on the centre line')
  const hi = placed(tapAt(w, 0.8))
  assert.equal(blockAt(hi, { x: 6, y: 0, z: 5 })?.facing, 'nz', 'right of the line: the +x lane, heading -z')
  assert.equal(blockAt(placed(tapAt(lo, 0.2)), { x: 6, y: 0, z: 5 })?.kind, 'golf', 'its lane taken: the other lane')
  const r3 = tapAt(placed(tapAt(lo, 0.8)), 0.5)
  assert.ok('bounce' in r3 && r3.bounce === 'occupied', 'both lanes taken: no room')
  // A longer road no longer turns: tapping it is a no-op.
  assert.ok('bounce' in resolvePlacement(w, { on: 'island', x: 5, z: 5 }, road, T))
  // A lone piece turns round its middle.
  const lone = put(w0, { on: 'island', x: 5, z: 5 }, road)
  const t = resolvePlacement(lone, { on: 'island', x: 4, z: 5 }, road, T)
  assert.ok('placed' in t && t.did === 'turn')
  assert.deepEqual(roads((t as { placed: BlockWorld }).placed), ['5,4', '5,5', '5,6'])
  // A paint stroke's direction (along x) lays the road along x.
  assert.deepEqual(roads(placed(resolvePlacement(w0, { on: 'island', x: 5, z: 5 }, road, { x: 1, z: 0 }))), ['5,4', '5,5', '5,6'])
  // Over grass it swaps; at the plate's edge it keeps the cells inside.
  const g = put(w0, { on: 'island', x: 1, z: 0 }, { kind: 'grass', color: 'roed' })
  assert.deepEqual(roads(put(g, { on: 'island', x: 0, z: 0 }, road)), ['0,0', '1,0'])
})

// Owner 2026-11-29: "test all variations". EVERY piece on EVERY ground (and on a grass block's top): the
// rules hold, nothing throws, and undo/redo restore the world exactly.
test('every piece on every ground: the rules hold and undo/redo are exact', () => {
  const grounds = ['plain', 'grass', 'soil', 'sand', 'snow', 'asphalt', 'paving', 'path', 'stones', 'water', 'bridge'] as const
  const plantOk = new Set(['plain', 'grass', 'soil'])
  for (const g of grounds) {
    let base = emptyWorld(12, 12)
    if (g === 'bridge') base = put(base, { on: 'island', x: 6, z: 6 }, { kind: 'water', color: 'roed' })
    if (g !== 'plain') base = put(base, { on: 'island', x: 6, z: 6 }, { kind: g, color: 'roed' })
    for (const k of BLOCK_KINDS) {
      const info = pieceInfo(k)
      if (info.shape === 'tile' || k === 'roof') continue
      const r = resolvePlacement(base, { on: 'island', x: 6, z: 6 }, { kind: k as BlockKind, color: 'roed' }, T)
      const want = info.onWater ? g === 'water' || g === 'bridge' ? null : false : info.plant ? (info.soilOnly ? g === 'soil' : plantOk.has(g)) : true
      if (want !== null) assert.equal('placed' in r, want, `${k} on ${g}`)
      if ('placed' in r) {
        assert.deepEqual(undo(r.placed)!.cells, base.cells, `undo ${k} on ${g}`)
        const back = redo(undo(r.placed)!, r.placed.actions[r.placed.actions.length - 1])
        assert.deepEqual(back.cells, r.placed.cells, `redo ${k} on ${g}`)
        // ...and it survives a session round trip.
        assert.deepEqual(restoreWorld(emptyWorld(12, 12), serialiseWorld(r.placed)).cells, r.placed.cells, `session ${k} on ${g}`)
      }
    }
  }
})

// Owner 2026-11-29: floaters roam the whole pond - their home follows them, and the history stays true.
test('a floater swims to a free water cell: undo, redo and the session all stay true', () => {
  const water: Held = { kind: 'water', color: 'roed' }
  let w = emptyWorld(8, 8)
  for (const x of [1, 2, 3, 4]) w = put(w, { on: 'island', x, z: 2 }, water)
  const base = w
  w = put(w, { on: 'island', x: 1, z: 2 }, { kind: 'duck', color: 'roed' })
  w = put(w, { on: 'block', cell: { x: 1, y: 0, z: 2 }, normal: up }, { kind: 'duck', color: 'roed' }) // a turn
  w = put(w, { on: 'block', cell: { x: 1, y: 0, z: 2 }, normal: up }, { kind: 'duck', color: 'roed' }) // and another: it faces away from where it will swim
  const c = (x: number) => ({ x, y: 0, z: 2 })
  // Swim 1 -> 2 -> 3: one piece, now at 3, facing the way it swam; the history follows it.
  let r = relocate(w, c(1), c(2))!
  r = relocate(r.world, c(2), c(3), r.redo)!
  assert.ok(!blockAt(r.world, c(1)) && !blockAt(r.world, c(2)) && blockAt(r.world, c(3))?.kind === 'duck')
  assert.equal(blockAt(r.world, c(3))!.facing, 'px')
  assert.equal(r.world.actions.length, w.actions.length, 'a swim is no undo step')
  // Undo the turns, then the placement: the duck goes from where it swam to; the pond is as it was.
  const u1 = undo(undo(r.world)!)!
  assert.equal(blockAt(u1, c(3))?.kind, 'duck', 'undoing the turns turns it where it is')
  assert.deepEqual(undo(u1)!.cells, base.cells)
  // Redo of an undone erase follows it too.
  let e = removeBlock(r.world, c(3))!
  const erased = e.actions[e.actions.length - 1]
  e = undo(e)!
  const r2 = relocate(e, c(3), c(4), [erased])!
  assert.ok(r2, 'it swims with a redo pending')
  assert.deepEqual(redo(r2.world, r2.redo[0]).cells, base.cells, 'redo erases it where it is now')
  // Undo all, redo all: exactly where (and how) it is now.
  let all = r.world
  const undone: typeof all.actions[number][] = []
  while (all.actions.length) { undone.push(all.actions[all.actions.length - 1]); all = undo(all)! }
  for (const a of undone.reverse()) all = redo(all, a)
  assert.deepEqual(all.cells, r.world.cells, 'undo-all then redo-all is exact, facing too')
  // The session round-trips the rewritten history.
  assert.deepEqual(restoreWorld(emptyWorld(8, 8), serialiseWorld(r.world)).cells, r.world.cells)
})

test('a swim is refused where an undo or redo would land on it, onto land, into a full cell, or not next door', () => {
  const water: Held = { kind: 'water', color: 'roed' }
  let w = emptyWorld(8, 8)
  for (const x of [1, 2, 3]) w = put(w, { on: 'island', x, z: 2 }, water)
  w = put(w, { on: 'island', x: 1, z: 2 }, { kind: 'duck', color: 'roed' })
  const c = (x: number, z = 2) => ({ x, y: 0, z })
  assert.equal(relocate(w, c(1), c(1, 3)), null, 'onto land')
  assert.equal(relocate(w, c(1), c(3)), null, 'not next door')
  // A frog placed at 2 and erased after the duck came: undoing that erase would put the frog where the duck swam.
  let f = put(w, { on: 'island', x: 2, z: 2 }, { kind: 'frog', color: 'roed' })
  assert.equal(relocate(f, c(1), c(2)), null, 'a full cell')
  f = removeBlock(f, c(2))!
  assert.equal(relocate(f, c(1), c(2)), null, 'history after its arrival touches the cell')
  const withFrog = put(w, { on: 'island', x: 2, z: 2 }, { kind: 'frog', color: 'roed' })
  const pending = withFrog.actions[withFrog.actions.length - 1]
  assert.equal(relocate(w, c(1), c(2), [pending]), null, 'a redo would land there')
  assert.equal(relocate(w, c(2), c(3)), null, 'nothing to swim')
})
