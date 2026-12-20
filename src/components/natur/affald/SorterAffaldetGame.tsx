// Sorter affaldet (`natur.affald`, Natur PRD-02) — drag each piece of household waste into the Danish
// bin it belongs in. The sort IS the lesson; the 2nd-miss line says what happens to it next.
//
// The game loop, the screen and the feedback are the SHARED ones every Natur game runs (`sort/useSortGame`,
// `sort/NaturSortScreen`, `sort/zoneFeedback`). What is this game's own:
//   • The bins are clay renders with an EMPTY plate; our own vector pictogram is PRINTED on the plate in
//     perspective (BIN_PLATES + plateTransform, measured per bin and re-derived by a test).
//   • Every bin carries its NAME printed on its front under the pictogram ("Plast", "Farligt affald"), in
//     the plate's perspective, so a parent reading along can help — a pictogram alone is not always
//     readable (owner, 2026-12-20).
//   • A hit: the item drops in, the bin gulps, its MATERIAL sound plays and the bin is said.
//   • The hint is the shared halo drawn in the bin's own silhouette (a bin is not a framed card).
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Box } from '@mui/material'
import { NaturSortScreen, ItemImg } from '../sort/NaturSortScreen'
import { useSortGame } from '../sort/useSortGame'
import { useMeasuredField } from '../sort/useMeasuredField'
import { shakeSx } from '../sort/zoneFeedback'
import { ZoneHintSilhouette } from '../sort/ZoneHint'
import { createRun, type SortRun } from '../sort/sortModel'
import { AffaldPictogram } from './AffaldPictogram'
import { BIN_PLATES, binRowStarts, binRows, nameLines, plateTransform } from './binLayout'
import { AFFALD_SOUND_CUES, SORTER_AFFALDET_TASKS, WASTE_ITEMS, affaldCueOf, type Fraction, type WasteItem } from '../../../config/natur/affald'
import { SORTER_AFFALDET_INTRO, SORTER_AFFALDET_TITLE, fractionNameLine, wasteQuestionLine } from '../../../config/natur/naturPhrases'
import { naturAffaldHintLine } from '../../../config/hintLines'
import { NATUR_AFFALD } from '../../../config/difficulty'
import { naturAffaldArt } from '../../../assets/games/natur'
import { useDifficulty } from '../../../hooks/useDifficulty'
import type { SfxCue } from '../../../services/sfxClient'

/** How long the tray takes to swap once it is empty. */
const TRAY_SWAP_MS = 500
/** The drop-into-the-bin come-alive. */
const DROP_MS = 700
/** The white plate's margin around the printed pictogram, as a share of the plate. */
const PLATE_INSET = 0.1
/**
 * The bin's NAME printed on its front, under the pictogram, in the SAME plane (owner, 2026-12-20): a
 * box below the plate in the plate's own coordinates (1 = the plate's side), so the one projective map
 * carries it too. Wider than the plate — the bin front is (measured ~1.6× the plate) — and up to the
 * front's lower edge. A two-word name ("Farligt affald") takes two lines.
 */
const NAME_BOX = { left: -0.14, width: 1.28, top: 1.04, height: 0.5 } as const
/** Comic Sans bold, average glyph width as a share of the font size (sizes the longest word to fit). */
const GLYPH_W = 0.62
const nameFontPx = (name: string, side: number): number => {
  const words = nameLines(name)
  const longest = Math.max(...words.map((w) => w.length))
  const byWidth = (NAME_BOX.width * side) / (longest * GLYPH_W)
  const byHeight = (NAME_BOX.height * side) / (words.length * 1.12)
  return Math.min(byWidth, byHeight)
}

/**
 * The pictogram printed on one bin's plate. It measures its own box, because the bin render is drawn
 * `contain` (a square centred in a box that is not quite square — 247×243 measured) and the projective
 * map is built for real px (`plateTransform`).
 */
