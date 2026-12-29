import React from 'react'
import { Box, useMediaQuery } from '@mui/material'
import { Volume2 } from 'lucide-react'
import GameShell from '../../common/GameShell'
import Mascot from '../../common/Mascot'
import { MASCOT_CORNER_SIZE } from '../../common/mascotCorner'
import TactilePill from '../../common/TactilePill'
import { CUBE_TITLE } from '../../../config/cube/cubePhrases'
import { getCategoryTheme } from '../../../config/categoryThemes'
import CubeRoom from './CubeRoom'
import { useTransitionNav } from '../../../hooks/useTransitionNav'
import { relLuminance } from '../../../theme/tokens/helpers'
import { PHONE_ANY, PHONE_LANDSCAPE } from '../../../theme/phoneMedia'

// The frame Professorterning stands in: the camera's picture as large as it gets, and what is above it with the few
// controls beside (lying down) or under it (upright), in room RESERVED for them, so nothing moves when a button comes
// or goes. Without either, a card has the whole body. Back goes to the Tal menu, through the transition system.

export interface CubeScreenProps {
  celebration?: React.ComponentProps<typeof GameShell>['celebration']
  guideReaction?: React.ComponentProps<typeof GameShell>['guideReaction']
  /** Lær or Løs. */
  mode?: React.ReactNode
  /** A row above the picture. */
  above?: React.ReactNode
  controls?: React.ReactNode
  children: React.ReactNode
}

export const CubeScreen: React.FC<CubeScreenProps> = ({ celebration, guideReaction, mode, above, controls, children }) => {
  const { goBack } = useTransitionNav()
  return (
    <GameShell
      categoryId="math"
      title={CUBE_TITLE}
      dense
      inlineTitle
      guide={false}
      lightScene
      celebration={celebration}
      guideReaction={guideReaction}
      onBackWithin={() => goBack('/math')}
    >
      <CubeRoom />
      <Box
        data-cube-screen
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gap: 'clamp(4px, 1.4vmin, 14px)',
          gridTemplateAreas: '"mode" "above" "stage" "controls"',
          gridTemplateColumns: 'minmax(0, 1fr)',
          gridTemplateRows: 'auto auto minmax(0, 1fr) auto',
          pb: 'max(env(safe-area-inset-bottom), 6px)',
          '@media (orientation: landscape)': {
            gridTemplateAreas: '"mode above controls" "stage stage stage"',
            gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
            gridTemplateRows: 'auto minmax(0, 1fr)',
          },
        }}
      >
        {mode && <Box sx={{ gridArea: 'mode', display: 'flex', alignItems: 'center', justifyContent: 'center', '@media (orientation: landscape)': { justifyContent: 'flex-end' } }}>{mode}</Box>}
        {above && <Box sx={{ gridArea: 'above', display: 'flex', justifyContent: 'center' }}>{above}</Box>}
        <Box data-cube-place sx={{ gridArea: 'stage', position: 'relative', minHeight: 0, minWidth: 0 }}>{children}</Box>
        {controls && <Box
          data-cube-controls
          sx={{
            gridArea: 'controls',
            display: 'flex',
            flexWrap: 'wrap',
            alignContent: 'center',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 'clamp(8px, 1.8vmin, 16px)',
            minHeight: 60,
            [PHONE_LANDSCAPE]: { gap: '6px' },
            '@media (orientation: landscape)': { flexWrap: 'nowrap', justifyContent: 'flex-start', minHeight: 0 },
          }}
        >
          {controls}
        </Box>}
        <Companion />
      </Box>
    </GameShell>
  )
}

/**
 * The world's own mascot keeps the child company and cheers with them, in the lower corner of the picture. Phones: the
 * cube first.
 */
const Companion: React.FC = () => {
  const landscape = useMediaQuery('(orientation: landscape)')
  if (useMediaQuery(PHONE_ANY.replace('@media ', ''))) return null
  return (
    <Box data-cube-companion sx={{ gridArea: 'stage', alignSelf: 'end', justifySelf: landscape ? 'end' : 'start', position: 'relative', width: MASCOT_CORNER_SIZE, height: MASCOT_CORNER_SIZE, pointerEvents: 'none' }}>
      <Mascot bubbleToward={landscape ? 'left' : 'right'} sx={{ position: 'absolute', left: 0, bottom: 0 }} />
    </Box>
  )
}

export interface CubeButtonProps {
  label: string
  icon: React.ReactNode
  onPress: () => void
  disabled?: boolean
  /** The one to press next. */
  strong?: boolean
  dataId?: string
}

const LONG_NAME = 12

/** "Hør igen", quiet beside the one to press next: two strong buttons are no signpost. */
export const HearAgain: React.FC<{ onPress: () => void; disabled?: boolean }> = (p) => (
  <CubeButton dataId="repeat" label="Hør igen" icon={<Volume2 size={24} />} {...p} />
)

/** A pill with a picture and its Danish name — the "Hør igen" family. */
export const CubeButton: React.FC<CubeButtonProps> = ({ label, icon, onPress, disabled, strong, dataId }) => {
  const theme = getCategoryTheme('math')
  // The tile surface is partly see-through, and the room behind is not calm.
  const fill = strong ? theme.accentColor : `${theme.tileSurface}, #FFFFFF`
  const ink = strong ? (relLuminance(theme.accentColor) > 0.5 ? theme.onTileColor : '#FFFFFF') : theme.onTileColor
  return (
    <Box data-cube-control={dataId} sx={{ display: 'flex' }}>
      <TactilePill
        accent={fill}
        onClick={onPress}
        disabled={disabled}
        ariaLabel={label}
        sx={{
          flex: 1,
          color: ink,
          // Resting, it lies flat with its words faded: a grey slab would look like something to press. Never
          // see-through, or the plant behind stands in the word.
          ...(disabled ? { color: theme.onTileColor, background: `${theme.tileSurface}, #FFFFFF`, opacity: 1, '& > span': { opacity: 0.4 } } : {}),
          minHeight: 56,
          px: 2.25,
          fontSize: '1.05rem',
          fontWeight: 700,
          // A long name takes two lines where the column is narrow.
          whiteSpace: label.length > LONG_NAME ? 'normal' : 'nowrap',
          lineHeight: 1.15,
          [PHONE_ANY]: { minHeight: 44, px: 1.5, fontSize: '0.92rem' },
        }}
      >
        <Box component="span" sx={{ display: 'inline-flex' }}>{icon}</Box>
        <span>{label}</span>
      </TactilePill>
    </Box>
  )
}
