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
import { activeItem, resolve, type ResolveResult, type SortItem, type SortRun, type SortState, type SortZone } from './sortModel'

export interface SortBoardProps<I extends SortItem> {
  run: SortRun<I>
  state: SortState<I>
  /** False while the board isn't answerable (before ready, during a come-alive dwell, mid tray swap). */
  enabled: boolean
  onResolved: (result: ResolveResult<I>, item: I, zone: SortZone) => void
  onPickUp?: (item: I) => void
  /** A tap on the ACTIVE item (it repeats its name in Hvor bor dyret?). */
  onItemTap?: (item: I) => void
  renderZone: (zone: SortZone, ctx: { over: boolean }) => React.ReactNode
  renderItem: (item: I, ctx: { active: boolean; lifted: boolean }) => React.ReactNode
  /** The zones container's layout (a flex row by default; Hvor bor dyret? makes it a card grid). */
  zonesSx?: object
  /** The zones container, for a game that sizes its layout from the room it actually has. */
  zonesRef?: React.Ref<HTMLDivElement>
  /** The tray, given the rendered active item and the waiting items. */
  renderTray: (active: React.ReactNode | null, waiting: React.ReactNode[]) => React.ReactNode
}

const ZONE_PREFIX = 'zone:'

export function SortBoard<I extends SortItem>(props: SortBoardProps<I>) {
  const { run, state, enabled, onResolved, onPickUp, onItemTap, renderZone, renderItem, zonesSx, zonesRef, renderTray } = props
  const sensors = useDragOnlySensors()
  const { activeId, overId, setActiveId, onDragOver, clearActive } = useDragActive()
  const current = activeItem(state)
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

  // THE one resolution path for both gestures.
  const move = (zoneId: string) => {
    if (!enabled || !current) return
    const zone = run.zones.find((z) => z.id === zoneId)
    if (!zone) return
    const result = resolve(run, state, current.id, zoneId)
    if (result.verdict === 'ignored') return
    onResolved(result, current, zone)
  }

  const handleDragEnd = (e: DragEndEvent) => {
    clearActive()
    // A release in empty space is a change of mind: spring back, score nothing (kidCollision → []).
    if (!e.over) return
    const id = String(e.over.id)
    if (id.startsWith(ZONE_PREFIX)) move(id.slice(ZONE_PREFIX.length))
  }

  const waiting = state.tray
    .map((item, i) => ({ item, i }))
    .filter(({ i }) => i > state.active)
    .map(({ item }) => <Box key={item.id} data-sort-waiting={item.id}>{renderItem(item, { active: false, lifted: false })}</Box>)

  const activeNode = current ? (
    <DraggableItem
      key={current.id}
      id={`item:${current.id}`}
      inline
      disabled={!enabled}
      lift={{ scale: 1.1, rotate: 4 }}
      onActivate={onItemTap ? () => onItemTap(current) : undefined}
    >
      <Box data-sort-active={current.id}>{renderItem(current, { active: true, lifted: activeId === `item:${current.id}` })}</Box>
    </DraggableItem>
  ) : null

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={(e) => {
        setActiveId(String(e.active.id))
        if (current) onPickUp?.(current)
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
              onActivate={() => move(zone.id)}
              style={{ flex: 1, position: 'relative', display: 'flex' }}
            >
              {renderZone(zone, { over: overId === `${ZONE_PREFIX}${zone.id}` })}
            </DroppableZone>
          </Box>
        ))}
      </Box>
      <Box ref={trayRef} sx={{ flex: '0 0 auto', display: 'flex', flexDirection: 'column' }}>{renderTray(activeNode, waiting)}</Box>
    </DndContext>
  )
}

export default SortBoard
