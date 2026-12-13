import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Box, useMediaQuery } from '@mui/material'
import { DndContext, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core'
import GameShell from '../common/GameShell'
import { useOccludeWorld } from '../common/scene/worldOcclusion'
import { kidCollision } from '../common/dnd/kidCollision'
import { useDragOnlySensors } from '../common/dnd/useDragOnlySensors'
import { wasWobbledTap } from '../common/dnd/dragActivation'
import { DraggableItem } from '../common/dnd/DraggableItem'
import { DroppableZone } from '../common/dnd/DroppableZone'
import { useSimplifiedAudioHook } from '../../hooks/useSimplifiedAudio'
import { useDifficulty } from '../../hooks/useDifficulty'
import { sfx } from '../../services/sfxClient'
import { kreaSession } from '../../services/kreaSession'
import { KREA_BLOCKS } from '../../config/difficulty'
import { PALETTE_13, type CrayonColor } from '../../config/kreaPalette'
import { BLOCK_PIECE_NAME, BLOCK_TAB_NAME, KREA_COLOR_NAME, NEW_BUILD_LINE, NEW_BUILD_TITLE } from '../../config/kreaPhrases'
import { BLOCK_PLATE, BLOCK_SKY, BLOCK_STUDIO } from '../../config/kreaBlocks'
import { KREA_ART } from '../../assets/games/krea'
import { BLOCK_FACE_ART } from '../../assets/games/krea/blocks'
import { CRAYON_HEX } from './canvas/brushes'
import { PlusBadge, StudioButton, pressHandlers } from './studio/StudioControls'
import { reportBlocksBuilt } from '../../services/usagePing'
import NewPaperConfirm from './studio/NewPaperConfirm'
import { PHONE_ANY, PHONE_LANDSCAPE, PHONE_PORTRAIT } from '../../theme/phoneMedia'
import { DEV } from '../../utils/devHarness'
import BlockStage, { type BlockStageHandle } from './blocks/BlockStage'
import { MATERIAL_BASE, materialChipUrl } from './blocks/materialArt'
import { BLOCK_KINDS, PIECE_TABS, pieceInfo, piecesInTab, type PieceTab } from './blocks/blockKinds'
import type { GhostPiece } from './blocks/engine/BlockScene'
import {
  blockAt,
  blockCount,
  blockList,
  clearWorld,
  emptyWorld,
  isMaterial,
  mergeActions,
  moveBlock,
  previewPiece,
  removeBlock,
  resolvePlacement,
  restoreWorld,
  serialiseWorld,
  SPECIAL_KINDS,
  tileAt,
  undo,
  redo,
  relocate,
  wholeBlockCells,
  eraseCells,
  type BlockKind,
  type BlockWorld,
  type Cell,
  type Held,
  type MaterialKind,
  type Target,
} from './blocks/blockWorld'
import { CAMERA, towardsCamera } from './blocks/cameraRig'
import { parseView, serialiseView } from './blocks/viewState'

// Byggeklodser (`krea.blocks`, Krea PRD-03), released in 1.3.1. Free build: cubes in
// the 13 crayon colours, five material boxes (træ, mursten, sten, metal, glas), vindue and dør; eraser, undo, "Ny byggeplade?". Models come in W3–W4.
//
// Owner, 2026-11-06, after two iPad looks:
//   - the plate fills the WHOLE screen in a calm STUDIO, with the controls floating on top (GameShell
//     `fullBleed`); no floating island in a painted landscape, no entry picker — tapping the tile builds
//     at once. ONE plate: the themes and the roof went on 2026-11-07 (J8PYR, "not needed in v1");
//   - every level turns and zooms the same way (only the plate size differs);
//   - a door is 1×2 and a window a pane, both set INTO a wall when tapped onto one; no wheels;
//   - while a finger is down, a ghost shows where the block will land; lifting places it.
//
// ONE RESOLVER, TWO GESTURES (§4.3): a tap on a face with the held block, and a drag of a tray chip onto
// the stage, both land in `place()` — the only caller of `resolvePlacement` (`blocks.test.ts`). A drop
// does NOT change the held selection (a drag is one-off; tapping a chip is the sticky pick).
//
// Free build EARNS NOTHING and has NO finish (Lepper 1973, games-krea.md): no `useTaskRun` here, ever —
// the model mode (W4) brings XP, for a finished model only. The usage count `krea:built_blocks` is NOT a
// finish: the child never sees it and nothing changes when it fires; it only tells "opened and left" from
// "really built" (`BUILT_AT` placements in one opening, counted once).

const GAME_ID = 'krea.blocks'
/** The session's one free build. */
const ITEM_ID = 'fri'
/** The view (camera, tab, piece in hand) saved beside the build — only while the build has actions. */
const VIEW_ID = 'fri-view'
/** Placements in one opening that count as "really built" for the usage counter (once per opening). */
const BUILT_AT = 5
const SAVE_DEBOUNCE_MS = 500
/** On touch the drop aims this far ABOVE the finger, so the fingertip doesn't hide the cell (§4.3). */
const TOUCH_AIM_LIFT_PX = 56
const CHIP = 'clamp(44px, 6.4vmin, 58px)'
// The tools match the chips (owner 2026-11-07: a narrower panel, more room to build) — three of either
// fill one row of the landscape column.
const SIDE_BTN = CHIP
/** Air between the floating panel and the plate's free area / the header. */
const PANEL_GAP_PX = 8
/** The phone drawer's slide (owner 2026-12-13: "a fast slide"). */
const FOLD_SLIDE_MS = 200
/** What the ghost wears for the fixed-look panels and tiles; the eraser's ghost and the models are white. */
const GHOST_LOOK: Partial<Record<BlockKind, string>> = { window: '#BFE3F7', door: '#9A5E2E', water: '#7CC6EE', path: '#E3D2AA' }
const WHITE = '#FFFFFF'
/** The piece a ghost should show for the piece at `c`: its anchor and its block, or null when empty. */
const pieceAt = (w: BlockWorld, c: Cell): GhostPiece | null => {
  const cells = wholeBlockCells(w, c)
  const block = cells.length ? blockAt(w, cells[0]) : undefined
  return block ? { anchor: cells[0], block } : null
}
/** Pieces whose chip is a render of the model itself (PRD-04 §2b); the rest keep their drawn chips. */
const THUMB_KINDS = BLOCK_KINDS.filter((k) => ['object', 'stairs', 'roof'].includes(pieceInfo(k).shape) || k === 'fence')
const thumbColor = (k: BlockKind, color: CrayonColor): CrayonColor => (pieceInfo(k).tinted ? color : 'roed')
const reducedMotion = (): boolean => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

type Tool = 'block' | 'eraser'

const ByggeklodserGame: React.FC = () => {
  useOccludeWorld()
  const audio = useSimplifiedAudioHook({ componentId: 'ByggeklodserGame', autoInitialize: false })
  const level = useDifficulty('krea')
  const tuning = KREA_BLOCKS[level]

  // The welcome, once, as soon as audio can speak (the Krea games' shape).
  const welcomed = useRef(false)
  useEffect(() => {
    if (!audio.isAudioReady || welcomed.current) return
    welcomed.current = true
    void audio.playGameWelcome('kreablocks').catch(() => {})
  }, [audio, audio.isAudioReady])

  const fresh = useCallback(() => emptyWorld(tuning.island, tuning.heightCap), [tuning.island, tuning.heightCap])
  const [world, setWorldState] = useState<BlockWorld>(() => restoreWorld(fresh(), kreaSession.load(GAME_ID, ITEM_ID)))
  // The handlers judge against the world as it is NOW — two taps in one render must not both see the old one.
  const worldRef = useRef(world)
  // REDO (owner 2026-11-29): what Fortryd took, newest last; any new change clears it.
  const [redoStack, setRedoStack] = useState<BlockWorld['actions']>([])
  const redoRef = useRef(redoStack)
  redoRef.current = redoStack
  const setWorld = (w: BlockWorld, keepRedo = false) => {
    worldRef.current = w
    setWorldState(w)
    if (!keepRedo) setRedoStack((r) => (r.length ? [] : r))
  }
  // Coming back to a build you worked on puts you back where you were (owner 2026-11-28): camera, tab, piece.
  const savedView = useRef(world.actions.length ? parseView(kreaSession.load(GAME_ID, VIEW_ID), level, tuning.island / 2) : null)
  const [held, setHeld] = useState<Held>(() => savedView.current?.held ?? { kind: 'cube', color: 'roed' })
  const heldRef = useRef(held)
  heldRef.current = held
  const [tool, setTool] = useState<Tool>('block')
  const toolRef = useRef(tool)
  toolRef.current = tool
  const [confirmOpen, setConfirmOpen] = useState(false)
  const confirmRef = useRef(confirmOpen)
  confirmRef.current = confirmOpen
  /** Bumped on every bounce: the selected chip re-mounts and wiggles once. */
  const [nudge, setNudge] = useState(0)
  const [drag, setDrag] = useState<Held | null>(null)
  const stage = useRef<BlockStageHandle>(null)
  // DEV/harness probe hook: where a cell is on screen, so rung 1/2 drivers aim at real squares on every
  // viewport (a guessed aim point measured the probe, not the game). Absent from a deploy build.
  useEffect(() => {
    if (!DEV) return
    const w = window as unknown as { __blocks?: unknown }
    w.__blocks = { project: (x: number, y: number, z: number, fy = 0) => stage.current?.projectClient({ x, y, z }, fy) ?? null, drift: (x: number, y: number, z: number) => stage.current?.driftOf({ x, y, z }) ?? null, aim: (x: number, y: number, z: number) => stage.current?.aimClient({ x, y, z }) ?? null, roam: (on: boolean, soon = false) => stage.current?.setRoaming(on, soon), size: tuning.island }
    return () => {
      delete w.__blocks
    }
  }, [tuning.island])

  // A level change reshapes the plate (12 / 14 / 16): replay what still fits.
  useEffect(() => {
    setWorld(restoreWorld(fresh(), kreaSession.load(GAME_ID, ITEM_ID)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level])

  // ----- kept on the device (§4.12, owner 2026-12-12): the action list, debounced ------------------------
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // The view goes with the build, and ONLY while the build has actions (a game opened and left untouched
  // opens on the default view next time). Camera moves never re-render the game, so the pose is read from
  // the scene when saving: with the build, on leaving, and when the page hides.
  const levelRef = useRef(level)
  levelRef.current = level
  const saveView = () => {
    if (!worldRef.current.actions.length) return kreaSession.clearItem(GAME_ID, VIEW_ID)
    const pose = stage.current?.getPose()
    if (!pose) return
    kreaSession.save(GAME_ID, VIEW_ID, serialiseView({ level: levelRef.current, pose, tab: tabRef.current, held: heldRef.current }))
  }
  // The build goes through kreaSession's debounce, which flushes on hide and outlives an unmount (a
  // swipe-kill freezes timers before a local debounce fires). The view is read from the live scene, so
  // it is saved here: after the build settles, on hide, and on leaving.
  useEffect(() => {
    kreaSession.saveSoon(GAME_ID, ITEM_ID, () => (world.actions.length ? serialiseWorld(world) : null))
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(saveView, SAVE_DEBOUNCE_MS)
  }, [world])
  useEffect(() => {
    const hide = () => saveView()
    const vis = () => document.visibilityState === 'hidden' && saveView()
    window.addEventListener('pagehide', hide)
    document.addEventListener('visibilitychange', vis)
    return () => {
      window.removeEventListener('pagehide', hide)
      document.removeEventListener('visibilitychange', vis)
      if (saveTimer.current) clearTimeout(saveTimer.current)
      // Leaving mid-debounce must not lose the last block — nor where the child was looking.
      kreaSession.flush()
      saveView()
    }
  }, [])

  const touched = () => audio.updateUserInteraction()
  /** The camera's nearest horizontal axis: a special placed on top or on the plate faces it (§4.6). */
  const facingNow = () => towardsCamera(stage.current?.getPose() ?? CAMERA.home)

  // ----- THE resolver: every block a gesture adds comes through here ------------------------------------
  const placedCount = useRef(0)
  const place = (target: Target | null, item: Held, towards = facingNow()): boolean => {
    if (!target) return false
    const r = resolvePlacement(worldRef.current, target, item, towards)
    if ('placed' in r) {
      setWorld(r.placed)
      // Something visible on every tap (PRD-04 §2b): a new piece pops in, a turned one spins; a repaint
      // is its own feedback. Only a NEW piece counts towards "really built".
      if (r.did === 'place') {
        if (!quiet.current) sfx.play('block-place')
        placedCount.current += 1
        if (placedCount.current === BUILT_AT) reportBlocksBuilt()
      } else if (!quiet.current) sfx.play('krea-pick')
      if (r.did !== 'paint' && !quiet.current && !reducedMotion()) stage.current?.animatePiece(r.cell, r.did === 'turn' ? 'spin' : 'pop')
      return true
    }
    // A bounce: a soft sound, the world untouched — never a buzzer (§5) — and the chip in hand gives a
    // small "not there" wiggle (PRD-04 §2b: something visible answers every tap).
    if (quiet.current) return false
    sfx.play('block-back')
    setNudge((n) => n + 1)
    return false
  }

  /** What the eraser would take: the piece tapped, or the pond/path tile on the ground tapped (PRD-04 §4.5). */
  const eraseCell = (target: Target | null): Cell | null =>
    !target ? null : target.on === 'block' ? target.cell : tileAt(worldRef.current, target.x, target.z)
  const erase = (target: Target | null): boolean => {
    const at = eraseCell(target)
    if (!at) return false
    const next = removeBlock(worldRef.current, at)
    if (!next) return false
    setWorld(next)
    if (!quiet.current) sfx.play('block-remove')
    return true
  }

  // ----- HOLD TO PAINT (owner 2026-11-29, PRD-05 §2.2): with a ground surface, a fence or a hedge in hand, a
  // finger HELD still a moment (not on a block - that moves it) then paints where it drags (a plain drag turns
  // the view) (each cell once, through the one resolver); with the eraser it erases. Two
  // fingers still move the view. The whole stroke becomes ONE undo step, and its sound is a soft tick, not
  // a plop per tile.
  const quiet = useRef(false)
  // A ROAD stroke (asphalt lays 3-wide pieces) waits for the finger's direction: the first piece is laid at
  // once facing the camera and re-laid along the finger when it reaches the next cell.
  const stroke = useRef<{ seen: Set<string>; n: number; lastSound: number; road?: { first: { x: number; z: number }; before: BlockWorld; dir?: { x: number; z: number }; line?: { x: number; z: number }; last?: { x: number; z: number } } } | null>(null)
  const canPaint = tool === 'eraser' || !!pieceInfo(held.kind).paint
  const onPaint = (target: Target | null, phase: 'start' | 'move' | 'end') => {
    if (confirmOpen) return
    if (phase === 'start') {
      touched()
      stroke.current = { seen: new Set(), n: 0, lastSound: 0 }
      stage.current?.setGhost(null, null)
      return
    }
    const s = stroke.current
    if (!s) return
    if (phase === 'end') {
      stroke.current = null
      if (s.n > 1) setWorld(mergeActions(worldRef.current, s.n))
      return
    }
    if (!target) return
    if (toolRef.current !== 'eraser' && heldRef.current.kind === 'asphalt') {
      if (target.on !== 'island') return
      const road = s.road
      if (!road) {
        s.road = { first: { x: target.x, z: target.z }, before: worldRef.current }
        quiet.current = true
        if (place(target, heldRef.current)) s.n += 1
        quiet.current = false
        sfx.play('block-place')
        return
      }
      if (!road.dir) {
        if (target.x === road.first.x && target.z === road.first.z) return
        // ONE straight road per drag (owner 2026-11-29: a drifting finger jogged it): the run's axis is the
        // finger's main direction, and from here on the finger is read on the first piece's line.
        const ddx = target.x - road.first.x, ddz = target.z - road.first.z
        road.dir = Math.abs(ddx) >= Math.abs(ddz) ? { x: Math.sign(ddx), z: 0 } : { x: 0, z: Math.sign(ddz) }
        // Re-lay the first piece along the finger (dropping the camera-facing one).
        if (s.n) setWorld(road.before)
        s.n = 0
        quiet.current = true
        if (place({ on: 'island', x: road.first.x, z: road.first.z }, heldRef.current, road.dir)) s.n += 1
        quiet.current = false
      }
      // TURNING mid-drag (owner 2026-11-29: "keep holding and change direction"): once the finger is two
      // cells off the line, sideways, the road turns there - a new straight line from the last cell laid,
      // which the corner rule joins flush.
      const line = road.line ?? road.first
      const last = road.last ?? road.first
      const side = road.dir.x ? target.z - line.z : target.x - line.x
      const ahead = road.dir.x ? (target.x - last.x) * road.dir.x : (target.z - last.z) * road.dir.z
      if (Math.abs(side) >= 2 && Math.abs(side) > Math.abs(ahead)) {
        road.dir = road.dir.x ? { x: 0, z: Math.sign(side) } : { x: Math.sign(side), z: 0 }
        road.line = last
      }
      const ln = road.line ?? road.first
      const on = road.dir.x ? { x: target.x, z: ln.z } : { x: ln.x, z: target.z }
      // Every cell from the last one to here, in order (a fast finger skips none).
      const from = road.last ?? road.first
      const steps = road.dir.x ? Math.abs(on.x - from.x) : Math.abs(on.z - from.z)
      const sx = Math.sign(on.x - from.x), sz = Math.sign(on.z - from.z)
      const cells = from.x === on.x || from.z === on.z ? Array.from({ length: steps }, (_, k) => ({ x: from.x + sx * (k + 1), z: from.z + sz * (k + 1) })) : [on]
      if (!cells.length) return
      road.last = on
      for (const c of cells) {
        // The finger over its own road lays nothing (and never turns a piece).
        if (blockAt(worldRef.current, { x: c.x, y: -1, z: c.z })?.kind === 'asphalt') continue
        quiet.current = true
        const ok = place({ on: 'island', x: c.x, z: c.z }, heldRef.current, road.dir)
        quiet.current = false
        if (!ok) continue
        s.n += 1
        const now = performance.now()
        if (now - s.lastSound > 90) {
          s.lastSound = now
          sfx.play('block-place')
        }
      }
      return
    }
    // Painting LAYS on the ground (a lawn, a fence line, a hedge row) — it never stacks onto what it crosses;
    // only the eraser takes whatever is under the finger.
    if (toolRef.current !== 'eraser' && target.on !== 'island') return
    const key = target.on === 'island' ? `g${target.x},${target.z}` : `b${target.cell.x},${target.cell.y},${target.cell.z}`
    if (s.seen.has(key)) return
    s.seen.add(key)
    quiet.current = true
    const ok = toolRef.current === 'eraser' ? erase(target) : place(target, heldRef.current)
    quiet.current = false
    if (!ok) return
    s.n += 1
    const now = performance.now()
    if (now - s.lastSound > 90) {
      s.lastSound = now
      sfx.play(toolRef.current === 'eraser' ? 'block-remove' : 'block-place')
    }
  }

  const onStageTap = (target: Target | null) => {
    touched()
    if (confirmOpen) return
    if (tool === 'eraser') erase(target)
    else place(target, held)
  }

  // ----- press and HOLD a block to move it (owner T59B2) ------------------------------------------------
  // The block itself travels with the finger — the world is DRAWN as if it had already landed there — in
  // a faint halo, so the child sees exactly what is moving and where it will go. Lifting commits it as one
  // action (undo puts it back); a spot it can't go shows it back home. Only with a block tool, not the eraser.
  const [movePreview, setMovePreview] = useState<BlockWorld | null>(null)
  const moving = useRef<{ from: Cell; drawn: Cell[] } | null>(null)
  const HALO = '#FFFFFF'
  const moveTo = (p: { x: number; y: number }) => {
    const m = moving.current
    if (!m) return null
    const target = stage.current?.pickStage(p.x, p.y, m.drawn) ?? null
    return target ? moveBlock(worldRef.current, m.from, target, facingNow()) : null
  }
  const onHoldStart = (t: Target): boolean => {
    if (t.on !== 'block' || toolRef.current !== 'block' || confirmOpen) return false
    const cells = wholeBlockCells(worldRef.current, t.cell)
    if (!cells.length) return false
    touched()
    moving.current = { from: cells[0], drawn: cells }
    lastDrop.current = ''
    sfx.play('krea-pick')
    // It rises into the dragged look the moment the hold takes: lifted, in its halo (owner 2026-11-07).
    stage.current?.setLifted(cells)
    stage.current?.setGhost(pieceAt(worldRef.current, cells[0]), HALO, true)
    return true
  }
  // At most ONE redraw a frame, and only when the landing spot changes: every move used to re-render the
  // game and re-instance the whole build (a large build made dragging heavy).
  const holdPoint = useRef<{ x: number; y: number } | null>(null)
  const holdRaf = useRef(0)
  const lastDrop = useRef('')
  useEffect(() => () => cancelAnimationFrame(holdRaf.current), [])
  const onHoldMove = (p: { x: number; y: number }) => {
    holdPoint.current = p
    if (holdRaf.current) return
    holdRaf.current = requestAnimationFrame(() => {
      holdRaf.current = 0
      const m = moving.current
      const pt = holdPoint.current
      if (!m || !pt) return
      const r = moveTo(pt)
      const drop = r && 'placed' in r ? wholeBlockCells(r.placed, r.cell) : null
      const key = drop ? drop.map((c) => `${c.x},${c.y},${c.z}`).join(' ') : 'home'
      if (key === lastDrop.current) return
      lastDrop.current = key
      let piece: GhostPiece | null
      if (r && 'placed' in r && drop) {
        m.drawn = drop
        setMovePreview(r.placed)
        piece = pieceAt(r.placed, r.cell)
      } else {
        // Nowhere it can go: it waits at home.
        m.drawn = wholeBlockCells(worldRef.current, m.from)
        setMovePreview(null)
        piece = pieceAt(worldRef.current, m.from)
      }
      stage.current?.setLifted(m.drawn)
      stage.current?.setGhost(piece, HALO, true)
    })
  }
  const onHoldEnd = (p: { x: number; y: number } | null) => {
    cancelAnimationFrame(holdRaf.current)
    holdRaf.current = 0
    lastDrop.current = ''
    const r = p ? moveTo(p) : null
    moving.current = null
    setMovePreview(null)
    stage.current?.setLifted(null)
    stage.current?.setGhost(null, null)
    if (r && 'placed' in r) {
      setWorld(r.placed)
      sfx.play('block-place')
    } else sfx.play('block-back')
  }

  // ----- the preview: where the block will land while the finger is down (owner, JYJ5F) -----------------
  // The ghost IS the piece (PRD-04 §2b): its own shape where it would land, turn or be repainted.
  const lookOf = (b: { kind: BlockKind; color: CrayonColor }): string =>
    pieceInfo(b.kind).tinted ? CRAYON_HEX[b.color] : isMaterial(b.kind) ? MATERIAL_BASE[b.kind] : (GHOST_LOOK[b.kind] ?? WHITE)
  const showPreview = (target: Target | null, item: Held | null, erasing: boolean) => {
    const s = stage.current
    if (!s) return
    if (!target || (!item && !erasing)) return s.setGhost(null, null)
    if (erasing) {
      // A door, a roof, a tree goes whole: show all of it — and a pond tile under a bare patch of ground.
      const at = eraseCell(target)
      // A road piece shows all three of its cells (the eraser takes them together).
      const road = at ? eraseCells(worldRef.current, at) : []
      if (at && road.length === 3 && blockAt(worldRef.current, at)?.kind === 'asphalt') return s.setGhost({ anchor: road[1], block: blockAt(worldRef.current, road[1])!, wide: true }, WHITE)
      return s.setGhost(at ? pieceAt(worldRef.current, at) : null, WHITE)
    }
    const p = previewPiece(worldRef.current, target, item!, facingNow())
    s.setGhost(p ? { anchor: p.anchor, block: p.block } : null, p ? lookOf(p.block) : null)
  }
  const onStagePreview = (target: Target | null) => {
    if (confirmOpen) return showPreview(null, null, false)
    showPreview(target, heldRef.current, toolRef.current === 'eraser')
  }

  // Picking speaks its name (§2.2.8), fire-and-forget: a fast picker cancels the earlier name, correctly.
  const say = (line: string) => {
    audio.cancelCurrentAudio()
    void audio.speak(line).catch(() => {})
  }
  /** A colour: the cube in that colour. */
  const pickColor = (c: CrayonColor) => {
    touched()
    setHeld({ kind: 'cube', color: c })
    setTool('block')
    sfx.play('krea-pick')
    say(KREA_COLOR_NAME[c])
  }
  /** A special (window, door) or a material box: a fixed look, so the held colour just rides along. */
  /** Any piece but the cube: the held colour rides along (the roof and the flower wear it). */
  const pickPiece = (k: Exclude<BlockKind, 'cube'>) => {
    touched()
    setHeld((h) => ({ kind: k, color: h.color }))
    setTool('block')
    sfx.play('krea-pick')
    say(BLOCK_PIECE_NAME[k])
  }

  // ----- the four picture tabs (PRD-04 §2.7, §2b): the pick survives a tab switch; the tab is spoken ---
  const [tab, setTab] = useState<PieceTab>(() => savedView.current?.tab ?? 'klodser')
  const tabRef = useRef(tab)
  tabRef.current = tab
  const pickTab = (t: PieceTab) => {
    touched()
    sfx.play('tap')
    setTab(t)
    say(BLOCK_TAB_NAME[t])
  }

  // ----- chip pictures: each model rendered by the scene itself (the chip IS the piece) ------------------
  const [thumbs, setThumbs] = useState<Record<string, string>>({})
  const drawThumbs = (kinds: BlockKind[], color: CrayonColor) => {
    const got = stage.current?.thumbnails(kinds.map((k) => ({ kind: k, color: thumbColor(k, color) })))
    if (got && Object.keys(got).length) setThumbs((t) => ({ ...t, ...got }))
  }
  const onSceneReady = () => {
    drawThumbs(THUMB_KINDS, heldRef.current.color)
    // The tab pictures in a FIXED colour (red), whatever is in hand: the Køretøjer tab looked for the red car
    // while only the car in the held colour was drawn, and fell back to a placeholder (owner 2026-11-28).
    // Every colour-taking piece also gets a RED picture up front: the tab pictures use it, and a chip shows it
    // until its picture in a newly picked colour is drawn — never an empty chip (owner: "fix it for all").
    const tinted = THUMB_KINDS.filter((k) => pieceInfo(k).tinted)
    const got = stage.current?.thumbnails(tinted.map((k) => ({ kind: k, color: 'roed' })))
    if (got && Object.keys(got).length) setThumbs((t) => ({ ...t, ...got }))
    // Back where the child left it — the same level only, and only for a build they worked on.
    const v = worldRef.current.actions.length ? parseView(kreaSession.load(GAME_ID, VIEW_ID), levelRef.current, tuning.island / 2) : null
    if (v) stage.current?.setPose(v.pose)
  }
  // The roof and the flower show the colour in hand: redraw just those two when it changes.
  useEffect(() => {
    const tinted = THUMB_KINDS.filter((k) => pieceInfo(k).tinted && !thumbs[`${k}:${held.color}`])
    if (tinted.length) drawThumbs(tinted, held.color)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [held.color])

  const pickEraser = () => {
    touched()
    sfx.play('tap')
    setTool((t) => (t === 'eraser' ? 'block' : 'eraser'))
  }

  const doUndo = () => {
    touched()
    const w = worldRef.current
    const next = undo(w)
    if (!next) return
    const taken = w.actions[w.actions.length - 1]
    setWorld(next, true)
    setRedoStack((r) => [...r, taken])
    sfx.play('krea-undo')
  }
  // ----- ROAMING floaters (owner 2026-11-29: "float in the entire floatable area"): a duck, boat or fish
  // swims to the water cell next to it and its home moves with it (`relocate` - no undo step, the history
  // rewritten to follow). Never while the child is busy: a hold-move, a paint stroke, the "Ny" question.
  const onSwim = (from: Cell, to: Cell): boolean => {
    if (moving.current || stroke.current || confirmRef.current) return false
    const r = relocate(worldRef.current, from, to, redoRef.current)
    if (!r) return false
    setWorld(r.world, true)
    redoRef.current = r.redo
    setRedoStack(r.redo)
    return true
  }

  const doRedo = () => {
    touched()
    const a = redoStack[redoStack.length - 1]
    if (!a) return
    setWorld(redo(worldRef.current, a), true)
    setRedoStack((r) => r.slice(0, -1))
    sfx.play('krea-undo')
  }

  // ----- "Ny byggeplade?" (§2.2.12): spoken, asked only when there is something to lose ------------------
  const askNewBuild = () => {
    touched()
    sfx.play('tap')
    stage.current?.setGhost(null, null)
    setConfirmOpen(true)
    say(NEW_BUILD_LINE)
  }
  const confirmFresh = () => {
    audio.cancelCurrentAudio()
    setConfirmOpen(false)
    sfx.play('krea-paper')
    // Undoable (owner 2026-11-07): Fortryd brings the whole build back.
    setWorld(clearWorld(worldRef.current))
  }
  const confirmKeep = () => {
    audio.cancelCurrentAudio()
    sfx.play('tap')
    setConfirmOpen(false)
  }

  // ----- the floating controls (owner 2026-11-06: the building area fullscreen, controls on top) --------
  // The plate is fitted to the screen MINUS the header and the panel, measured, never a tuned percentage:
  // the orientation says which edge the panel covers (right in landscape, bottom in portrait), its rect how much.
  const panelRef = useRef<HTMLDivElement>(null)
  // FOLD (2026-12-12: on an iPhone the open panel covered a third of the screen in portrait and most of it
  // in landscape; 27 touch targets at 44 px cannot be packed smaller). The panel folds to one bar — the piece
  // in hand (tap = open again) and the tools — through a drawer handle on its plate-facing edge.
  // Owner 2026-12-13: the fold is there on EVERY device; only the STARTING state differs — folded on a phone
  // (FEHCK), open on a tablet or a computer. `noSsr` reads the query on the first render, so neither class
  // draws the other's starting panel for a frame.
  // Owner 2026-12-13 (RN3DH): the build stays STILL while the panel folds — the plate is fitted to the
  // STARTING state only, and the other state is a drawer over the stage (see `measure`). The drawer SLIDES
  // (a fast transform-only FLIP, `FOLD_SLIDE_MS`), never a resize the camera follows.
  const isPhone = useMediaQuery(PHONE_ANY, { noSsr: true })
  const [folded, setFolded] = useState(isPhone)
  /** The state the plate is fitted to: the device's starting state. */
  const baseFold = isPhone ? 'folded' : 'open'
  const baseFoldRef = useRef(baseFold)
  baseFoldRef.current = baseFold
  const foldFrom = useRef<DOMRect | null>(null)
  const toggleFold = () => {
    touched()
    sfx.play('tap')
    foldFrom.current = panelRef.current?.getBoundingClientRect() ?? null
    setFolded((f) => !f)
  }
  // The slide: the panel is drawn at its new size at once and slid from where its edge was (FLIP), so
  // nothing but a transform moves; reduced motion swaps instantly.
  useLayoutEffect(() => {
    const from = foldFrom.current
    const el = panelRef.current
    foldFrom.current = null
    if (!from || !el || reducedMotion() || typeof el.animate !== 'function') return
    const to = el.getBoundingClientRect()
    const dx = Math.round(from.left - to.left)
    const dy = Math.round(from.top - to.top)
    if (!dx && !dy) return
    el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0px, 0px)' }], { duration: FOLD_SLIDE_MS, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' })
  }, [folded])
  const [insets, setInsets] = useState({ top: 0, right: 0, bottom: 0, left: 0 })
  type Insets = typeof insets
  /** The starting state's insets per orientation: what the plate stays fitted to while the panel is toggled. */
  const baseInsets = useRef<{ portrait?: Insets; landscape?: Insets }>({})
  const [headerBottom, setHeaderBottom] = useState(0)
  useEffect(() => {
    baseInsets.current = {}
    const measure = () => {
      const header = document.querySelector('[data-game-header]')
      const top = header ? Math.round(header.getBoundingClientRect().bottom) : 0
      setHeaderBottom(top)
      const el = panelRef.current
      if (!el) return
      // Mid-slide the rect is a transformed one: read it once the slide has finished.
      const sliding = el.getAnimations?.() ?? []
      if (sliding.length) {
        void Promise.all(sliding.map((a) => a.finished)).then(measure, () => {})
        return
      }
      const sideways = window.innerWidth > window.innerHeight
      // RN3DH: the plate is fitted to the STARTING state only; the other state is a drawer over the stage,
      // so folding and unfolding never move the build. (Rotated into an orientation never seen in the
      // starting state: fit to what is there until the panel is back in it once.)
      const fold = el.dataset.blocksFold
      const orient = sideways ? 'landscape' : 'portrait'
      if (fold !== baseFoldRef.current && baseInsets.current[orient]) {
        const kept = { ...baseInsets.current[orient]!, top }
        setInsets((p) => (p.top === kept.top && p.right === kept.right && p.bottom === kept.bottom ? p : kept))
        return
      }
      const box = el.getBoundingClientRect()
      // The drawer handle sticks out of the panel toward the plate: the plate keeps clear of it too.
      const pill = el.querySelector('[data-blocks-fold-pill]')?.getBoundingClientRect()
      const panel = pill ? { left: Math.min(box.left, pill.left), top: Math.min(box.top, pill.top) } : box
      // The lane's side follows the ORIENTATION, like its CSS — never the panel's shape (on a phone in
      // landscape the panel is wider than tall, and reading that as "bottom" shrank the plate to a stamp).
      const next = {
        top,
        right: sideways ? Math.round(window.innerWidth - panel.left + PANEL_GAP_PX) : 0,
        bottom: sideways ? 0 : Math.round(window.innerHeight - panel.top + PANEL_GAP_PX),
        left: 0,
      }
      if (fold === baseFoldRef.current) baseInsets.current[orient] = next
      setInsets((p) => (p.top === next.top && p.right === next.right && p.bottom === next.bottom ? p : next))
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (panelRef.current) ro.observe(panelRef.current)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
    // Crossing the phone line (a resized desktop window) changes the starting state: fit afresh.
  }, [isPhone])

  // ----- drag a chip onto the stage (§4.3): the cell comes from a raycast at the REAL pointer -----------
  const sensors = useDragOnlySensors()
  const live = useRef({ x: 0, y: 0, start: { x: 0, y: 0 }, lift: 0 })
  const unlisten = useRef<(() => void) | null>(null)
  const raf = useRef(0)
  useEffect(() => () => {
    unlisten.current?.()
    cancelAnimationFrame(raf.current)
  }, [])

  const aimTarget = (): Target | null => stage.current?.pickClient(live.current.x, live.current.y - live.current.lift) ?? null

  /** `chip:<colour>` is a cube; `special:<kind>` a window, a door or a material box. */
  const itemOfDrag = (id: string): Held | null => {
    if (id.startsWith('chip:')) {
      const c = id.slice(5) as CrayonColor
      return PALETTE_13.includes(c) ? { kind: 'cube', color: c } : null
    }
    if (id.startsWith('piece:')) {
      const k = id.slice(6) as BlockKind
      return (BLOCK_KINDS as readonly string[]).includes(k) && k !== 'cube' ? { kind: k, color: held.color } : null
    }
    return null
  }

  const onDragStart = (e: DragStartEvent) => {
    const item = itemOfDrag(String(e.active.id))
    if (!item || confirmOpen) return
    touched()
    const ev = e.activatorEvent as PointerEvent | null
    const p = { x: ev?.clientX ?? 0, y: ev?.clientY ?? 0 }
    live.current = { ...p, start: p, lift: ev?.pointerType === 'mouse' ? 0 : TOUCH_AIM_LIFT_PX }
    setDrag(item)
    sfx.play('krea-pick')
    unlisten.current?.()
    const track = (pe: PointerEvent) => {
      live.current.x = pe.clientX
      live.current.y = pe.clientY
      // The ghost follows at most once a frame — a raycast per pointermove is wasted work on the A10X.
      if (raf.current) return
      raf.current = requestAnimationFrame(() => {
        raf.current = 0
        showPreview(aimTarget(), item, false)
      })
    }
    document.addEventListener('pointermove', track, { capture: true, passive: true })
    unlisten.current = () => document.removeEventListener('pointermove', track, { capture: true })
  }

  const endDrag = () => {
    unlisten.current?.()
    unlisten.current = null
    cancelAnimationFrame(raf.current)
    raf.current = 0
    stage.current?.setGhost(null, null)
    setDrag(null)
  }

  const onDragEnd = (e: DragEndEvent) => {
    const item = drag
    const id = String(e.active.id)
    endDrag()
    if (!item) return
    const { x, y, start } = live.current
    // A tap the finger smeared past the drag threshold is still a tap: the sticky pick.
    if (wasWobbledTap({ x: x - start.x, y: y - start.y }) && !e.over) {
      if (id.startsWith('chip:')) pickColor(item.color)
      else pickPiece(item.kind as Exclude<BlockKind, 'cube'>)
      return
    }
    if (e.over?.id !== 'stage') {
      sfx.play('block-back')
      return
    }
    place(aimTarget(), item)
  }

  // ----- render -----------------------------------------------------------------------------------------
  const blocks = useMemo(() => blockList(movePreview ?? world), [world, movePreview])
  const canUndo = world.actions.length > 0
  const hasBlocks = blockCount(world) > 0
  const newBuildPicture = (
    <Box sx={{ position: 'relative', width: '100%', height: '100%' }}>
      <Box sx={{ position: 'absolute', inset: '6%' }}>
        <PlatePicture />
      </Box>
      <PlusBadge />
    </Box>
  )

  return (
    <GameShell categoryId="krea" title="Byggeklodser" guide={false} lightScene fullBleed>
      <DndContext sensors={sensors} collisionDetection={kidCollision} autoScroll={false} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={endDrag}>
        {/* THE STAGE IS THE WHOLE SCREEN (owner 2026-11-06), a calm studio. The header floats over it
            (GameShell `fullBleed`) and the controls float in the panel below; the plate centres in what
            they leave. Its colour is the studio wall, so a lost GPU context shows the same calm room. */}
        <Box
          data-krea-stage
          data-krea-item={ITEM_ID}
          data-blocks-count={blockCount(world)}
          // Probe hook: the world as sorted `x,y,z:colour` (rung 1/2 drivers read it; a few hundred bytes).
          data-blocks-cells={Object.entries(world.cells).map(([k, b]) => `${k}:${b.color}`).sort().join(' ')}
          data-blocks-kinds={Object.entries(world.cells).map(([k, b]) => `${k}:${b.kind}:${b.facing}${b.anchor ? ':part' : ''}${b.hung ? ':hung' : ''}${b.span ? `:span${b.span.join('x')}` : ''}`).sort().join(' ')}
          data-blocks-level={level}
          data-blocks-held={`${held.kind}:${held.color}`}
          sx={{ position: 'fixed', inset: 0, zIndex: 1, background: BLOCK_SKY.horizon }}
        >
          {/* ONE droppable: the whole stage. The cell comes from the raycast, not from dnd-kit. */}
          <DroppableZone id="stage" overColor="transparent" style={{ position: 'absolute', inset: 0 }}>
            <BlockStage
              ref={stage}
              islandSize={tuning.island}
              heightCap={tuning.heightCap}
              horizon={tuning.horizon}
              faces={BLOCK_FACE_ART}
              insets={insets}
              blocks={blocks}
              onTap={onStageTap}
              onPreview={onStagePreview}
              onHoldStart={onHoldStart}
              onSwim={onSwim}
              onHoldMove={onHoldMove}
              onHoldEnd={onHoldEnd}
              paintMode={canPaint && !confirmOpen}
              onPaint={onPaint}
              onReady={onSceneReady}
            />
          </DroppableZone>
        </Box>
        {/* The panel's lane: fixed down the right edge (along the bottom in portrait). The lane lets
            touches through to the plate; only the panel catches them. NO transform on any ancestor of a
            DraggableItem (WebKit drag drift, drag-and-drop.md). */}
        <Box
          sx={{
            position: 'fixed',
            zIndex: 3,
            pointerEvents: 'none',
            display: 'flex',
            left: 'calc(env(safe-area-inset-left) + 12px)',
            right: 'calc(env(safe-area-inset-right) + 12px)',
            bottom: 'calc(env(safe-area-inset-bottom) + 12px)',
            justifyContent: 'center',
            '@media (orientation: landscape)': {
              left: 'auto',
              top: `${headerBottom + PANEL_GAP_PX}px`,
              alignItems: 'center',
            },
          }}
        >
          <Box
            ref={panelRef}
            data-blocks-panel
            data-blocks-fold={folded ? 'folded' : 'open'}
            sx={{
              pointerEvents: 'auto',
              display: 'flex',
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              p: '10px',
              maxWidth: '100%',
              maxHeight: '100%',
              borderRadius: '16px',
              // A soft card on the studio wall. No backdrop-filter (cost).
              background: PANEL_BG,
              // The drawer handle is placed against the panel's edge.
              position: 'relative',
              boxShadow: '0 6px 18px rgba(60, 40, 20, 0.14)',
              '@media (orientation: landscape)': { flexDirection: 'column', flexWrap: 'nowrap' },
              // A phone in landscape is too short for tray-over-tools: the tools stand in a column beside the tray.
              [PHONE_LANDSCAPE]: { gap: '6px', p: '8px', flexDirection: 'row' },
            }}
          >
            {/* FOLDER TABS over the pieces (PRD-04 §2.7, §2b): Klodser · Hus · Natur · Dyr · Folk, a picture each,
                spoken when picked. The grid below RESERVES the tallest tab's rows in every orientation, so a tab
                switch never changes the panel's size — the build never jumps. Tap = the sticky pick; drag = one piece. */}
<FoldHandle folded={folded} onPress={toggleFold} />
            {!folded && (
            <Box data-blocks-trayblock sx={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}>
              <Box
                data-blocks-tabs
                role="tablist"
                sx={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${PIECE_TABS.length}, minmax(0, 1fr))`,
                  gap: '3px',
                  // Landscape iPad: the panel stays THREE chips wide (owner 2026-11-28: the panel "takes up
                  // quite a bit of space"), so the eight tabs stand in rows of 3 + 3 + 2, each ≥ 44 px; a phone
                  // in landscape has a 5-wide tray, so 4 + 4.
                  '@media (orientation: landscape)': { gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', '& > :nth-of-type(-n+6)': { gridColumn: 'span 2' }, '& > :nth-of-type(n+7)': { gridColumn: 'span 3' } },
                  [PHONE_LANDSCAPE]: { gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', '& > *': { gridColumn: 'span 3' } },
                  mb: '4px',
                }}
              >
                {PIECE_TABS.map((t) => (
                  <PieceTabButton
                    key={t}
                    tab={t}
                    active={tab === t}
                    thumbs={thumbs}
                    onPick={() => pickTab(t)}
                  />
                ))}
              </Box>
              <Box
                data-blocks-tray
                data-blocks-tab={tab}
                // A new tab's pieces ease in (keyed by the tab, so it replays on every switch).
                key={tab}
                sx={{
                  '@keyframes blocks-tab-in': { from: { opacity: 0.25, transform: 'translateY(4px)' }, to: { opacity: 1, transform: 'none' } },
                  animation: 'blocks-tab-in 140ms ease-out',
                  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
                  display: 'grid',
                  // Portrait: eight wide, so Klodser's 13 colours + 2 ground cubes still fit two rows (2026-11-29);
                  // a phone in portrait has no room for eight, so it reserves a third row instead.
                  gridTemplateColumns: `repeat(8, ${CHIP})`,
                  gridTemplateRows: `repeat(2, ${CHIP})`,
                  [PHONE_PORTRAIT]: { gridTemplateColumns: `repeat(7, ${CHIP})`, gridTemplateRows: `repeat(3, ${CHIP})` },
                  gridAutoRows: CHIP,
                  alignContent: 'start',
                  gap: '6px',
                  p: '8px',
                  borderRadius: '8px',
                  background: '#FFFFFF',
                  // Landscape: three wide, the tabs in two rows above it — the pieces fill the panel's width
                  // and the panel stays narrow (owner 2026-11-28, both).
                  '@media (orientation: landscape)': { gridTemplateColumns: `repeat(3, ${CHIP})`, gridTemplateRows: `repeat(5, ${CHIP})` },
                  [PHONE_LANDSCAPE]: { gridTemplateColumns: `repeat(5, ${CHIP})`, gridTemplateRows: `repeat(3, ${CHIP})`, gap: '6px', p: '6px' },
                }}
              >
                {tab === 'klodser' &&
                  PALETTE_13.map((c) => (
                    <DraggableItem key={c} id={`chip:${c}`} inline onActivate={() => pickColor(c)} lift={{ scale: 1.12, rotate: 0 }}>
                      <ClayChip key={tool === 'block' && held.color === c && held.kind === 'cube' ? `n${nudge}` : 'n'} color={c} selected={tool === 'block' && held.color === c && held.kind === 'cube'} />
                    </DraggableItem>
                  ))}
                {/* Klodser: the colour cubes, then its other blocks (the grass and soil cubes). */}
                {piecesInTab(tab)
                  .filter((k) => k !== 'cube')
                  .map((k) => (
                      <DraggableItem key={k} id={`piece:${k}`} inline onActivate={() => pickPiece(k as Exclude<BlockKind, 'cube'>)} lift={{ scale: 1.12, rotate: 0 }}>
                        <PieceChip key={tool === 'block' && held.kind === k ? `n${nudge}` : 'n'} kind={k} color={held.color} thumbs={thumbs} selected={tool === 'block' && held.kind === k} />
                      </DraggableItem>
                    ))}
              </Box>
            </Box>
            )}
            {/* Three tools (owner 2026-11-07: no zoom or home buttons — a pinch zooms, the edge holds the view).
                Viskelæder + Fortryd side by side (the editing pair); "Ny" apart from them with a wider gap, so the
                button that clears everything never sits where a kid reaches for the ones used all the time.
                Landscape column: the pair, then "Ny" under it. Portrait row: pair · gap · Ny. Phone landscape:
                one column beside the tray. */}
            <Box data-blocks-tools sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '22px', '@media (orientation: landscape)': { flexDirection: 'column', gap: '16px' }, [PHONE_LANDSCAPE]: { gap: '12px' } }}>
              {/* Folded: the piece in hand leads the tools — the child sees what a tap builds, and
                  tapping it brings the pieces back (as does the handle). */}
              {folded && (
                <HeldChipButton onPress={toggleFold}>
                  {held.kind === 'cube' ? (
                    <ClayChip color={held.color} selected={tool === 'block'} />
                  ) : (
                    <PieceChip kind={held.kind} color={held.color} thumbs={thumbs} selected={tool === 'block'} />
                  )}
                </HeldChipButton>
              )}
              <Box
                sx={[
                  { display: 'flex', gap: '8px', [PHONE_LANDSCAPE]: { flexDirection: 'column', gap: '6px' } },
                  // Folded in landscape, on any screen: one slim column, not the open panel's row of three.
                  folded && { '@media (orientation: landscape)': { flexDirection: 'column' } },
                ]}
              >
                <StudioButton dataId="eraser" label="Viskelæder" selected={tool === 'eraser'} size={SIDE_BTN} onPress={pickEraser}>
                  <Img src={KREA_ART.eraser} />
                </StudioButton>
                <StudioButton dataId="undo" label="Fortryd" size={SIDE_BTN} disabled={!canUndo} onPress={doUndo}>
                  <Img src={KREA_ART.undo} />
                </StudioButton>
                {/* Redo (owner 2026-11-29): the undo arrow, mirrored. */}
                <StudioButton dataId="redo" label="Gentag" size={SIDE_BTN} disabled={!redoStack.length} onPress={doRedo}>
                  <Box sx={{ width: '100%', height: '100%', transform: 'scaleX(-1)' }}>
                    <Img src={KREA_ART.undo} />
                  </Box>
                </StudioButton>
              </Box>
              <Box sx={{ visibility: hasBlocks ? 'visible' : 'hidden' }}>
                <StudioButton dataId="new-build" label="Ny byggeplade" size={SIDE_BTN} disabled={!hasBlocks || confirmOpen} onPress={askNewBuild}>
                  {newBuildPicture}
                </StudioButton>
              </Box>
            </Box>
          </Box>
        </Box>
      </DndContext>
      <NewPaperConfirm open={confirmOpen} onFresh={confirmFresh} onClose={confirmKeep} title={NEW_BUILD_TITLE} freshPicture={newBuildPicture} freshLabel="Ja, ny byggeplade" />
    </GameShell>
  )
}

// ----- small pieces -------------------------------------------------------------------------------------

/** A drawn arrow the way the panel will go: away = down (portrait) / right (landscape); `out` = back up / left. */
const FoldArrow: React.FC<{ out: boolean; size: string }> = ({ out, size }) => (
  <Box
    component="svg"
    viewBox="0 0 24 24"
    aria-hidden
    sx={{
      width: size,
      height: size,
      display: 'block',
      // Portrait: away = down, back out = up. Landscape: away = right, back out = left.
      transform: out ? 'rotate(180deg)' : 'rotate(0deg)',
      '@media (orientation: landscape)': { transform: out ? 'rotate(90deg)' : 'rotate(-90deg)' },
    }}
  >
    <path d="M5 9 L12 16 L19 9" fill="none" stroke="#7A5A3A" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
  </Box>
)

/** Panel and handle share one card colour, so the handle reads as part of the drawer. */
const PANEL_BG = 'rgba(255, 252, 247, 0.92)'

/**
 * The drawer handle (2026-12-12; on every device since 2026-12-13): a tab on the panel's edge that faces the plate — on top in portrait,
 * on the left in landscape — with an arrow the way the panel will go. It sits OUTSIDE the panel's tab grid
 * on purpose: an arrow tile beside the picture tabs read as "more tabs". The touch box is 44 px deep and
 * reaches only into the panel's own padding, never over a tab. Acts on the PRESS like every studio control.
 */
const FoldHandle: React.FC<{ folded: boolean; onPress: () => void }> = ({ folded, onPress }) => (
  <Box
    component="button"
    type="button"
    aria-label={folded ? 'Vis klodserne' : 'Gem klodserne'}
    aria-expanded={!folded}
    data-krea-control="fold"
    {...pressHandlers(onPress)}
    sx={{
      position: 'absolute',
      zIndex: 1,
      p: 0,
      border: 'none',
      background: 'transparent',
      cursor: 'pointer',
      touchAction: 'manipulation',
      WebkitTapHighlightColor: 'transparent',
      // Portrait: 72 wide, 44 tall, from 34 px above the panel to 10 px into its padding.
      top: '-34px',
      left: 'calc(50% - 36px)',
      width: '72px',
      height: '44px',
      '@media (orientation: landscape)': { top: 'calc(50% - 36px)', left: '-34px', width: '44px', height: '72px' },
    }}
  >
    <Box
      data-blocks-fold-pill
      sx={{
        position: 'absolute',
        top: '10px',
        left: 0,
        width: '72px',
        height: '26px',
        borderRadius: '14px 14px 0 0',
        background: PANEL_BG,
        boxShadow: '0 -3px 6px rgba(60,40,20,0.10)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        '@media (orientation: landscape)': { top: 0, left: '10px', width: '26px', height: '72px', borderRadius: '14px 0 0 14px', boxShadow: '-3px 0 6px rgba(60,40,20,0.10)' },
      }}
    >
      <FoldArrow out={folded} size="22px" />
    </Box>
  </Box>
)

/** Folded: the piece in hand as a picture (not a draggable) — a tap brings all the pieces back. */
const HeldChipButton: React.FC<{ onPress: () => void; children: React.ReactNode }> = ({ onPress, children }) => (
  <Box
    component="button"
    type="button"
    aria-label="Vis klodserne"
    data-krea-control="fold-held"
    {...pressHandlers(onPress)}
    sx={{
      width: CHIP,
      height: CHIP,
      flex: '0 0 auto',
      p: 0,
      border: 'none',
      background: 'transparent',
      cursor: 'pointer',
      touchAction: 'manipulation',
      WebkitTapHighlightColor: 'transparent',
      transition: 'transform 140ms cubic-bezier(0.3,0.7,0.4,1)',
      '&:active': { transform: 'translateY(1px) scale(0.95)' },
    }}
  >
    <Box sx={{ pointerEvents: 'none' }}>{children}</Box>
  </Box>
)

const Img: React.FC<{ src: string }> = ({ src }) => (
  <Box component="img" src={src} alt="" draggable={false} sx={{ width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none' }} />
)

const chipSx = (selected: boolean) => ({
  width: CHIP,
  height: CHIP,
  // The selected chip wiggles once when it mounts after a bounce ("not there"); the first mount too, which
  // reads as the pick landing. Keyed re-mount, so no loop (animation-and-performance.md).
  ...(selected
    ? {
        '@keyframes blocks-nudge': { '0%': { transform: 'rotate(0deg)' }, '30%': { transform: 'rotate(-7deg)' }, '60%': { transform: 'rotate(5deg)' }, '100%': { transform: 'rotate(0deg)' } },
        animation: 'blocks-nudge 260ms ease-out',
        '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
      }
    : {}),
  // SHARP, like the blocks themselves (owner 2026-11-28, twice: "still very rounded … resemble the blocks").
  borderRadius: '3px',
  boxShadow: selected
    ? // The ring stays inside the 6 px gap: it never covers a neighbouring chip (owner 2026-11-28).
      '0 0 0 2px #fff, 0 0 0 5px rgba(255,170,40,0.95)'
    : // Light: a hairline edge and a soft lift (owner 2026-11-28: "less box shadow").
      'inset 0 0 0 1px rgba(0,0,0,0.08), 0 1px 3px rgba(60,40,20,0.16)',
  touchAction: 'none',
  cursor: 'grab',
})

/** A colour as a little clay cube face — drawn in code. */
const ClayChip: React.FC<{ color: CrayonColor; selected: boolean }> = ({ color, selected }) => (
  <Box
    aria-label={KREA_COLOR_NAME[color]}
    aria-pressed={selected}
    data-blocks-chip={color}
    // A flat block face (owner 2026-11-28: chips should look like the hard-edged blocks): the colour with
    // a faint top light, no glossy highlight.
    sx={[chipSx(selected), { background: `linear-gradient(180deg, rgba(255,255,255,0.16), rgba(255,255,255,0) 45%, rgba(0,0,0,0.06)), ${CRAYON_HEX[color]}` }]}
  />
)

/** A material box as a chip: the same painting the 3D box wears (`materialArt.ts`). */
const MaterialChip: React.FC<{ kind: MaterialKind; selected: boolean }> = ({ kind, selected }) => (
  <Box
    aria-label={BLOCK_PIECE_NAME[kind]}
    aria-pressed={selected}
    data-blocks-special={kind}
    sx={[chipSx(selected), { backgroundColor: MATERIAL_BASE[kind], backgroundImage: `url(${materialChipUrl(kind)})`, backgroundSize: 'cover' }]}
  />
)

/** A special block (window, door) as a chip, drawn in code. */
const SpecialChip: React.FC<{ kind: (typeof SPECIAL_KINDS)[number]; selected: boolean }> = ({ kind, selected }) => (
  <Box aria-label={BLOCK_PIECE_NAME[kind]} aria-pressed={selected} data-blocks-special={kind} sx={[chipSx(selected), { background: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center' }]}>
    <svg viewBox="0 0 48 48" width="78%" height="78%" aria-hidden>
      {kind === 'window' ? (
        <g>
          <rect x="8" y="8" width="32" height="32" rx="4" fill="#F2EEE6" stroke="rgba(0,0,0,0.2)" strokeWidth="2" />
          <rect x="12" y="12" width="24" height="24" rx="2" fill="#6BB6E6" />
          <rect x="22.5" y="12" width="3" height="24" fill="#F2EEE6" />
          <rect x="12" y="22.5" width="24" height="3" fill="#F2EEE6" />
        </g>
      ) : null}
      {kind === 'door' ? (
        // A door is 2 wide x 3 tall (owner 6BC2N).
        <g>
          <path d="M11 46 V14 a13 9 0 0 1 26 0 V46 Z" fill="#9A5E2E" stroke="rgba(0,0,0,0.25)" strokeWidth="2" />
          <circle cx="32" cy="31" r="2.4" fill="#E8C060" />
        </g>
      ) : null}
    </svg>
  </Box>
)

/** A pond or path tile as a chip: a rounded patch, drawn in code (a flat tile reads badly as a 3D render). */
/** The surfaces' little pictures: a soft patch of each ground (drawn in code; a flat tile reads badly as a render). */
const SURFACE_CHIP: Partial<Record<BlockKind, { fill: string; dots?: string; extra?: 'road' | 'grid' | 'stones' | 'bridge' | 'snow' | 'sand' }>> = {
  grass: { fill: '#5FA33E', dots: '#478A2E' },
  soil: { fill: '#8A6143', dots: '#6B4A33' },
  sand: { fill: '#E9D39E', extra: 'sand' },
  snow: { fill: '#EEF3FA', extra: 'snow' },
  asphalt: { fill: '#5E6266', extra: 'road' },
  paving: { fill: '#CFCAC0', extra: 'grid' },
  stones: { fill: '#9FCB7E', extra: 'stones' },
  bridge: { fill: '#5FB6E4', extra: 'bridge' },
}
const TileChip: React.FC<{ kind: BlockKind; selected: boolean }> = ({ kind, selected }) => {
  const look = SURFACE_CHIP[kind]
  if (look) {
    const patch = 'M7 25c0-9 8-15 17-15s17 5 17 13-7 15-17 15S7 34 7 25z'
    return (
      <Box aria-label={BLOCK_PIECE_NAME[kind as keyof typeof BLOCK_PIECE_NAME]} aria-pressed={selected} data-blocks-special={kind} sx={[chipSx(selected), { background: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center' }]}>
        <svg viewBox="0 0 48 48" width="84%" height="84%" aria-hidden>
          <path d={patch} fill={look.fill} stroke={look.extra === 'snow' ? '#BFD4E6' : 'none'} strokeWidth="1.5" />
          {look.dots ? [[15, 22], [24, 17], [31, 27], [20, 31], [34, 20]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.8" fill={look.dots} />) : null}
          {look.extra === 'snow' ? (
            <g>
              {/* soft blue hollows, a bright mound, glints */}
              <path d="M12 29c4-3 9-3 13 0s9 3 13 0" stroke="#C3D4EA" strokeWidth="3" fill="none" strokeLinecap="round" />
              <path d="M14 20c3-2 7-2 10 0" stroke="#C3D4EA" strokeWidth="2.4" fill="none" strokeLinecap="round" />
              <ellipse cx="29" cy="19" rx="6" ry="3" fill="#FFFFFF" />
              <path d="M33 25v5M30.5 27.5h5M18 31v3M16.5 32.5h3" stroke="#9FBCE0" strokeWidth="1.2" strokeLinecap="round" />
            </g>
          ) : null}
          {look.extra === 'sand' ? (
            <g>
              {/* grain in two tones, like the sand on the ground */}
              {[[14, 21], [19, 28], [23, 18], [27, 25], [32, 31], [35, 21], [17, 33], [28, 15], [12, 27], [30, 19], [24, 32], [36, 27]].map(([x, y], i) => (
                <circle key={`${x}-${y}`} cx={x} cy={y} r={i % 3 === 0 ? 1.4 : 1.1} fill={i % 2 ? '#C9A463' : '#FBF0D2'} />
              ))}
            </g>
          ) : null}
          {look.extra === 'road' ? <path d="M11 25 H37" stroke="#F4F1E8" strokeWidth="2.2" strokeDasharray="5 4" /> : null}
          {look.extra === 'grid' ? <path d="M14 13 V37 M24 11 V39 M34 13 V37 M8 20 H40 M8 30 H40" stroke="#ADA79C" strokeWidth="1.4" /> : null}
          {look.extra === 'stones' ? [[16, 30, 5], [25, 22, 4.5], [33, 15, 4]].map(([x, y, r]) => <ellipse key={`${x}`} cx={x} cy={y} rx={r} ry={r * 0.75} fill="#9C9B94" />) : null}
          {look.extra === 'bridge' ? (
            <g>
              <rect x="14" y="10" width="20" height="28" fill="#C49A6C" />
              {[14, 19, 24, 29, 34].map((y) => <path key={y} d={`M14 ${y} H34`} stroke="#A97E53" strokeWidth="1.2" />)}
              <path d="M13 10 V38 M35 10 V38" stroke="#7E5A3B" strokeWidth="2.4" />
            </g>
          ) : null}
        </svg>
      </Box>
    )
  }
  return <WaterPathChip kind={kind as 'water' | 'path'} selected={selected} />
}
const WaterPathChip: React.FC<{ kind: 'water' | 'path'; selected: boolean }> = ({ kind, selected }) => (
  <Box aria-label={BLOCK_PIECE_NAME[kind]} aria-pressed={selected} data-blocks-special={kind} sx={[chipSx(selected), { background: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center' }]}>
    <svg viewBox="0 0 48 48" width="84%" height="84%" aria-hidden>
      {kind === 'water' ? (
        <g>
          <path d="M8 26c0-9 8-15 17-15s16 5 16 13-6 14-16 14S8 34 8 26z" fill="#5FB6E4" />
          <path d="M15 24c3-2 5 2 8 0s5-2 8 0M18 31c3-2 5 2 8 0" stroke="#D8F0FB" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <path d="M6 30c4-10 12-16 22-17 7 0 14 3 14 8-6 0-10 2-13 7s-8 10-15 10c-6 0-9-4-8-8z" fill="#D8C49A" />
          {[[16, 30, 2.6], [24, 24, 2.2], [31, 18, 2.4], [20, 35, 1.8]].map(([x, y, r]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#BFA97C" />
          ))}
        </g>
      )}
    </svg>
  </Box>
)

/** Any non-cube piece's chip: the scene's own render of it where there is one (PRD-04 §2b), else the drawn chip. */
const PieceChip: React.FC<{ kind: BlockKind; color: CrayonColor; thumbs: Record<string, string>; selected: boolean }> = ({ kind, color, thumbs, selected }) => {
  if (isMaterial(kind)) return <MaterialChip kind={kind} selected={selected} />
  if (kind === 'window' || kind === 'door') return <SpecialChip kind={kind} selected={selected} />
  if (pieceInfo(kind).shape === 'tile') return <TileChip kind={kind} selected={selected} />
  const src = thumbs[`${kind}:${thumbColor(kind, color)}`] ?? thumbs[`${kind}:roed`]
  const name = kind === 'cube' ? '' : BLOCK_PIECE_NAME[kind]
  return (
    <Box
      aria-label={name}
      aria-pressed={selected}
      data-blocks-special={kind}
      data-blocks-thumb={src ? 'render' : 'pending'}
      sx={[chipSx(selected), { background: '#FFFFFF', backgroundImage: src ? `url(${src})` : 'none', backgroundSize: 'cover', backgroundPosition: 'center' }]}
    />
  )
}

/** The little picture on each folder tab: the scene's render of a typical piece, or a drawn stand-in. */
// Hus is a drawn house (a roof render there was the roof chip's twin, owner 2026-11-28).
const TAB_PICTURE: Record<PieceTab, BlockKind | null> = { klodser: null, hus: null, underlag: null, legeplads: 'swing', natur: 'appleTree', dyr: 'cow', folk: 'man', trafik: 'car' }
const PieceTabButton: React.FC<{ tab: PieceTab; active: boolean; thumbs: Record<string, string>; onPick: () => void }> = ({ tab, active, thumbs, onPick }) => {
  const kind = TAB_PICTURE[tab]
  const src = kind ? thumbs[`${kind}:roed`] : undefined
  return (
    <Box
      component="button"
      type="button"
      role="tab"
      aria-selected={active}
      aria-label={BLOCK_TAB_NAME[tab]}
      data-blocks-tab-button={tab}
      onClick={onPick}
      sx={{
        position: 'relative',
        minWidth: '44px',
        height: '46px',
        p: '4px',
        border: 'none',
        cursor: 'pointer',
        touchAction: 'manipulation',
        // Picture tabs: ALL white (owner 2026-11-28: "white in both so it looks clean"); the open one is
        // marked by its orange underline alone, on the same white as the pictures and the chips.
        borderRadius: '6px',
        background: '#FFFFFF',
        boxShadow: active ? 'inset 0 -4px 0 rgba(255,170,40,0.95), 0 2px 4px rgba(60,40,20,0.10)' : '0 1px 3px rgba(60,40,20,0.12)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {src ? (
        <Box component="img" src={src} alt="" draggable={false} sx={{ width: '36px', height: '36px', objectFit: 'contain', pointerEvents: 'none', borderRadius: '2px' }} />
      ) : (
        <svg viewBox="0 0 40 40" width="34" height="34" aria-hidden>
          {tab === 'klodser' ? (
            <g>
              <rect x="5" y="20" width="14" height="14" rx="3" fill={CRAYON_HEX.roed} />
              <rect x="21" y="20" width="14" height="14" rx="3" fill={CRAYON_HEX.blaa} />
              <rect x="13" y="5" width="14" height="14" rx="3" fill={CRAYON_HEX.gul} />
            </g>
          ) : tab === 'hus' ? (
            <g>
              <rect x="10" y="19" width="20" height="16" rx="1.5" fill="#E8D6BC" stroke="rgba(0,0,0,0.25)" strokeWidth="1.2" />
              <rect x="17" y="25" width="6" height="10" rx="1" fill="#9A5E2E" />
              <path d="M5 21 L20 7 L35 21 Z" fill={CRAYON_HEX.roed} />
            </g>
          ) : tab === 'natur' ? (
            <g>
              <rect x="18" y="22" width="4" height="12" fill="#8A6548" />
              <circle cx="20" cy="16" r="11" fill="#69A84E" />
            </g>
          ) : tab === 'underlag' ? (
            // FLAT ground (owner 2026-11-29: the cube picture lied - every piece here lies flat): a thin
            // slab of lawn seen from above, a pond and a patch of sand in it.
            <g>
              <path d="M4 21 L20 29 V32 L4 24 Z" fill="#8A6143" />
              <path d="M36 21 L20 29 V32 L36 24 Z" fill="#6B4A33" />
              <path d="M20 13 L36 21 L20 29 L4 21 Z" fill="#7DB55A" />
              <ellipse cx="15" cy="21" rx="5.5" ry="2.8" fill="#5FB6E4" />
              <ellipse cx="25.5" cy="22.5" rx="5" ry="2.4" fill="#E9D39E" />
            </g>
          ) : tab === 'trafik' ? (
            <g>
              <rect x="6" y="18" width="28" height="10" rx="3" fill={CRAYON_HEX.roed} />
              <rect x="12" y="12" width="15" height="8" rx="2" fill={CRAYON_HEX.roed} />
              <circle cx="13" cy="29" r="3.5" fill="#2E2B28" />
              <circle cx="27" cy="29" r="3.5" fill="#2E2B28" />
            </g>
          ) : tab === 'legeplads' ? (
            <g>
              <path d="M8 34 L13 8 L18 34 M22 34 L27 8 L32 34 M13 8 H27" stroke="#4F86C6" strokeWidth="2.5" fill="none" />
              <rect x="16" y="24" width="8" height="2.5" fill={CRAYON_HEX.roed} />
            </g>
          ) : tab === 'folk' ? (
            <g>
              <circle cx="20" cy="11" r="6" fill="#EFC6A0" />
              <path d="M11 34 L14 19 H26 L29 34 Z" fill="#E5634F" />
            </g>
          ) : (
            <g>
              <ellipse cx="20" cy="24" rx="13" ry="9" fill="#FFFFFF" stroke="rgba(0,0,0,0.2)" />
              <circle cx="28" cy="16" r="6" fill="#FFFFFF" stroke="rgba(0,0,0,0.2)" />
            </g>
          )}
        </svg>
      )}
    </Box>
  )
}

/** The plate as a little picture (the "Ny byggeplade" button and its confirm) — drawn in code. */
const PlatePicture: React.FC = () => (
  <Box sx={{ position: 'absolute', inset: 0, borderRadius: 'inherit', overflow: 'hidden', background: BLOCK_STUDIO.wall }}>
    <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden style={{ display: 'block' }}>
      <ellipse cx="50" cy="80" rx="40" ry="7" fill="rgba(80,60,40,0.12)" />
      <path d="M50 34 L92 56 L50 78 L8 56 Z" transform="translate(0 6)" fill={BLOCK_PLATE.bottom} />
      <path d="M50 34 L92 56 L50 78 L8 56 Z" fill={BLOCK_PLATE.top} stroke="rgba(0,0,0,0.08)" />
    </svg>
  </Box>
)

export default ByggeklodserGame
