// One habitat as a FRAMED PICTURE CARD (owner, 2026-12-19 — chosen over a stitched panorama: six
// separate paintings never line up, so each is shown as its own complete little picture with gaps
// between). The card is the drop zone; the animals placed here sit inside it.
//
// The panels' outer 12% on each side are flat colour bands (the render's edge fade). The picture is
// drawn ZOOMED so only its central `1 - 2 × EDGE` of the width ever shows — the bands fall outside the
// frame at every card shape, with no re-render. Static: no idle loop on the scenery.
import React from 'react'
import { Box } from '@mui/material'
import { OVER_RING, shakeSx } from '../sort/zoneFeedback'
import { ZoneHint } from '../sort/ZoneHint'

/** The share of the panel's width at each side that is edge band, cropped away. */
const EDGE = 0.13

export interface HabitatCardProps {
  panel: string
  name: string
  glowing: boolean
  over: boolean
  shake: boolean
  reduce: boolean
  /** The cropped edge-band share (default the habitat panels' EDGE; 0 for art with no bands, e.g. PRD-02's season trees). */
  edge?: number
  children?: React.ReactNode
}

export const HabitatCard: React.FC<HabitatCardProps> = ({ panel, name, glowing, over, shake, reduce, edge = EDGE, children }) => (
  <Box
    data-habitat={name}
    data-glow={glowing ? 'on' : undefined}
    sx={[{
      position: 'relative',
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'flex-end',
      borderRadius: '22px',
      // The frame: a warm white mat with a soft drop shadow, so a card reads as a picture on the table.
      background: '#FFFDF6',
      p: '6px',
      boxShadow: over ? `${OVER_RING}, 0 10px 26px rgba(60,40,10,0.28)` : '0 6px 18px rgba(60,40,10,0.18)',
      transition: 'box-shadow 0.2s ease',
    }, shakeSx(shake, reduce)]}
  >
    <Box sx={{ position: 'absolute', inset: '6px', borderRadius: '16px', overflow: 'hidden', pointerEvents: 'none' }}>
      <Box
        component="img"
        src={panel}
        alt=""
        draggable={false}
        sx={{
          position: 'absolute',
          top: 0,
          height: '100%',
          left: `${(-edge / (1 - 2 * edge)) * 100}%`,
          width: `${(1 / (1 - 2 * edge)) * 100}%`,
          objectFit: 'cover',
          objectPosition: 'center 45%',
          userSelect: 'none',
        }}
      />
    </Box>
    {/* The hint (2nd miss): the shared gold ring, the same in every Natur game. */}
    <ZoneHint glowing={glowing} reduce={reduce} radius="22px" />
    <Box sx={{ position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', flex: 1 }}>{children}</Box>
  </Box>
)

export default HabitatCard
