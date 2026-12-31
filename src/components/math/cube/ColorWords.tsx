import React from 'react'
import { Box } from '@mui/material'
import { CUBE_COLORS } from '../../../config/cube/cubeColors'
import { colorParts } from './colorParts'

/** A line with a small sticker beside every colour it names: who cannot read yet sees which one is meant (Lær). */
const ColorWords: React.FC<{ text: string }> = ({ text }) => (
  <>
    {colorParts(text).map(({ word, color }, i) => (color ? (
      <Box key={i} component="span" sx={{ whiteSpace: 'nowrap' }}>
        <Box component="span" data-cube-swatch={color} aria-hidden sx={{ display: 'inline-block', width: '0.78em', height: '0.78em', mr: '0.22em', verticalAlign: '-0.06em', borderRadius: '0.2em', background: CUBE_COLORS[color].hex, boxShadow: '0 0 0 1.5px rgba(30, 16, 51, 0.38)' }} />
        {word}
      </Box>
    ) : word))}
  </>
)

export default ColorWords
