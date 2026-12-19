// A wrapper layer that plays the tap feedback (`tapBounceMotion.ts`) each time `pulse` changes — for a
// tap whose handler cannot reach the element (a render prop, a dnd-kit activation).
import React, { useEffect, useRef } from 'react'
import { Box, type SxProps, type Theme } from '@mui/material'
import { playTapBounce, type TapBounceKind } from './tapBounceMotion'

export interface TapBounceProps {
  /** Bump to play once (0 = never played). A changed value plays; the same value does not. */
  pulse: number
  kind: TapBounceKind
  reduce: boolean
  sx?: SxProps<Theme>
  children: React.ReactNode
}

export const TapBounce: React.FC<TapBounceProps> = ({ pulse, kind, reduce, sx, children }) => {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (pulse > 0) playTapBounce(ref.current, kind, reduce)
    // Only a NEW pulse plays; kind/reduce changing on their own must not replay the last tap.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pulse])
  return <Box ref={ref} sx={sx}>{children}</Box>
}

export default TapBounce
