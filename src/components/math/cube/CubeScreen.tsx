import React from 'react'
import { Box, useMediaQuery } from '@mui/material'
import { Volume2 } from 'lucide-react'
import GameShell from '../../common/GameShell'
import Mascot from '../../common/Mascot'
import { MASCOT_CORNER_SIZE } from '../../common/mascotCorner'
import TactilePill from '../../common/TactilePill'
import { getCategoryTheme } from '../../../config/categoryThemes'
import CubeRoom from './CubeRoom'
import { useTransitionNav } from '../../../hooks/useTransitionNav'
import { relLuminance } from '../../../theme/tokens/helpers'
import { PHONE_ANY, PHONE_LANDSCAPE } from '../../../theme/phoneMedia'

// The frame every part of Professorterning stands in: the cube takes the whole body, and its few controls
// stand beside it (landscape) or under it (portrait) in room RESERVED for them, so nothing moves when a
// button comes or goes. Back goes to the choice screen, through the transition system.

export const CUBE_ROUTE = '/math/terning'

export interface CubeScreenProps {
  title: string
  celebration?: React.ComponentProps<typeof GameShell>['celebration']
  guideReaction?: React.ComponentProps<typeof GameShell>['guideReaction']
  /** One step back inside the part (a lesson → the path); default the choice screen. */
  onBack?: () => void
  /** A row above the cube (the lesson's three steps). */
  above?: React.ReactNode
  controls?: React.ReactNode
  /** No cube and no controls: the children have the whole body (the path). */
  whole?: boolean
  /** The camera's picture: as large as it gets. Lying down, the controls stand beside what is above, not beside the picture. */
  picture?: boolean
  children: React.ReactNode
}

export const CubeScreen: React.FC<CubeScreenProps> = ({ title, celebration, guideReaction, onBack, above, controls, whole, picture, children }) => {
  const { goBack } = useTransitionNav()
  return (
    <GameShell
      categoryId="math"
      title={title}
      dense
      inlineTitle
      guide={false}
      lightScene
      celebration={celebration}
      guideReaction={guideReaction}
      onBackWithin={onBack ?? (() => goBack(CUBE_ROUTE))}
    >
      <CubeRoom near={!whole} />
      {whole ? children : <Box
        data-cube-screen
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gap: 'clamp(4px, 1.4vmin, 14px)',
          gridTemplateAreas: '"above" "stage" "controls"',
          gridTemplateColumns: 'minmax(0, 1fr)',
          gridTemplateRows: 'auto minmax(0, 1fr) auto',
          pb: 'max(env(safe-area-inset-bottom), 6px)',
          // The room taken on the right only: a picture in the stage steps half of it over, to the middle of the SCREEN.
          '--cube-side': '0px',
          '@media (orientation: landscape)': {
            '--cube-side': 'calc(clamp(148px, 19vw, 230px) + clamp(4px, 1.4vmin, 14px))',
            gridTemplateAreas: '"above above" "stage controls"',
            gridTemplateColumns: 'minmax(0, 1fr) clamp(148px, 19vw, 230px)',
            gridTemplateRows: 'auto minmax(0, 1fr)',
            ...(picture && { '--cube-side': '0px', gridTemplateAreas: '". above controls" "stage stage stage"', gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)' }),
          },
        }}
      >
        <Box sx={{ gridArea: 'above', display: 'flex', justifyContent: 'center' }}>{above}</Box>
        <Box data-cube-place sx={{ gridArea: 'stage', position: 'relative', minHeight: 0, minWidth: 0 }}>{children}</Box>
        <Box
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
            ...(picture ? { '@media (orientation: landscape)': { flexWrap: 'nowrap', justifyContent: 'flex-start', minHeight: 0 } } : {
              '@media (orientation: landscape)': { flexDirection: 'column', flexWrap: 'nowrap', alignItems: 'stretch', minHeight: 0 },
              // The companion stands under the buttons, in room of its own.
              '@media (orientation: landscape) and (min-height: 481px)': { pb: `${MASCOT_CORNER_SIZE.md}px` },
            }),
          }}
        >
          {controls}
        </Box>
        <Companion inStage={picture} />
      </Box>}
    </GameShell>
  )
}

/**
 * The world's own mascot keeps the child company and cheers with them. In landscape it stands under the
 * buttons (room reserved above); in portrait in the stage's lower corner, which the cube, a hexagon on
 * screen, never reaches. Phones: the cube first.
 */
const Companion: React.FC<{ inStage?: boolean }> = ({ inStage }) => {
  const landscape = useMediaQuery('(orientation: landscape)')
  if (useMediaQuery(PHONE_ANY.replace('@media ', ''))) return null
  return (
    <Box data-cube-companion sx={{ gridArea: landscape && !inStage ? 'controls' : 'stage', alignSelf: 'end', justifySelf: landscape ? 'end' : 'start', position: 'relative', width: MASCOT_CORNER_SIZE, height: MASCOT_CORNER_SIZE, pointerEvents: 'none' }}>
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
