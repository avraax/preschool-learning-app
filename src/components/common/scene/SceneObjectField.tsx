import React from 'react'
import { Box, useMediaQuery } from '@mui/material'
import type { AmbientMotion, HomeAnchor } from '../../../theme/tokens/types'
import { PHONE_ANY } from '../../../theme/phoneMedia'
import SceneObject from './SceneObject'
import type { NewSparklesSize } from './NewSparkles'

// Shared "objects living in the world" layout (Liveliness PRD-05 W3/W4). Renders a set of
// tactile <SceneObject>s in one of two arrangements, and owns the single RESPONSIVE FALLBACK
// the PRD asks both home and the section menus to share:
//
//   • SEATED  — absolute per-theme anchors over the scene (home on iPad): objects rest on the
//               world's own features along a gentle arc, each phased/tilted individually.
//   • FLOW    — a centred, wrap-friendly band near the lower third (phones/portrait AND the
//               section-menu game tiles at every size): tactile objects on an implied ground
//               line, never a frosted-card grid.
//
// The switch: SEATED needs `anchors` AND a non-phone viewport. Phones, or callers with no
// anchors (section tiles), get FLOW. This keeps the "never a spreadsheet grid" rule in ONE place.

export interface SceneFieldItem {
  key: string
  art: string
  label: string
  accent: string
  onActivate: () => void
  rotate?: number
  isNew?: boolean               // "new in this release" glow (`newThisRelease.ts`)
  // Let the label wrap to TWO lines instead of ellipsising (Natur PRD-01 §4.4: "Natur og videnskab"
  // must never be cut on a phone). Opt-in, so every existing label renders exactly as before.
  labelWrap?: boolean
}

interface SceneObjectFieldProps {
  items: SceneFieldItem[]
  anchors?: HomeAnchor[]        // seated positions (index-aligned to items); absent → always flow
  frozen: boolean
  burstMotion: AmbientMotion
  attractKey?: string | null    // item.key currently doing the idle-attract wiggle
  float?: boolean               // dark world → floating shadow (objects hang in space, not grounded)
  flowSize?: string             // per-item width in flow mode
  // Horizontal gap in flow mode. Tighter when the caller has given part of the row away (the section
  // menus reserve a left column for the landmark) — the gap is what decides whether the widest
  // section still fits on one line instead of dropping a lone orphan tile onto a second.
  flowGapX?: string
  // Explicit ROW SIZES for flow mode (`balancedRows`, Category restructure PRD-01 D2). When given, each
  // row renders as its own centred, non-wrapping line, so a 9-tile door reads 5+4 rather than whatever a
  // greedy wrap leaves on its last line. Absent → today's single wrapping band.
  rows?: number[]
  newSize?: NewSparklesSize     // size of the "new" star cluster: 'door' on home, 'tile' (default) in menus
}

const SceneObjectField: React.FC<SceneObjectFieldProps> = ({
  items,
  anchors,
  frozen,
  burstMotion,
  attractKey = null,
  float = false,
  flowSize = 'clamp(72px, 12vh, 116px)',
  flowGapX = 'clamp(14px, 3vw, 40px)',
  rows,
  newSize = 'tile',
}) => {
  const isPhone = useMediaQuery(PHONE_ANY)
  const seated = !!anchors && anchors.length === items.length && !isPhone
  const shadow = float ? 'float' : 'contact'

  if (seated) {
    return (
      <>
        {items.map((item, i) => {
          const a = anchors![i]
          return (
            <SceneObject
              key={item.key}
              art={item.art}
              label={item.label}
              accent={item.accent}
              index={i}
              frozen={frozen}
              attract={attractKey === item.key}
              burstMotion={burstMotion}
              shadow={shadow}
              rotate={item.rotate ?? a.rotate ?? 0}
              onActivate={item.onActivate}
              isNew={item.isNew}
              newSize={newSize}
              labelWrap={item.labelWrap}
              size={`clamp(${Math.round(98 * a.scale)}px, ${(15 * a.scale).toFixed(1)}vh, ${Math.round(158 * a.scale)}px)`}
              sx={{
                position: 'absolute',
                left: `${a.xPct}%`,
                top: `${a.yPct}%`,
                transform: 'translate(-50%, -50%)',
                zIndex: 2,
              }}
            />
          )
        })}
      </>
    )
  }

  const renderObject = (item: SceneFieldItem, i: number) => (
    <SceneObject
      key={item.key}
      art={item.art}
      label={item.label}
      accent={item.accent}
      index={i}
      frozen={frozen}
      attract={attractKey === item.key}
      burstMotion={burstMotion}
      shadow={shadow}
      rotate={item.rotate ?? 0}
      onActivate={item.onActivate}
      isNew={item.isNew}
      newSize={newSize}
      labelWrap={item.labelWrap}
      size={flowSize}
    />
  )

  // FLOW in explicit rows — the door menus. The sizes sum to the item count by construction.
  if (rows && rows.reduce((a, b) => a + b, 0) === items.length) {
    let start = 0
    return (
      <Box
        data-bl-rows={rows.join('+')}
        sx={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'clamp(10px, 2.4vh, 26px)', px: 2 }}
      >
        {rows.map((size, r) => {
          const line = items.slice(start, start + size)
          const offset = start
          start += size
          return (
            <Box key={r} sx={{ display: 'flex', flexWrap: 'nowrap', justifyContent: 'center', alignItems: 'flex-end', columnGap: flowGapX }}>
              {line.map((item, j) => renderObject(item, offset + j))}
            </Box>
          )
        })}
      </Box>
    )
  }

  // FLOW — a centred wrap band. Used for phones/portrait home AND all section-menu tiles.
  return (
    <Box
      sx={{
        width: '100%',
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'flex-end',
        gap: `clamp(10px, 2.4vh, 26px) ${flowGapX}`,
        px: 2,
      }}
    >
      {items.map(renderObject)}
    </Box>
  )
}

export default SceneObjectField
