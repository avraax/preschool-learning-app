// Årstidstræet (`natur.aarstid`, Natur PRD-02) — drag each thing under the season it belongs to: four
// trees (forår · sommer · efterår · vinter), Let shows only sommer and vinter. "Årets gang" is the
// lesson; the 2nd-miss line says why it belongs there.
//
// Rules that live here (the engine's are in `sort/sortModel.ts`, the facts in `config/natur/seasons.ts`):
//   • Every tray item can be dragged; a TAP selects it and asks "Hvornår hører snemanden til?" (never the
//     season), so a tap on a tree can place it. A tree tapped with nothing selected names its season.
//     A tap on a placed item says where it belongs ("Sommerfuglen hører til om sommeren.") and never
//     also places.
//   • A multi-season item (the butterfly) is right under EVERY true season (the engine's `homes`).
//   • Right tree → the item settles under it, the tree gives a ONE-SHOT seasonal puff (petals / sun
//     sparkle / leaves / snowflakes — never a forever-running loop, §4.2), the season's sound plays and
//     the season is said. The loop, screen and feedback are the shared ones (`sort/useSortGame`).
//   • The trees are framed picture cards on the skin's own world (PRD-01 §10), capped to a portrait shape
//     and centred, so Let's two trees never stretch into giant panels (§4.2).
import React, { useMemo, useState } from 'react'
import { Box } from '@mui/material'
import { NaturSortScreen, ItemImg, PlacedItem } from '../sort/NaturSortScreen'
import { useSortGame } from '../sort/useSortGame'
import { useMeasuredField } from '../sort/useMeasuredField'
import { HabitatCard } from '../dyr/HabitatCard'
import { cappedCardGrid } from '../dyr/cardGrid'
import { createRun, type SortRun } from '../sort/sortModel'
import { AARSTIDSTRAEET_TASKS, AARSTID_SOUND_CUES, SEASONS, aarstidCueOf, seasonPool, type Season, type SeasonItem } from '../../../config/natur/seasons'
import { AARSTIDSTRAEET_INTRO, AARSTIDSTRAEET_TITLE, seasonHomeLine, seasonNameLine, seasonQuestionLine } from '../../../config/natur/naturPhrases'
import { naturAarstidHintLine } from '../../../config/hintLines'
import { NATUR_AARSTID } from '../../../config/difficulty'
import { naturAarstidArt, naturTreeArt } from '../../../assets/games/natur'
import { useDifficulty } from '../../../hooks/useDifficulty'
import type { SfxCue } from '../../../services/sfxClient'

const TRAY_SWAP_MS = 650
/** A tree card is never wider than this share of its height (the art is 2:3). */
const CARD_MAX_ASPECT = 0.8

/** The one-shot puff each season gives when something lands under it — colours only, no glyphs. */
const PUFF: Record<Season, { colors: string[]; fall: boolean }> = {
  foraar: { colors: ['#F8BBD0', '#FFFFFF', '#F48FB1'], fall: true }, // blossom petals
  sommer: { colors: ['#FFF59D', '#FFE082', '#FFFFFF'], fall: false }, // sun sparkle
  efteraar: { colors: ['#FF8A65', '#FFB74D', '#E57373'], fall: true }, // falling leaves
  vinter: { colors: ['#FFFFFF', '#E3F2FD', '#FFFFFF'], fall: true }, // snowflakes
}

const SeasonPuff: React.FC<{ season: Season }> = ({ season }) => {
  const p = PUFF[season]
  const bits = Array.from({ length: 9 }, (_, i) => i)
  return (
    <Box aria-hidden sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', borderRadius: '22px' }}>
      {bits.map((i) => {
        const x = 12 + ((i * 37) % 76)
        const delay = (i % 4) * 90
        return (
          <Box
            key={i}
            sx={{
              position: 'absolute',
              left: `${x}%`,
              top: p.fall ? '-6%' : '40%',
              width: i % 3 === 0 ? 14 : 10,
              height: i % 3 === 0 ? 14 : 10,
              borderRadius: season === 'efteraar' ? '2px 60% 2px 60%' : '50%',
              background: p.colors[i % p.colors.length],
              boxShadow: season === 'sommer' ? '0 0 10px 3px rgba(255,236,120,0.9)' : '0 1px 3px rgba(0,0,0,0.15)',
              opacity: 0,
              '@keyframes puffFall': {
                '0%': { opacity: 0, transform: 'translate(0, 0) rotate(0deg)' },
                '15%': { opacity: 1 },
                '100%': { opacity: 0, transform: `translate(${(i % 2 ? 1 : -1) * 24}px, 260px) rotate(${(i % 2 ? 1 : -1) * 160}deg)` },
              },
              '@keyframes puffSpark': {
                '0%': { opacity: 0, transform: 'scale(0.2)' },
                '40%': { opacity: 1, transform: 'scale(1.3)' },
                '100%': { opacity: 0, transform: `translate(${(i % 2 ? 1 : -1) * 30}px, ${-40 - (i % 3) * 20}px) scale(0.6)` },
              },
              animation: `${p.fall ? 'puffFall 1.6s' : 'puffSpark 1.1s'} ease-out ${delay}ms forwards`,
            }}
          />
        )
      })}
    </Box>
  )
}

