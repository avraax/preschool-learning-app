import React, { useEffect, useRef, useState } from 'react'
import { Hand } from 'lucide-react'
import { Box } from '@mui/material'
import {
  CUBE_PARTS, NO_CAMERA_LINE, PAIR_LINE, RESTART_LINE, SCAN_LINE, TILT_LINE, redoLine, wantLine,
} from '../../../config/cube/cubePhrases'
import { CUBE_COLORS, CUBE_LOOK, type Face } from '../../../config/cube/cubeColors'
import { getCategoryTheme } from '../../../config/categoryThemes'
import { sfx } from '../../../services/sfxClient'
import CubeMirror from './CubeMirror'
import { CubeButton, CubeScreen } from './CubeScreen'
import type { CubeState } from './cubeModel'
import type { Layout } from './scan/assemble'
import type { Shape } from './scan/cubeCamera'
import type { Light, SideSample } from './scan/facelets'
import { ASK_ORDER, ScanSession, type Grid, type ScanEvent } from './scan/scanSession'
import type { Blob } from './scan/stickerBlobs'
import { useCubeLines, type CubeAudio } from './useCubeLines'

// Showing the real cube to the camera: it is turned round, slowly, and every side that comes past is read, in any
// order and any way up. Its stickers light up as they become certain, and the side drops into its place above.
// Both hands are busy, so nothing needs a tap. Only when no new side comes is one asked for, by its middle.

export interface CubeScanProps {
  audio: CubeAudio
  intro?: string
  onKnown: (cube: CubeState, layout: Layout, palette: Readonly<Record<Face, Light>>) => void
  /** Go on by tapping it in. */
  onTap: (intro?: string) => void
  onBack: () => void
}

/** No new side for this long: ask for one of those still missing, and again after the longer time. */
const ASK_MS = 6000
const QUIET_MS = 14000
/** Said so often without an answer, nobody is there: it is quiet until a side is seen again after a while. */
const REMINDERS = 3
const AWAY_MS = 5000
/** One blurred picture must not make the marks blink. */
const HOLD_MS = 260

