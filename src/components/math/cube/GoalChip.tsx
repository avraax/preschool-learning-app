import React from 'react'
import { ButtonBase, Typography } from '@mui/material'
import { CUBE_STEP_ART } from '../../../assets/games/cube'
import { getCategoryTheme } from '../../../config/categoryThemes'
import { stepOf, wordsOf } from './learnWords'
import type { Stage } from './methodSolver'

/**
 * What is being made just now, all the time it is worked on: when the card came up at the end the owner had not known that this was
 * the goal (2026-12-30). Pressed, it is told once more. A phone has room for the picture only.
 */
const GoalChip: React.FC<{ stage: Stage; onPress: () => void }> = ({ stage, onPress }) => {
  const theme = getCategoryTheme('math'), { title } = wordsOf(stage), size = 'calc(clamp(28px, 6vmin, 44px) + 16px)'
  return (
    <ButtonBase
      data-cube-goal={stepOf(stage)}
      aria-label={title}
      onClick={onPress}
      sx={{ minHeight: 44, minWidth: 44, p: '3px', gap: 1, borderRadius: '18px', background: `${theme.tileSurface}, #FFFFFF`, color: theme.onTileColor }}
    >
      <img src={CUBE_STEP_ART[stepOf(stage)]} alt="" draggable={false} style={{ display: 'block', width: size, height: size, objectFit: 'contain' }} />
      <Typography sx={{ display: 'none', '@media (min-width: 900px) and (min-height: 600px)': { display: 'block' }, pr: 1.5, fontWeight: 700, fontSize: 'clamp(1rem, 2.1vmin, 1.35rem)', whiteSpace: 'nowrap' }}>{title}</Typography>
    </ButtonBase>
  )
}

export default GoalChip
