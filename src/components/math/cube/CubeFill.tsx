import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, Check, Trash2 } from 'lucide-react'
import { Box, ButtonBase } from '@mui/material'
import {
  ALREADY_LINE, APART_LINE, CUBE_PARTS, FILL_LINE, NINE_LINE, ODD_LINE, holdLine,
} from '../../../config/cube/cubePhrases'
import { CUBE_COLORS, CUBE_LOOK, FACES, type Face } from '../../../config/cube/cubeColors'
import { getCategoryTheme } from '../../../config/categoryThemes'
import { sfx } from '../../../services/sfxClient'
import CubeStage, { type CubeStageHandle } from './CubeStage'
import { CubeButton, CubeScreen } from './CubeScreen'
import type { View } from './cubeView'
import { BLANK, SIDE_ORDER, countOf, nextOpenSide, paintSticker, readPainted, sideFull, sideOf, type Painted, type Reading } from './ownCube'
import { upFor } from './scan/assemble'
import { useCubeLines, type CubeAudio } from './useCubeLines'

// Filling in the child's cube by tapping (cube PRD D10): one side at a time, straight on, so a sticker is
// big enough for a finger on a phone too. Pick a colour, tap the stickers; a full side turns to the next.
// Used from nothing, to correct a scan, and for "Tjek den" with the cube as it ought to look.

/** Nearly straight on; a little from above, as one looks at a table. */
const STRAIGHT: View = { az: 0, el: 14 }
const EVERY = 9

export interface CubeFillProps {
  start: Painted
  /** Stickers the scan was unsure of. */
  unsure?: ReadonlySet<number>
  /** The side to begin at. */
  from?: Face
  audio: CubeAudio
  /** The cube came from the camera: a side can be shown again instead of tapped. */
  onShowSide?: (side: Face, painted: Painted) => void
  /** Said first. */
  intro?: string
  onRead: (reading: Extract<Reading, { ok: true }>) => void
}