const CubeScan: React.FC<CubeScanProps> = ({ audio, intro, onKnown, onTap, onBack }) => {
  const { say, sayAll, later, stop } = useCubeLines(audio)
  const [session] = useState(() => new ScanSession())
  const [seen, setSeen] = useState(() => ({ sides: [] as SideSample[], names: [] as Face[] }))
  /** The side asked for by name, ringed above. */
  const [asked, setAsked] = useState<Face | null>(null)
  const ended = useRef(false)
  /** What helps now, said when it has been quiet; null = ask for a side. */
  const help = useRef<string | null>(SCAN_LINE)
  const quiet = useRef({ from: 0, wait: QUIET_MS, times: 0 })
  const drawn = useRef({ grid: null as Grid | null, at: 0 })

  useEffect(() => {
    const t = later(() => sayAll([intro, SCAN_LINE]), 200)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const tell = (...lines: string[]) => { stop(); sayAll(lines) }
  const end = (fn: () => void, ms: number) => { ended.current = true; stop(); later(fn, ms) }
  const onEvent = (e: ScanEvent, now: number) => {
    if (e.type === 'none') return
    quiet.current = { from: now, wait: e.type === 'side' ? ASK_MS : QUIET_MS, times: 0 }
    if (e.type === 'tilt') { stop(); say(TILT_LINE); return }
    sfx.play(e.type === 'redo' || e.type === 'restart' ? 'tap' : 'correct')
    setSeen({ sides: session.sides, names: session.names })
    setAsked(e.type === 'redo' ? e.side : null)
    help.current = e.type === 'ask' ? PAIR_LINE : e.type === 'restart' ? SCAN_LINE : null
    if (e.type === 'ask') tell(PAIR_LINE)
    else if (e.type === 'redo') tell(redoLine(e.side))
    else if (e.type === 'restart') tell(RESTART_LINE, SCAN_LINE)
    else if (e.type === 'known') end(() => onKnown(e.cube, e.layout, e.palette), 700)
    // A new side answers what was being said; its sound is enough.
    else stop()
  }
  const onLook = (spots: readonly Blob[], now: number, { width, height }: Shape): string => {
    if (!ended.current) {
      onEvent(session.follow(spots, width, height, now), now)
      const q = quiet.current
      q.from ||= now
      if (session.grid && now - drawn.current.at > AWAY_MS) q.times = 0
      if (!ended.current && now - q.from > q.wait && q.times < REMINDERS) {
        quiet.current = { from: now, wait: QUIET_MS, times: q.times + 1 }
        const side = session.wanted
        if (help.current || !side) tell(help.current ?? SCAN_LINE)
        else { setAsked(side); tell(wantLine(side)) }
      }
      if (session.grid) drawn.current = { grid: session.grid, at: now }
    }
    const { grid, at } = drawn.current
    return grid && (ended.current || now - at < HOLD_MS) ? marks(grid) : ''
  }

  return (
    <CubeScreen
      title={CUBE_PARTS.egen.title}
      onBack={onBack}
      above={<Sides {...seen} asked={asked} />}
      controls={<CubeButton dataId="tap" label="Tryk selv" icon={<Hand size={24} />} onPress={() => { audio.updateUserInteraction(); sfx.play('tap'); end(() => onTap(), 0) }} />}
    >
      <CubeMirror onLook={onLook} onProblem={() => { if (!ended.current) end(() => onTap(NO_CAMERA_LINE), 300) }} />
    </CubeScreen>
  )
}

/** A frame round each sticker that is found, filled in as it becomes certain; a tick when the side is in. */
function marks({ spots, along, down, lit, done }: Grid): string {
  const at = (x: number, y: number, i: number, j: number) => `${(x + along[0] * i + down[0] * j).toFixed(1)} ${(y + along[1] * i + down[1] * j).toFixed(1)}`
  const cell = ({ x, y }: { x: number; y: number }, r = 0.37, c = 0.12) =>
    `M${at(x, y, -r + c, -r)}L${at(x, y, r - c, -r)}Q${at(x, y, r, -r)} ${at(x, y, r, -r + c)}L${at(x, y, r, r - c)}Q${at(x, y, r, r)} ${at(x, y, r - c, r)}L${at(x, y, -r + c, r)}Q${at(x, y, -r, r)} ${at(x, y, -r, r - c)}L${at(x, y, -r, -r + c)}Q${at(x, y, -r, -r)} ${at(x, y, -r + c, -r)}Z`
  const frames = spots.map((s, i) => {
    const d = cell(s)
    return lit[i]
      ? `<path data-cube-lit d="${d}" fill="none" stroke="${CUBE_LOOK.arrow}" stroke-width="2.6"/><path d="${d}" fill="none" stroke="#fff" stroke-width="1.1"/>`
      : `<path d="${d}" fill="none" stroke="#fff" stroke-width="0.8" stroke-opacity="0.55"/>`
  }).join('')
  if (!done) return `<g data-cube-grid>${frames}</g>`
  const { x, y } = spots[4], r = Math.hypot(along[0], along[1]) * 0.42
  // The layer is mirrored; the tick is not.
  return `<g data-cube-grid data-cube-done>${frames}<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(-r).toFixed(1)} ${r.toFixed(1)})"><circle r="1" fill="${CUBE_LOOK.arrow}" stroke="#fff" stroke-width="0.14"/><path d="M-0.42 0.02L-0.12 0.34L0.44 -0.32" fill="none" stroke="#fff" stroke-width="0.2" stroke-linecap="round" stroke-linejoin="round"/></g></g>`
}

/** As the camera saw it, so the child knows their own cube again; a side that was in the shade is lifted out of it. */
const asSeen = (l: Light, side: SideSample) => `rgb(${l.map((v) => Math.round(255 * Math.min(1, (v * 0.9) / Math.max(0.05, ...side.flat())) ** (1 / 2.2))).join(' ')})`

/** The six sides by the colour in the middle: grey until shown, then as they looked in the mirror under them. One asked for by name is ringed. */
const Sides: React.FC<{ sides: readonly SideSample[]; names: readonly Face[]; asked: Face | null }> = ({ sides, names, asked }) => {
  const theme = getCategoryTheme('math')
  return (
    <Box data-cube-taken={sides.length} data-cube-wanted={asked ?? undefined} sx={{ display: 'flex', gap: '6px', p: '5px 8px', borderRadius: '18px', background: `${theme.tileSurface}, #FFFFFF` }}>
      {ASK_ORDER.map((f) => {
        const side = sides[names.indexOf(f)]
        return (
          <Box key={f} data-cube-shown={side ? f : undefined} sx={{ p: '3px', borderRadius: '12px', border: `3px solid ${asked === f ? CUBE_LOOK.arrow : 'transparent'}` }}>
            <Box sx={{ width: 'clamp(32px, 6vmin, 44px)', aspectRatio: '1', p: '2px', gap: '2px', borderRadius: '7px', background: CUBE_LOOK.body, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)' }}>
              {Array.from({ length: 9 }, (_, i) => (
                <Box key={i} sx={{ borderRadius: '2px', background: i === 4 ? CUBE_COLORS[f].hex : side ? asSeen(side[i - (i % 3) * 2 + 2], side) : CUBE_LOOK.unknown, opacity: side || i === 4 ? 1 : 0.45 }} />
              ))}
            </Box>
          </Box>
        )
      })}
    </Box>
  )
}

export default CubeScan
