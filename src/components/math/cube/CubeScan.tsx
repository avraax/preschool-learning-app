import React, { useEffect, useRef, useState } from 'react'
import { Hand } from 'lucide-react'
import { Box } from '@mui/material'
import { AGAIN_LINE, CUBE_PARTS, NEXT_SIDE_LINE, NO_CAMERA_LINE, SCAN_LINE, askLine } from '../../../config/cube/cubePhrases'
import { CUBE_LOOK, type Face } from '../../../config/cube/cubeColors'
import { getCategoryTheme } from '../../../config/categoryThemes'
import { sfx } from '../../../services/sfxClient'
import CubeCameraView from './CubeCameraView'
import { CubeButton, CubeScreen } from './CubeScreen'
import type { CubeState } from './cubeModel'
import { upFor, type Layout } from './scan/assemble'
import type { Light, Pixels, SideSample } from './scan/facelets'
import { ScanSession, paletteOf, type ScanEvent } from './scan/scanSession'
import { useCubeLines, type CubeAudio } from './useCubeLines'

// Showing the real cube to the camera: hold a side in the square until it clicks, then the next, in any
// order. Both hands are busy, so nothing needs a tap; "Tryk selv" is the way out when it will not work.

export interface CubeScanProps {
  audio: CubeAudio
  intro?: string
  onKnown: (cube: CubeState, layout: Layout, palette: Readonly<Record<Face, Light>>) => void
  /** Go on by tapping: with the best guess and what to look at, or with nothing. */
  onTap: (guess?: ScanGuess, intro?: string) => void
  /** Only this side is wanted, held as `askLine` says. True = it was the one. */
  only?: { side: Face; onSide: (sample: SideSample) => boolean }
}

export interface ScanGuess { painted: string; unsure: ReadonlySet<number>; sides: readonly SideSample[] }

/** Nobody has shown a cube for this long: say again what to do. */
const QUIET_MS = 14000

const CubeScan: React.FC<CubeScanProps> = ({ audio, intro, onKnown, onTap, only }) => {
  const { say, sayAll, later, stop } = useCubeLines(audio)
  const [session] = useState(() => new ScanSession())
  const single = useRef(session)
  const [count, setCount] = useState(0)
  const ended = useRef(false)
  /** What to do now, said again after a silence. */
  const now = useRef(only ? askLine(only.side, upFor(only.side)) : SCAN_LINE)
  const quiet = useRef(0)

  useEffect(() => {
    const t = later(() => sayAll([intro, now.current]), 200)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const tell = (line: string) => { now.current = line; stop(); say(line) }
  const end = (fn: () => void) => { ended.current = true; stop(); later(fn, 500) }
  const onEvent = (e: ScanEvent) => {
    if (e.type === 'none') return
    if (only) {
      const fits = only.onSide(single.current.sides[0])
      sfx.play(fits ? 'correct' : 'tap')
      if (fits) { ended.current = true; stop(); return }
      single.current = new ScanSession()
      tell(now.current)
      return
    }
    sfx.play(e.type === 'again' ? 'tap' : 'correct')
    setCount(session.sides.length)
    if (e.type === 'side') tell(NEXT_SIDE_LINE)
    else if (e.type === 'again') tell(AGAIN_LINE)
    else if (e.type === 'ask') tell(askLine(e.side, e.up))
    else if (e.type === 'known') end(() => onKnown(e.cube, e.layout, paletteOf(session.sides)))
    else end(() => onTap({ painted: e.painted, unsure: e.unsure, sides: session.sides }))
  }
  const onFrame = (px: Pixels, at: number): boolean => {
    if (ended.current) return false
    const s = single.current
    const e = s.feed(px, at)
    if (s.seen || !quiet.current) quiet.current = at
    if (at - quiet.current > QUIET_MS) { quiet.current = at; tell(now.current) }
    onEvent(e)
    return s.seen
  }

  return (
    <CubeScreen
      title={CUBE_PARTS.egen.title}
      above={only ? undefined : <Taken count={count} />}
      controls={<CubeButton dataId="tap" label="Tryk selv" icon={<Hand size={24} />} onPress={() => { audio.updateUserInteraction(); sfx.play('tap'); end(() => onTap()) }} />}
    >
      <Box sx={{ position: 'absolute', inset: 0, containerType: 'size', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Box sx={{ width: 'min(100cqw, 100cqh, 640px)' }}>
          <CubeCameraView onFrame={onFrame} onProblem={() => { if (!ended.current) end(() => onTap(undefined, NO_CAMERA_LINE)) }} />
        </Box>
      </Box>
    </CubeScreen>
  )
}

/** Six places, filled as the sides come in. */
const Taken: React.FC<{ count: number }> = ({ count }) => {
  const theme = getCategoryTheme('math')
  return (
    <Box data-cube-taken={count} sx={{ display: 'flex', gap: '10px', px: 2, py: 1, borderRadius: '999px', background: `${theme.tileSurface}, #FFFFFF` }}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Box key={i} sx={{ width: 24, height: 24, borderRadius: '7px', border: `3px solid ${i < count ? theme.accentColor : CUBE_LOOK.unknown}`, background: i < count ? theme.accentColor : 'transparent' }} />
      ))}
    </Box>
  )
}

export default CubeScan
