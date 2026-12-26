import React, { useEffect, useRef, useState } from 'react'
import { Hand } from 'lucide-react'
import { Box } from '@mui/material'
import {
  AGAIN_LINE, CUBE_PARTS, NO_CAMERA_LINE, RESTART_LINE, SCAN_LINE, TILT_LINE, askLine, redoLine, wantLine,
} from '../../../config/cube/cubePhrases'
import { CUBE_COLORS, CUBE_LOOK, type Face } from '../../../config/cube/cubeColors'
import { getCategoryTheme } from '../../../config/categoryThemes'
import { sfx } from '../../../services/sfxClient'
import { cameraPlace } from './cameraPlace'
import CubeCameraView, { type SeenCube } from './CubeCameraView'
import { CubeButton, CubeScreen } from './CubeScreen'
import type { CubeState } from './cubeModel'
import type { Layout } from './scan/assemble'
import type { Light, Pixels, SideSample } from './scan/facelets'
import { ASK_ORDER, ScanSession, paletteOf, type ScanEvent } from './scan/scanSession'
import { useCubeLines, type CubeAudio } from './useCubeLines'

// Showing the real cube to the camera. The square asks for ONE side, by the colour in its middle; it lays
// itself on the cube, and each sticker lights up when it is certain. All nine: the side drops into its place
// above, and the square asks for the next. Any other side is welcome too. Both hands are busy, so nothing
// needs a tap. A side that did not work is simply shown again; nobody mends stickers after a scan.

export interface CubeScanProps {
  audio: CubeAudio
  intro?: string
  onKnown: (cube: CubeState, layout: Layout, palette: Readonly<Record<Face, Light>>) => void
  /** Go on by tapping it in. */
  onTap: (intro?: string) => void
  onBack: () => void
}

/** The tick stays on the side this long; then the square lets go of it and asks for the next. */
const TICK_MS = 1000
/** Nobody has shown a cube for this long: say again what to do. */
const QUIET_MS = 14000

const CubeScan: React.FC<CubeScanProps> = ({ audio, intro, onKnown, onTap, onBack }) => {
  const { say, sayAll, later, stop } = useCubeLines(audio)
  const [session] = useState(() => new ScanSession())
  const [seen, setSeen] = useState(() => ({ sides: [] as SideSample[], names: [] as Face[], wanted: session.wanted }))
  const ended = useRef(false)
  /** What to do now, said again after a silence. */
  const now = useRef(SCAN_LINE)
  const quiet = useRef(0)
  const doneAt = useRef(0)

  useEffect(() => {
    const t = later(() => sayAll([intro, now.current]), 200)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const tell = (line: string, first?: string) => { now.current = line; stop(); sayAll([first, line]) }
  const end = (fn: () => void) => { ended.current = true; stop(); later(fn, 500) }
  const onEvent = (e: ScanEvent) => {
    if (e.type === 'none') return
    if (e.type === 'tilt') { stop(); say(TILT_LINE); return }
    sfx.play(e.type === 'side' || e.type === 'known' || e.type === 'ask' ? 'correct' : 'tap')
    setSeen({ sides: [...session.sides], names: session.names, wanted: session.wanted })
    const next = session.wanted?.side ?? 'U'
    if (e.type === 'side') tell(wantLine(next))
    else if (e.type === 'again') tell(wantLine(next), AGAIN_LINE)
    else if (e.type === 'ask') tell(askLine(e.side, e.up))
    else if (e.type === 'redo') tell(redoLine(e.side))
    else if (e.type === 'restart') tell(SCAN_LINE, RESTART_LINE)
    else end(() => onKnown(e.cube, e.layout, paletteOf(session.sides)))
  }
  const onFrame = (px: Pixels, at: number): SeenCube | null => {
    if (ended.current) return null
    const e = session.feed(px, at)
    if (session.seen || !quiet.current) quiet.current = at
    if (at - quiet.current > QUIET_MS) { quiet.current = at; tell(now.current) }
    onEvent(e)
    const p = session.place
    if (!session.done) doneAt.current = 0
    else {
      doneAt.current ||= at
      // Still holding the side that is in: laid on it, the square looked busy with it (owner, 2026-12-26).
      if (at - doneAt.current > TICK_MS) return null
    }
    return p && { x: p.x / px.width, y: p.y / px.height, size: p.size / px.width, lit: session.lit, done: session.done }
  }

  return (
    <CubeScreen
      title={CUBE_PARTS.egen.title}
      onBack={onBack}
      above={<Sides {...seen} />}
      controls={<CubeButton dataId="tap" label="Tryk selv" icon={<Hand size={24} />} onPress={() => { audio.updateUserInteraction(); sfx.play('tap'); end(() => onTap()) }} />}
    >
      <Box sx={{ position: 'absolute', inset: 0, containerType: 'size', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Box sx={cameraPlace('min(100cqw, 100cqh, 640px)')}>
          <CubeCameraView onFrame={onFrame} wanted={seen.wanted} onProblem={() => { if (!ended.current) end(() => onTap(NO_CAMERA_LINE)) }} />
        </Box>
      </Box>
    </CubeScreen>
  )
}

/** As the camera saw it: the child knows their own cube again. */
const asSeen = (l: Light) => `rgb(${l.map((v) => Math.round(255 * Math.min(1, v * 1.15) ** (1 / 2.2))).join(' ')})`

/** The six sides by the colour in the middle: grey until shown, then as they looked in the mirror beside them. The one wanted now is ringed. */
const Sides: React.FC<{ sides: readonly SideSample[]; names: readonly Face[]; wanted: { side: Face } | null }> = ({ sides, names, wanted }) => {
  const theme = getCategoryTheme('math')
  return (
    <Box data-cube-taken={sides.length} data-cube-wanted={wanted?.side} sx={{ display: 'flex', gap: '6px', p: '5px 8px', borderRadius: '18px', background: `${theme.tileSurface}, #FFFFFF` }}>
      {ASK_ORDER.map((f) => {
        const side = sides[names.indexOf(f)]
        return (
          <Box key={f} data-cube-shown={side ? f : undefined} sx={{ p: '3px', borderRadius: '12px', border: `3px solid ${wanted?.side === f ? CUBE_LOOK.arrow : 'transparent'}` }}>
            <Box sx={{ width: 'clamp(32px, 6vmin, 44px)', aspectRatio: '1', p: '2px', gap: '2px', borderRadius: '7px', background: CUBE_LOOK.body, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)' }}>
              {Array.from({ length: 9 }, (_, i) => (
                <Box key={i} sx={{ borderRadius: '2px', background: i === 4 ? CUBE_COLORS[f].hex : side ? asSeen(side[i - (i % 3) * 2 + 2]) : CUBE_LOOK.unknown, opacity: side || i === 4 ? 1 : 0.45 }} />
              ))}
            </Box>
          </Box>
        )
      })}
    </Box>
  )
}

export default CubeScan
