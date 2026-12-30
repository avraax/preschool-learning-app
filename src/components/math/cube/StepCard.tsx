import React from 'react'
import { Box, Typography } from '@mui/material'
import { getCategoryTheme } from '../../../config/categoryThemes'
import { boxSoftShadow } from '../../../theme/depth'

// One picture, what it means, and what can be pressed: "you need a cube", a step that begins or is done, the whole cube.
// Lying down the words stand beside the picture, or a phone has no height left for it; upright they stand under it.
// It is a card of its own size in the middle of the room it is given (owner: a void is not to be filled).

export interface StepCardProps {
  /** More than one: a way, from the first to the last. */
  art: string | readonly string[]
  /** The line that is said, in writing. */
  words: string
  /** Under the words, for the adult. */
  note?: React.ReactNode
  /** The buttons. */
  children?: React.ReactNode
  /** Room is kept for the buttons while they are not there yet. */
  buttons?: number
  dataId: string
}

const StepCard: React.FC<StepCardProps> = ({ art, words, note, children, buttons = 0, dataId }) => {
  const theme = getCategoryTheme('math'), many = typeof art === 'string' ? null : art
  return (
    <Box data-cube-card={dataId} sx={{ position: 'absolute', inset: 0, containerType: 'size', display: 'grid', placeItems: 'center' }}>
      <Box
        data-cube-sheet
        sx={{
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexDirection: 'column', gap: 'clamp(8px, 2.4cqmin, 20px)',
          maxWidth: '96cqw', maxHeight: '100cqh', boxSizing: 'border-box',
          p: 'clamp(10px, 3cqmin, 28px)', borderRadius: '28px', border: `3px solid ${theme.borderColor}`,
          background: `${theme.tileSurface}, #FFFFFF`, color: theme.onTileColor, boxShadow: boxSoftShadow(1.3),
          '@container (orientation: landscape)': many ? {} : { flexDirection: 'row', gap: 'clamp(14px, 4cqmin, 40px)' },
        }}
      >
        {many ? (
          <Box sx={{ flex: 'none', display: 'flex', gap: 'clamp(6px, 2.4cqmin, 24px)' }}>
            {many.map((src) => <Box key={src} component="img" src={src} alt="" draggable={false} sx={{ display: 'block', objectFit: 'contain', width: 'min(26cqw, 50cqh, 240px)', height: 'min(26cqw, 50cqh, 240px)' }} />)}
          </Box>
        ) : <Box
          component="img" src={art as string} alt="" draggable={false}
          sx={{
            flex: 'none', display: 'block', objectFit: 'contain',
            width: 'min(76cqw, 46cqh, 380px)', height: 'min(76cqw, 46cqh, 380px)',
            '@container (orientation: landscape)': { width: 'min(38cqw, 74cqh, 400px)', height: 'min(38cqw, 74cqh, 400px)' },
          }}
        />}
        <Box sx={{ minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'clamp(8px, 2.4cqmin, 20px)', width: 'min(84cqw, 520px)', '@container (orientation: landscape)': { width: many ? 'min(84cqw, 640px)' : 'min(46cqw, 480px)' } }}>
          <Typography data-cube-words sx={{ fontWeight: 700, fontSize: 'clamp(1.05rem, 3.6cqmin, 1.95rem)', lineHeight: 1.3, textAlign: 'center', textWrap: 'balance' }}>{words}</Typography>
          {note}
          {(children || buttons > 0) && (
            <Box data-cube-choices sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 'clamp(8px, 2cqmin, 16px)', minHeight: 56 }}>{children}</Box>
          )}
        </Box>
      </Box>
    </Box>
  )
}

export default StepCard