const CubeFill: React.FC<CubeFillProps> = ({ start, unsure, from, audio, intro, onShowSide, onRead }) => {
  const onTouch = audio.updateUserInteraction
  const stage = useRef<CubeStageHandle>(null)
  const [painted, setPainted] = useState<Painted>(start)
  const [marks, setMarks] = useState<ReadonlySet<number>>(unsure ?? new Set())
  const [color, setColor] = useState<Face>('U')
  const firstMarked = SIDE_ORDER.find((s) => [...(unsure ?? [])].some((i) => sideOf(i) === s))
  const [side, setSide] = useState<Face>(from ?? firstMarked ?? nextOpenSide(start, 'U') ?? 'U')
  const now = useRef(painted)
  const { say, sayAll, later, stop } = useCubeLines(audio)

  /** The colour standing on a side: its centre. */
  const named = (f: Face) => now.current[FACES.indexOf(f) * EVERY + 4] as Face
  const showSide = (s: Face) => holdLine(named(upFor(s)), named(s))

  const greeted = useRef(false)
  useEffect(() => {
    if (greeted.current) return
    greeted.current = true
    const t = later(() => sayAll([intro, unsure?.size ? ODD_LINE : FILL_LINE, showSide(side)]), 200)
    return () => { clearTimeout(t); greeted.current = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const goTo = (s: Face) => {
    stop() // what was still to be said was about another side
    setSide(s)
    say(showSide(s))
  }
  const change = (next: Painted) => {
    now.current = next
    setPainted(next)
    stage.current?.setCube(next)
  }
  const tap = (index: number) => {
    if (sideOf(index) !== side || index % EVERY === 4) return
    const before = now.current
    const next = paintSticker(before, index, color)
    sfx.play('tap')
    setMarks((m) => (m.has(index) ? new Set([...m].filter((i) => i !== index)) : m))
    if (next === before) return
    const wasFull = sideFull(before, side)
    change(next)
    if (wasFull || !sideFull(next, side)) return
    const open = nextOpenSide(next, side)
    if (open) later(() => goTo(open), 450)
  }
  const ready = () => {
    onTouch()
    stop()
    const read = readPainted(now.current)
    if (read.ok) { sfx.play('correct'); onRead(read); return }
    setMarks(read.marks)
    const where = SIDE_ORDER.find((s) => [...read.marks].some((i) => sideOf(i) === s))
    if (where) setSide(where)
    say(read.why === 'nine' ? NINE_LINE : read.why === 'odd' ? ODD_LINE : read.why === 'solved' ? ALREADY_LINE : read.why === 'apart' ? APART_LINE : FILL_LINE)
  }
  const wipe = () => {
    onTouch()
    sfx.play('tap')
    change(BLANK)
    setMarks(new Set())
    goTo('U')
  }

  const hold = useMemo(() => ({ up: upFor(side), front: side }), [side])
  const full = !painted.includes('?')
  return (
    <CubeScreen
      title={CUBE_PARTS.egen.title}
      above={<SideChips painted={painted} marks={marks} side={side} onPick={(s) => { onTouch(); sfx.play('tap'); goTo(s) }} />}
      controls={
        <>
          <Palette painted={painted} color={color} onPick={(c) => { onTouch(); sfx.play('tap'); setColor(c) }} />
          <CubeButton dataId="ready" label="Klar" icon={<Check size={24} />} onPress={ready} disabled={!full} strong={full} />
          {onShowSide && <CubeButton dataId="show-side" label="Vis igen" icon={<Camera size={24} />} onPress={() => { onTouch(); sfx.play('tap'); onShowSide(side, painted) }} />}
          <CubeButton dataId="wipe" label="Forfra" icon={<Trash2 size={24} />} onPress={wipe} disabled={painted === BLANK} />
        </>
      }
    >
      <CubeStage ref={stage} initial={start} hold={hold} view={STRAIGHT} enabled={false} marked={marks} onSticker={tap} onSwipe={goTo} onTouch={onTouch} />
    </CubeScreen>
  )
}

/** The six sides by their centres; a filled one is whole, an unfilled one is a ring. */
const SideChips: React.FC<{ painted: Painted; marks: ReadonlySet<number>; side: Face; onPick: (s: Face) => void }> = ({ painted, marks, side, onPick }) => {
  const theme = getCategoryTheme('math')
  return (
    <Box sx={{ display: 'flex', gap: '6px', p: '4px', borderRadius: '999px', background: `${theme.tileSurface}, #FFFFFF` }}>
      {SIDE_ORDER.map((s) => {
        const c = CUBE_COLORS[painted[FACES.indexOf(s) * EVERY + 4] as Face]
        const full = sideFull(painted, s)
        const odd = [...marks].some((i) => sideOf(i) === s)
        return (
          <ButtonBase
            key={s}
            data-cube-side={s}
            data-cube-side-full={full || undefined}
            aria-label={`Den ${c.definite} side`}
            aria-pressed={s === side}
            onClick={() => onPick(s)}
            sx={{ width: 44, height: 44, borderRadius: '50%', border: `3px solid ${odd ? CUBE_LOOK.arrow : s === side ? theme.accentColor : 'transparent'}` }}
          >
            <Box sx={{ width: 28, height: 28, borderRadius: '9px', border: `${full ? 2 : 6}px solid ${full ? CUBE_LOOK.body : c.hex}`, background: full ? c.hex : 'transparent', outline: full ? undefined : `1.5px solid ${CUBE_LOOK.body}` }} />
          </ButtonBase>
        )
      })}
    </Box>
  )
}

/** Six colours, each with how many are still to be found. */
const Palette: React.FC<{ painted: Painted; color: Face; onPick: (c: Face) => void }> = ({ painted, color, onPick }) => {
  const theme = getCategoryTheme('math')
  return (
    <Box
      data-cube-palette
      sx={{
        display: 'grid', gridTemplateColumns: 'repeat(6, minmax(44px, 56px))', gap: '6px', justifyContent: 'center', width: '100%',
        '@media (orientation: landscape)': { gridTemplateColumns: 'repeat(2, minmax(44px, 64px))' },
      }}
    >
      {FACES.map((c) => {
        // One too many is for "Klar" to say; a child is never shown a minus here.
        const left = Math.max(0, EVERY - countOf(painted, c))
        const dark = c === 'U' || c === 'D' || c === 'L'
        return (
          <ButtonBase
            key={c}
            data-cube-color={c}
            aria-label={`${CUBE_COLORS[c].name}, ${left} tilbage`}
            aria-pressed={c === color}
            onClick={() => onPick(c)}
            sx={{
              minHeight: 44, height: 'clamp(44px, 7.4vmin, 60px)', borderRadius: '14px', background: CUBE_COLORS[c].hex, fontFamily: 'inherit', fontWeight: 700,
              fontSize: '1.15rem', color: dark ? CUBE_LOOK.body : '#FFFFFF', border: `2px solid ${CUBE_LOOK.body}`,
              boxShadow: c === color ? `0 0 0 4px ${theme.accentColor}` : 'none',
            }}
          >
            {left}
          </ButtonBase>
        )
      })}
    </Box>
  )
}

export default CubeFill
