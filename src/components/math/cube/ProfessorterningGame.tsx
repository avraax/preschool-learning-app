import React, { useEffect, useRef } from 'react'
import { Box, ButtonBase, Typography, useMediaQuery } from '@mui/material'
import GameShell from '../../common/GameShell'
import { CUBE_PARTS, CUBE_TITLE, type CubePart } from '../../../config/cube/cubePhrases'
import { getCategoryTheme } from '../../../config/categoryThemes'
import { useSimplifiedAudioHook } from '../../../hooks/useSimplifiedAudio'
import { useTransitionNav } from '../../../hooks/useTransitionNav'
import { boxSoftShadow } from '../../../theme/depth'
import CubeThumb from './CubeThumb'
import { SOLVED, turnAll, type CubeState } from './cubeModel'

// The choice screen (cube PRD §1): picture cards, nothing locked. A part appears here when it ships —
// its route exists before its card does.

/** The pictures ARE the parts: one turn from done, all mixed up. */
const PICTURE: Record<CubePart, CubeState> = {
  laer: turnAll(SOLVED, ['U']),
  fri: turnAll(SOLVED, ['R', "U'", 'F', 'L2', 'D', 'B', "R'", 'U2', 'F', 'L']),
  egen: SOLVED,
}
const SHOWN_PARTS: readonly CubePart[] = ['laer', 'fri']

const ProfessorterningGame: React.FC = () => {
  const audio = useSimplifiedAudioHook({ componentId: 'ProfessorterningGame', autoInitialize: false })
  const { navigateWithTransition } = useTransitionNav()
  const theme = getCategoryTheme('math')
  const landscape = useMediaQuery('(orientation: landscape)')
  const welcomed = useRef(false)

  useEffect(() => {
    if (!audio.isAudioReady || welcomed.current) return
    welcomed.current = true
    void audio.playGameWelcome('cube').catch(() => {})
  }, [audio, audio.isAudioReady])

  const open = (part: CubePart) => {
    welcomed.current = true
    audio.updateUserInteraction()
    navigateWithTransition(CUBE_PARTS[part].route)
  }

  const n = SHOWN_PARTS.length
  return (
    <GameShell categoryId="math" title={CUBE_TITLE} guide={false} dense>
      <Box
        data-cube-choice
        sx={{
          flex: 1,
          minHeight: 0,
          containerType: 'size',
          display: 'flex',
          flexDirection: landscape ? 'row' : 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 'clamp(10px, 3vmin, 28px)',
          pb: 'env(safe-area-inset-bottom)',
        }}
      >
        {SHOWN_PARTS.map((part) => (
          <ButtonBase
            key={part}
            data-cube-part={part}
            aria-label={CUBE_PARTS[part].title}
            onClick={() => open(part)}
            sx={{
              flex: '0 1 auto',
              minWidth: 0,
              // Each card keeps its shape inside the room that is really there.
              ...(landscape
                ? { width: `min(calc((100cqw - ${n - 1} * 28px) / ${n}), 74cqh, 330px)`, aspectRatio: '4 / 5', maxHeight: '96cqh', flexDirection: 'column' }
                : { height: `min(calc((100cqh - ${n - 1} * 24px) / ${n}), 260px)`, width: 'min(96cqw, 460px)', flexDirection: 'row' }),
              gap: 1.5,
              p: 'clamp(8px, 2vmin, 18px)',
              borderRadius: '24px',
              border: `3px solid ${theme.borderColor}`,
              background: `${theme.tileSurface}, #FFFFFF`,
              color: theme.onTileColor,
              boxShadow: boxSoftShadow(1.3),
              transition: 'transform 0.12s cubic-bezier(0.22,1,0.36,1)',
              '&:active': { transform: 'scale(0.97)' },
            }}
          >
            <Box sx={{ flex: '1 1 0', minWidth: 0, minHeight: 0, height: landscape ? undefined : '100%', width: landscape ? '100%' : undefined, position: 'relative' }}>
              <Box sx={{ position: 'absolute', inset: 0 }}><CubeThumb state={PICTURE[part]} /></Box>
            </Box>
            <Typography
              sx={{ flex: landscape ? '0 0 auto' : '1 1 0', fontWeight: 700, fontSize: 'clamp(1rem, 3vmin, 1.45rem)', lineHeight: 1.15, textAlign: 'center' }}
            >
              {CUBE_PARTS[part].title}
            </Typography>
          </ButtonBase>
        ))}
      </Box>
    </GameShell>
  )
}

export default ProfessorterningGame
