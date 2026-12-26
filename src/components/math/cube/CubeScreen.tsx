import React from 'react'
import { Box } from '@mui/material'
import GameShell from '../../common/GameShell'
import TactilePill from '../../common/TactilePill'
import { getCategoryTheme } from '../../../config/categoryThemes'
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
  children: React.ReactNode
}

export const CubeScreen: React.FC<CubeScreenProps> = ({ title, celebration, guideReaction, onBack, above, controls, whole, children }) => {
  const { goBack } = useTransitionNav()
  return (
    <GameShell
      categoryId="math"
      title={title}
      dense
      inlineTitle
      guide={false}
      celebration={celebration}
      guideReaction={guideReaction}
      onBackWithin={onBack ?? (() => goBack(CUBE_ROUTE))}
    >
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
          '@media (orientation: landscape)': {
            gridTemplateAreas: '"above above" "stage controls"',
            gridTemplateColumns: 'minmax(0, 1fr) clamp(148px, 19vw, 230px)',
            gridTemplateRows: 'auto minmax(0, 1fr)',
          },
        }}
      >
        <Box sx={{ gridArea: 'above', display: 'flex', justifyContent: 'center' }}>{above}</Box>
        <Box sx={{ gridArea: 'stage', position: 'relative', minHeight: 0, minWidth: 0 }}>{children}</Box>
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
            '@media (orientation: landscape)': { flexDirection: 'column', flexWrap: 'nowrap', alignItems: 'stretch', minHeight: 0 },
            [PHONE_LANDSCAPE]: { gap: '6px' },
          }}
        >
          {controls}
        </Box>
      </Box>}
    </GameShell>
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

/** A pill with a picture and its Danish name — the "Hør igen" family. */
export const CubeButton: React.FC<CubeButtonProps> = ({ label, icon, onPress, disabled, strong, dataId }) => {
  const theme = getCategoryTheme('math')
  const fill = strong ? theme.accentColor : theme.tileSurface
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
          color: disabled ? undefined : ink,
          minHeight: 56,
          px: 2.25,
          fontSize: '1.05rem',
          fontWeight: 700,
          whiteSpace: 'nowrap',
          [PHONE_ANY]: { minHeight: 44, px: 1.5, fontSize: '0.92rem' },
        }}
      >
        <Box component="span" sx={{ display: 'inline-flex' }}>{icon}</Box>
        {label}
      </TactilePill>
    </Box>
  )
}
