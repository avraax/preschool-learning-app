import React from 'react'
import { GraduationCap, Puzzle } from 'lucide-react'
import { Box, ButtonBase } from '@mui/material'
import { getCategoryTheme } from '../../../config/categoryThemes'
import { PHONE_ANY } from '../../../theme/phoneMedia'

export type CubeMode = 'learn' | 'solve'

const MODES = [{ id: 'learn', label: 'Lær', Icon: GraduationCap }, { id: 'solve', label: 'Løs', Icon: Puzzle }] as const

/** Learn it, or have it solved together (PRD 02 D3): always at the top, and the cube stays the one it is. */
const ModeSwitch: React.FC<{ mode: CubeMode; onMode: (mode: CubeMode) => void }> = ({ mode, onMode }) => {
  const theme = getCategoryTheme('math')
  return (
    <Box data-cube-mode={mode} role="group" aria-label="Lær eller Løs" sx={{ display: 'flex', p: '3px', borderRadius: '999px', background: `${theme.tileSurface}, #FFFFFF`, color: theme.onTileColor }}>
      {MODES.map(({ id, label, Icon }) => (
        <ButtonBase
          key={id}
          data-cube-to={id}
          aria-pressed={mode === id}
          onClick={() => onMode(id)}
          sx={{
            minWidth: 88, minHeight: 46, px: 1.75, gap: '7px', borderRadius: '999px', fontFamily: 'inherit', fontWeight: 700, fontSize: '1.05rem', whiteSpace: 'nowrap',
            // The one that is on is ringed and full; the other rests.
            border: `3px solid ${mode === id ? theme.accentColor : 'transparent'}`,
            background: mode === id ? `color-mix(in srgb, ${theme.accentColor} 22%, #FFFFFF)` : 'transparent',
            opacity: mode === id ? 1 : 0.72,
            [PHONE_ANY]: { minWidth: 68, minHeight: 44, px: 1, gap: '5px', fontSize: '0.92rem' },
          }}
        >
          <Icon size={20} />
          {label}
        </ButtonBase>
      ))}
    </Box>
  )
}

export default ModeSwitch