const AarstidstraeetGame: React.FC = () => {
  const tuning = NATUR_AARSTID[useDifficulty('natur')]
  // The pool is the level's (subtle items only at Svær); the engine still deals only items with a tree.
  const board: SortRun<SeasonItem> = useMemo(
    () => createRun({ pool: seasonPool(tuning.seasons, tuning.subtle), zones: tuning.seasons.map((id) => ({ id })), traySize: tuning.tray, window: AARSTIDSTRAEET_TASKS }),
    [tuning],
  )
  const [puff, setPuff] = useState<{ season: Season; n: number } | null>(null)
  const game = useSortGame<SeasonItem>({
    gameId: 'natur.aarstid',
    tasks: AARSTIDSTRAEET_TASKS,
    welcome: 'naturaarstid',
    componentId: 'AarstidstraeetGame',
    run: board,
    swapMs: TRAY_SWAP_MS,
    cues: AARSTID_SOUND_CUES.map((c): SfxCue => `natur-${c}`),
    art: (i) => naturAarstidArt[i.id],
    question: seasonQuestionLine,
    hint: naturAarstidHintLine,
    place: (s) => seasonNameLine(s as Season),
    // The season's sound is the verdict; the season is said.
    hit: (_i, s) => ({ cue: `natur-${aarstidCueOf(s as Season)}`, say: seasonNameLine(s as Season) }),
    // The tree's ONE-SHOT seasonal puff (never a loop).
    onHit: (_i, s) => { if (!game.reduce) setPuff((p) => ({ season: s as Season, n: (p?.n ?? 0) + 1 })) },
  })
  const { reduce, leaving, state, justPlaced } = game

  const { ref: zonesRef, field } = useMeasuredField()
  const gap = field.w < 600 ? 12 : 20
  // Capped to a portrait card and centred — Let's two trees never become giant landscape panels (§4.2).
  const grid = cappedCardGrid(tuning.seasons.length, field.w, field.h, gap, CARD_MAX_ASPECT)
  const cardW = Math.max(0, Math.floor(grid.cardW))
  const placedBase = Math.max(44, Math.min(grid.cardH * 0.26, cardW * 0.34, 110))
  const placedIn = (season: string) =>
    state.placed.filter((p) => p.zoneId === season).map((p) => state.tray.find((a) => a.id === p.itemId)!).filter(Boolean)

  return (
    <NaturSortScreen<SeasonItem>
      game={game}
      title={AARSTIDSTRAEET_TITLE}
      intro={AARSTIDSTRAEET_INTRO}
      slots={tuning.tray}
      art={(i) => naturAarstidArt[i.id]}
      alt={(i) => i.name}
      zonesRef={zonesRef}
      zonesSx={{
        display: 'grid',
        gridTemplateColumns: `repeat(${grid.cols}, ${cardW}px)`,
        gridTemplateRows: `repeat(${grid.rows}, minmax(0, 1fr))`,
        justifyContent: 'center',
        gap: `${gap}px`,
      }}
      ariaNames={tuning.seasons.map((s) => SEASONS[s].name).join(', ')}
      renderZone={(zone, { over, glowing, shake }) => (
        <HabitatCard panel={naturTreeArt[zone.id]} name={zone.id} edge={0} glowing={glowing} over={over} shake={shake} reduce={reduce}>
          {puff?.season === zone.id && <SeasonPuff key={puff.n} season={puff.season} />}
          <Box
            sx={{
              position: 'relative',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              alignItems: 'flex-end',
              gap: '4px',
              px: '6%',
              pb: '5%',
              minHeight: '26%',
              transition: reduce ? 'opacity 0.2s' : 'opacity 0.5s ease, transform 0.6s ease',
              opacity: leaving ? 0 : 1,
              transform: leaving && !reduce ? 'translateY(16px)' : 'none',
            }}
          >
            {placedIn(zone.id).map((i) => (
              <PlacedItem key={i.id} id={i.id} justPlaced={justPlaced === i.id} reduce={reduce} onSay={() => game.sayPlaced(seasonHomeLine(i, zone.id as Season))}>
                <ItemImg src={naturAarstidArt[i.id]} alt={i.name} size={`${Math.round(placedBase)}px`} />
              </PlacedItem>
            ))}
          </Box>
        </HabitatCard>
      )}
    />
  )
}

export default AarstidstraeetGame