const BinPlate: React.FC<{ fraction: Fraction }> = ({ fraction }) => {
  const name = fractionNameLine(fraction)
  const ref = useRef<HTMLDivElement | null>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setBox((b) => (b.w === el.clientWidth && b.h === el.clientHeight ? b : { w: el.clientWidth, h: el.clientHeight }))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const side = Math.min(box.w, box.h)
  return (
    <Box ref={ref} sx={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {side > 0 && (
        <Box
          data-plate={fraction}
          sx={{
            position: 'absolute',
            left: `${(box.w - side) / 2}px`,
            top: `${(box.h - side) / 2}px`,
            width: `${side}px`,
            height: `${side}px`,
            p: `${side * PLATE_INSET}px`,
            boxSizing: 'border-box',
            transformOrigin: '0 0',
            transform: plateTransform(BIN_PLATES[fraction], side),
          }}
        >
          <AffaldPictogram fraction={fraction} />
          {/* The NAME, printed on the front under the pictogram — same plane, same map. */}
          <Box
            data-bin-name={fraction}
            sx={{
              position: 'absolute',
              left: `${NAME_BOX.left * side}px`,
              width: `${NAME_BOX.width * side}px`,
              top: `${NAME_BOX.top * side}px`,
              height: `${NAME_BOX.height * side}px`,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              whiteSpace: 'nowrap',
              fontFamily: '"Comic Sans MS", "Comic Sans", cursive',
              fontWeight: 700,
              fontSize: `${nameFontPx(name, side)}px`,
              lineHeight: 1.05,
              color: '#FFFFFF',
              textShadow: `0 ${side * 0.012}px ${side * 0.02}px rgba(0,0,0,0.35)`,
              userSelect: 'none',
            }}
          >
            {nameLines(name).map((w, i) => <Box key={i} component="span" sx={{ display: 'block' }}>{w}</Box>)}
          </Box>
        </Box>
      )}
    </Box>
  )
}

const SorterAffaldetGame: React.FC = () => {
  const tuning = NATUR_AFFALD[useDifficulty('natur')]
  const board: SortRun<WasteItem> = useMemo(
    () => createRun({ pool: WASTE_ITEMS, zones: tuning.bins.map((id) => ({ id })), traySize: tuning.tray, window: SORTER_AFFALDET_TASKS }),
    [tuning],
  )
  // The item currently dropping into its bin (shown over the bin, then gone) and the bin that gulps.
  const [dropping, setDropping] = useState<{ item: WasteItem; bin: string; n: number } | null>(null)
  const game = useSortGame<WasteItem>({
    gameId: 'natur.affald',
    tasks: SORTER_AFFALDET_TASKS,
    welcome: 'naturaffald',
    componentId: 'SorterAffaldetGame',
    run: board,
    swapMs: TRAY_SWAP_MS,
    cues: AFFALD_SOUND_CUES.map((c): SfxCue => `natur-${c}`),
    art: (i) => naturAffaldArt[i.id],
    question: wasteQuestionLine,
    hint: naturAffaldHintLine,
    place: (f) => fractionNameLine(f as Fraction),
    // The material's sound is the verdict; the bin is said.
    hit: (i, f) => ({ cue: `natur-${affaldCueOf(i.homes[0])}`, say: fractionNameLine(f as Fraction) }),
    onHit: (item, bin) => {
      setDropping((d) => ({ item, bin, n: (d?.n ?? 0) + 1 }))
      game.later(() => setDropping(null), game.reduce ? 300 : DROP_MS)
    },
  })
  const { reduce } = game

  // THE BIN ROWS — sized from the room the zones really have (measured, never a tuned percentage).
  const { ref: zonesRef, field } = useMeasuredField()
  const gap = 4
  const layout = binRows(tuning.bins.length, field.w, field.h, gap)
  const perRow = layout.rows[0]
  // Every short row is centred by starting it half a bin in per missing bin (a grid of half-width columns).
  const rowStarts = Object.fromEntries(binRowStarts(layout.rows).map((r) => [`& > :nth-of-type(${r.index})`, { gridColumn: `${r.column} / span 2` }]))
  const binPx = Math.max(0, Math.floor(layout.binW))

  return (
    <NaturSortScreen<WasteItem>
      game={game}
      title={SORTER_AFFALDET_TITLE}
      intro={SORTER_AFFALDET_INTRO}
      slots={tuning.tray}
      art={(i) => naturAffaldArt[i.id]}
      alt={(i) => i.name}
      zonesRef={zonesRef}
      zonesSx={{
        display: 'grid',
        gridTemplateColumns: `repeat(${perRow * 2}, ${binPx / 2}px)`,
        gridAutoRows: `${binPx}px`,
        justifyContent: 'center',
        alignContent: 'center',
        columnGap: `${gap}px`,
        rowGap: `${gap}px`,
        '& > *': { gridColumn: 'span 2' },
        // The whole `gridColumn`, not `gridColumnStart`: a bare start drops the `span 2` end and the
        // bin shrank to half a column (seen in the first screenshot, 2026-12-20).
        ...rowStarts,
      }}
      renderZone={(zone, { over, glowing, shake }) => {
        const f = zone.id as Fraction
        const isDropTarget = dropping?.bin === f
        const binArt = naturAffaldArt[`bin-${f}`]
        return (
          <Box
            data-bin={f}
            data-glow={glowing ? 'on' : undefined}
            sx={[{ position: 'relative', flex: 1, display: 'flex' }, shakeSx(shake, reduce)]}
          >
            <Box
              sx={{
                position: 'relative',
                flex: 1,
                transformOrigin: '50% 95%',
                '@keyframes binGulp': {
                  '0%': { transform: 'scale(1, 1)' },
                  '35%': { transform: 'scale(1.06, 0.92)' },
                  '65%': { transform: 'scale(0.97, 1.05)' },
                  '100%': { transform: 'scale(1, 1)' },
                },
                animation: isDropTarget && !reduce ? `binGulp 0.55s ease-out ${DROP_MS * 0.45}ms` : 'none',
              }}
            >
              {/* The hint (2nd miss) / drag-over: the shared halo, in the bin's own silhouette, behind it. */}
              <ZoneHintSilhouette glowing={glowing} over={over} reduce={reduce} src={binArt} />
              <Box
                component="img"
                src={binArt}
                alt=""
                draggable={false}
                sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none', userSelect: 'none', filter: 'drop-shadow(0 8px 10px rgba(0,0,0,0.22))' }}
              />
              {/* Our pictogram PRINTED on the bin's plate (perspective), inset so the white plate frames it. */}
              <BinPlate fraction={f} />
              {/* The item falling into the bin (a sibling layer, never a transform on the draggable). */}
              {isDropTarget && dropping && (
                <Box
                  key={dropping.n}
                  data-dropping={dropping.item.id}
                  sx={{
                    position: 'absolute',
                    left: '28%',
                    width: '44%',
                    top: '-14%',
                    pointerEvents: 'none',
                    '@keyframes wasteDrop': {
                      '0%': { transform: 'translateY(-20%) scale(1)', opacity: 1 },
                      '55%': { transform: 'translateY(30%) scale(0.75)', opacity: 1 },
                      '100%': { transform: 'translateY(60%) scale(0.35)', opacity: 0 },
                    },
                    '@keyframes wasteFade': { from: { opacity: 1 }, to: { opacity: 0 } },
                    animation: reduce ? 'wasteFade 0.3s ease-out forwards' : `wasteDrop ${DROP_MS}ms ease-in forwards`,
                  }}
                >
                  <ItemImg src={naturAffaldArt[dropping.item.id]} alt="" size="100%" />
                </Box>
              )}
            </Box>
          </Box>
        )
      }}
    />
  )
}

export default SorterAffaldetGame
