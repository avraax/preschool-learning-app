// The generic Natur sort board (Natur PRD-01 §3.3) — the drag/tap surface over `sortModel`. PRD-02's
// three sort games reuse it with their own render props.
//
// It owns exactly three things, and nothing that varies per game:
//   • the DndContext — `kidCollision` (never `closestCenter`), drag-only sensors, and `MeasuringStrategy
//     .Always` because zones may sway;
//   • THE single `resolve(` call: a drop on a zone and a TAP on a zone both land in `move()` with the
//     active item (drag-and-drop.md: one resolve function, the zone is the child's choice, so the tap
//     lives on the zone — the Hvilken Farve? pattern);
//   • the spring-back rule: a release over nothing (`!over`) scores nothing and breaks no first-try.
// The game owns the state (it is CONTROLLED: `state` in, `onResolved` out), the audio, the XP, and
// what every zone and item looks like.
import React, { useCallback, useRef } from 'react'
import { DndContext, MeasuringStrategy, type CollisionDetection, type DragEndEvent } from '@dnd-kit/core'
import { Box } from '@mui/material'
import { useDragOnlySensors } from '../../common/dnd/useDragOnlySensors'
import { kidCollision } from '../../common/dnd/kidCollision'
import { DraggableItem } from '../../common/dnd/DraggableItem'
import { DroppableZone } from '../../common/dnd/DroppableZone'
import { useDragActive } from '../../common/dnd/useDragActive'
import { recordItemRect } from './flight'
import { resolve, unplaced, type ResolveResult, type SortItem, type SortRun, type SortState, type SortZone } from './sortModel'

export interface SortBoardProps<I extends SortItem> {
  run: SortRun<I>
  state: SortState<I>
  /** False while the board isn't answerable (before ready, during a come-alive dwell, mid tray swap). */
  enabled: boolean
  onResolved: (result: ResolveResult<I>, item: I, zone: SortZone) => void
  onPickUp?: (item: I) => void
  /** A tap on a tray item — the game SELECTS it (and asks about it), so a tap on a zone can place it. */
  onItemTap?: (item: I) => void
  /** The item a tap on a zone places — the last one the child tapped. */
  selectedId: string | null
  /** A tap on a zone with NO item selected: nothing moves, the game names the place. */
  onZoneTap?: (zone: SortZone) => void
  /** EVERY tap on a zone, before it resolves or names the place — for touch feedback only. */
  onZonePress?: (zone: SortZone) => void
  renderZone: (zone: SortZone, ctx: { over: boolean; items: React.ReactNode[] }) => React.ReactNode
  /**
   * Natur PRD-03: where an UNPLACED item rides, if not in the tray — a zone id (the water after a test, a
   * seesaw seat). It stays the same draggable there; the zone draws it via `ctx.items`.
   */
  placeOf?: (item: I) => string | null
  /**
   * Natur PRD-03: a step that is not a verdict (a guess, a test, a seat), taken BEFORE the one resolve.
   * Return true when the game took the move; false lets it resolve as a placement.
   */
  intercept?: (item: I, zone: SortZone) => boolean
  /** Natur PRD-03: filled with `move`, so a game can send a tapped item through the SAME resolve. */
  moveRef?: React.MutableRefObject<((itemId: string, zoneId: string) => void) | null>
  /** `riding`: drawn in a zone (fills the box the zone gives it) rather than in the tray. */
  renderItem: (item: I, ctx: { selected: boolean; lifted: boolean; riding: boolean }) => React.ReactNode
  /** The zones container's layout (a flex row by default; Hvor bor dyret? makes it a card grid). */
  zonesSx?: object
  /** The zones container, for a game that sizes its layout from the room it actually has. */
  zonesRef?: React.Ref<HTMLDivElement>
  /** The tray, given every unplaced item, each already wrapped as a draggable. */
  renderTray: (items: React.ReactNode[]) => React.ReactNode
}

const ZONE_PREFIX = 'zone:'
const ITEM_PREFIX = 'item:'

