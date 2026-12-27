import React from 'react'
import { Box } from '@mui/material'
import { CUBE_COLORS, CUBE_LOOK, type Face } from '../../../config/cube/cubeColors'
import { getCategoryTheme } from '../../../config/categoryThemes'
import type { Light, SideSample } from './scan/facelets'
import { ASK_ORDER } from './scan/scanSession'

/** As the camera saw it, so the child knows their own cube again; a side that was in the shade is lifted out of it. */
const asSeen = (l: Light, side: SideSample) => `rgb(${l.map((v) => Math.round(255 * Math.min(1, (v * 0.9) / Math.max(0.05, ...side.flat())) ** (1 / 2.2))).join(' ')})`

/** The six sides by the colour in the middle: grey until shown, then as they looked in the mirror under them. One asked for by name is ringed. */
const CubeSides: React.FC<{ sides: readonly SideSample[]; names: readonly Face[]; asked: Face | null }> = ({ sides, names, asked }) => {
  const theme = getCategoryTheme('math')
  return (
    <Box data-cube-taken={sides.length} data-cube-wanted={asked ?? undefined} sx={{ display: 'flex', gap: '6px', p: '5px 8px', borderRadius: '18px', background: `${theme.tileSurface}, #FFFFFF` }}>
      {ASK_ORDER.map((f) => {
        const side = sides[names.indexOf(f)]
        return (
          <Box key={f} data-cube-shown={side ? f : undefined} sx={{ p: '3px', borderRadius: '12px', border: `3px solid ${asked === f ? CUBE_LOOK.arrow : 'transparent'}` }}>
            <Box sx={{ width: 'clamp(28px, 6vmin, 44px)', aspectRatio: '1', p: '2px', gap: '2px', borderRadius: '7px', background: CUBE_LOOK.body, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)' }}>
              {Array.from({ length: 9 }, (_, i) => (
                <Box key={i} sx={{ borderRadius: '2px', background: i === 4 ? CUBE_COLORS[f].hex : side ? asSeen(side[i - (i % 3) * 2 + 2], side) : CUBE_LOOK.unknown, opacity: side || i === 4 ? 1 : 0.45 }} />
              ))}
            </Box>
          </Box>
        )
      })}
    </Box>
  )
}

export default CubeSides
