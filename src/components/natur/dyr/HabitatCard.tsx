// One habitat as a FRAMED PICTURE CARD (owner, 2026-12-19 — chosen over a stitched panorama: six
// separate paintings never line up, so each is shown as its own complete little picture with gaps
// between). The card is the drop zone; the animals placed here sit inside it.
//
// The panels' outer 12% on each side are flat colour bands (the render's edge fade). The picture is
// drawn ZOOMED so only its central `1 - 2 × EDGE` of the width ever shows — the bands fall outside the
// frame at every card shape, with no re-render. Static: no idle loop on the scenery.
import React from 'react'
import { Box } from '@mui/material'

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
    sx={{
      position: 'relative',
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'flex-end',
      borderRadius: '22px',
      // The frame: a warm white mat with a soft drop shadow, so a card reads as a picture on the table.
      background: '#FFFDF6',
      p: '6px',
      boxShadow: over
        ? '0 0 0 4px rgba(255,255,255,0.9), 0 10px 26px rgba(60,40,10,0.28)'
        : '0 6px 18px rgba(60,40,10,0.18)',
      transition: 'box-shadow 0.2s ease',
      '@keyframes naturShake': {
        '0%, 100%': { transform: 'translateX(0)' },
        '20%, 60%': { transform: 'translateX(-6px)' },
        '40%, 80%': { transform: 'translateX(6px)' },
      },
      animation: shake && !reduce ? 'naturShake 0.42s ease-in-out' : 'none',
    }}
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
    {/* The hint glow (2nd miss): a warm ring on the frame + a soft inner wash, pulsing (CSS keyframes). */}
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        inset: 0,
        borderRadius: '22px',
        pointerEvents: 'none',
        boxShadow: glowing ? '0 0 0 5px rgba(255, 200, 40, 0.95), inset 0 0 36px rgba(255, 214, 64, 0.6)' : 'none',
        '@keyframes naturGlow': { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.55 } },
        animation: glowing && !reduce ? 'naturGlow 1.1s ease-in-out infinite' : 'none',
      }}
    />
    <Box sx={{ position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', flex: 1 }}>{children}</Box>
  </Box>
)

export default HabitatCard