export function SortBoard<I extends SortItem>(props: SortBoardProps<I>) {
  const { run, state, enabled, onResolved, onPickUp, onItemTap, selectedId, onZoneTap, onZonePress, renderZone, renderItem, zonesSx, zonesRef, renderTray, placeOf, intercept, moveRef } = props
  const sensors = useDragOnlySensors()
  const { activeId, overId, setActiveId, onDragOver, clearActive } = useDragActive()
  const items = unplaced(state)
  const trayRef = useRef<HTMLDivElement | null>(null)
  // kidCollision, plus ONE rule this layout needs: a release with the finger INSIDE the tray is a child
  // putting the animal back, never a drop. The tray sits flush under the zones, so kidCollision's
  // rect-overlap fallback (generous at a zone's edge) otherwise scored that as a wrong answer — found by
  // the abort probe, 2026-12-19: a 150px animal released 20px into the tray overlapped the zone above.
  const collision: CollisionDetection = useCallback((args) => {
    const p = args.pointerCoordinates
    const tray = trayRef.current?.getBoundingClientRect()
    if (p && tray && p.y >= tray.top) return []
    return kidCollision(args)
  }, [])

  // THE one resolution path for both gestures: a drop moves the dragged item, a zone tap the SELECTED one.
  const move = (itemId: string | null, zoneId: string) => {
    const item = items.find((t) => t.id === itemId)
    if (!enabled || !item) return
    const zone = run.zones.find((z) => z.id === zoneId)
    if (!zone) return
    if (intercept?.(item, zone)) return
    const result = resolve(run, state, item.id, zoneId)
    if (result.verdict === 'ignored') return
    // Where it is NOW, so the placed copy flies from here rather than popping into the zone.
    if (result.verdict === 'correct') recordItemRect(item.id)
    onResolved(result, item, zone)
  }

  if (moveRef) moveRef.current = move

  const handleDragEnd = (e: DragEndEvent) => {
    clearActive()
    // A release in empty space is a change of mind: spring back, score nothing (kidCollision → []).
    if (!e.over) return
    const id = String(e.over.id)
    if (id.startsWith(ZONE_PREFIX)) move(String(e.active.id).slice(ITEM_PREFIX.length), id.slice(ZONE_PREFIX.length))
  }

  // EVERY unplaced item is draggable (owner, 2026-12-19: no "waiting" animals).
  const where = (item: I) => placeOf?.(item) ?? null
  const nodeOf = (item: I) => (
    <DraggableItem
      key={item.id}
      id={`${ITEM_PREFIX}${item.id}`}
      inline
      fill={where(item) !== null}
      disabled={!enabled}
      lift={{ scale: 1.1, rotate: 4 }}
      onActivate={onItemTap ? () => onItemTap(item) : undefined}
    >
      <Box data-sort-item={item.id} sx={where(item) !== null ? { width: '100%', height: '100%' } : undefined}>{renderItem(item, { selected: selectedId === item.id, lifted: activeId === `${ITEM_PREFIX}${item.id}`, riding: where(item) !== null })}</Box>
    </DraggableItem>
  )
  const nodes = items.filter((item) => where(item) === null).map(nodeOf)
  const ridersOf = (zoneId: string) => items.filter((item) => where(item) === zoneId).map(nodeOf)

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={(e) => {
        setActiveId(String(e.active.id))
        const picked = items.find((t) => `${ITEM_PREFIX}${t.id}` === String(e.active.id))
        if (picked) onPickUp?.(picked)
      }}
      onDragOver={onDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={clearActive}
    >
      <Box ref={zonesRef} sx={{ display: 'flex', flex: '1 1 auto', minHeight: 0, ...zonesSx }}>
        {run.zones.map((zone) => (
          <Box key={zone.id} sx={{ flex: '1 1 0', minWidth: 0, position: 'relative', display: 'flex' }}>
            <DroppableZone
              id={`${ZONE_PREFIX}${zone.id}`}
              overColor="transparent"
              onActivate={() => {
                onZonePress?.(zone)
                if (selectedId) move(selectedId, zone.id)
                else onZoneTap?.(zone)
              }}
              style={{ flex: 1, position: 'relative', display: 'flex' }}
            >
              {renderZone(zone, { over: overId === `${ZONE_PREFIX}${zone.id}`, items: ridersOf(zone.id) })}
            </DroppableZone>
          </Box>
        ))}
      </Box>
      <Box ref={trayRef} sx={{ flex: '0 0 auto', display: 'flex', flexDirection: 'column' }}>{renderTray(nodes)}</Box>
    </DndContext>
  )
}

export default SortBoard
