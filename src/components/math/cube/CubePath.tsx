import React, { useMemo } from 'react'
import { Box, ButtonBase, Typography } from '@mui/material'
import { LESSON_WORDS } from '../../../config/cube/cubePhrases'
import { getCategoryTheme } from '../../../config/categoryThemes'
import { useReducedMotion } from '../../../hooks/useReducedMotion'
import { boxSoftShadow } from '../../../theme/depth'
import { hintPulse } from '../../../theme/idleMotion'
import { PHONE_ANY, PHONE_LANDSCAPE } from '../../../theme/phoneMedia'
import CubeThumb from './CubeThumb'
import { FACELETS, SOLVED, scrambleTurns, turnAll, type CubeState, type Hold } from './cubeModel'
import { fadedIn, type Lesson } from './lessons'
import { solveStage, type Stage } from './methodSolver'
import { seededRng } from './seededRng'

// The lesson path (cube PRD D5): every lesson is a picture of what it ends with. The next one glows;
// nothing is locked, and nothing is ticked off.

const HOLD_WHITE: Hold = { up: 'U', front: 'F' }
const HOLD_YELLOW: Hold = { up: 'D', front: 'F' }

const NOT_MIDDLES: ReadonlySet<number> = new Set(FACELETS.filter((f) => f.index % 9 !== 4).map((f) => f.index))

interface Picture { state: CubeState; hold: Hold; faded: ReadonlySet<number> | null }

/** The goal of each lesson, made by the method itself from one mixed cube. */
function pictures(lessons: readonly Lesson[]): Picture[] {
  const goals: CubeState[] = []
  let state = turnAll(SOLVED, scrambleTurns(20, seededRng(12)))
  for (let s = 1; s <= 8; s++) {
    state = turnAll(state, solveStage(state, s as Stage).flatMap((x) => x.turns))
    goals.push(state)
  }
  return lessons.map((l): Picture => {
    if (l.stage) {
      const goal = goals[l.stage - 1]
      const whiteUp = l.stage === 2 || l.stage === 3 || l.stage === 8
      return { state: goal, hold: whiteUp ? HOLD_WHITE : HOLD_YELLOW, faded: fadedIn(goal, l.stage) }
    }
    const turns = l.kind === 'know' ? [] : (['R', 'U', 'F'] as const).slice(0, l.puzzle! + 1)
    // The first is about the middles, so they alone are lit.
    return { state: turnAll(SOLVED, [...turns]), hold: HOLD_WHITE, faded: l.kind === 'know' ? NOT_MIDDLES : null }
  })
}

export const CubePath: React.FC<{ lessons: readonly Lesson[]; next: string | null; onOpen: (l: Lesson) => void }> = ({ lessons, next, onOpen }) => {
  const theme = getCategoryTheme('math')
  const reduce = useReducedMotion()
  const art = useMemo(() => pictures(lessons), [lessons])
  const n = lessons.length
  const wide = Math.ceil(n / Math.ceil(n / 4)), tall = n > 8 ? 3 : 2
  const glow = hintPulse(reduce)
  const grid = (cols: number) => {
    const rows = Math.ceil(n / cols)
    return { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`, maxWidth: `min(100%, calc(${cols} * 250px))`, maxHeight: `calc(${rows} * 250px)` }
  }
  return (
    <Box data-cube-path sx={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pb: 'max(env(safe-area-inset-bottom), 8px)' }}>
      <Box
        sx={{
          width: '100%', height: '100%', display: 'grid', gap: 'clamp(8px, 2vmin, 20px)',
          ...grid(tall),
          '@media (orientation: landscape)': grid(wide),
        }}
      >
        {lessons.map((l, i) => {
          const isNext = l.id === next
          return (
            <Box key={l.id} {...(isNext ? glow.props : {})} sx={[{ minWidth: 0, minHeight: 0, display: 'flex' }, isNext ? glow.sx : {}]}>
              <ButtonBase
                data-cube-lesson={l.id}
                data-cube-next={isNext || undefined}
                onClick={() => onOpen(l)}
                aria-label={LESSON_WORDS[l.id].title}
                sx={{
                  flex: 1, minWidth: 0, minHeight: 0, flexDirection: 'column', gap: 0.5,
                  p: 'clamp(4px, 1.2vmin, 12px)', borderRadius: '20px',
                  border: `${isNext ? 5 : 2}px solid ${isNext ? theme.accentColor : theme.borderColor}`,
                  background: `${theme.tileSurface}, #FFFFFF`, color: theme.onTileColor, boxShadow: boxSoftShadow(isNext ? 1.6 : 0.8),
                  transition: 'transform 0.12s cubic-bezier(0.22,1,0.36,1)', '&:active': { transform: 'scale(0.97)' },
                }}
              >
                <Box sx={{ flex: '1 1 0', width: '100%', minHeight: 0, position: 'relative' }}>
                  <Box sx={{ position: 'absolute', inset: 0 }}><CubeThumb state={art[i].state} hold={art[i].hold} dimmed={art[i].faded} /></Box>
                </Box>
                <Typography sx={{ fontWeight: 700, fontSize: 'clamp(0.8rem, 2.3vmin, 1.15rem)', lineHeight: 1.1, textAlign: 'center', [PHONE_ANY]: { fontSize: 'clamp(0.8rem, 3.6vw, 0.92rem)' }, [PHONE_LANDSCAPE]: { fontSize: '0.8rem' } }}>
                  {LESSON_WORDS[l.id].title}
                </Typography>
              </ButtonBase>
            </Box>
          )
        })}
      </Box>
    </Box>
  )
}

export default CubePath
