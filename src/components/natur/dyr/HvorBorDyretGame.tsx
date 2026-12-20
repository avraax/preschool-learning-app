// Hvor bor dyret? (`natur.dyr`, Natur PRD-01) — drag each Danish animal home: skov · mose · sø ·
// bondegård · strand · hav. The sort IS the lesson (classification); the feedback says WHY.
//
// The game loop, the screen and the feedback are the SHARED ones every Natur game runs (`sort/useSortGame`,
// `sort/NaturSortScreen`, `sort/zoneFeedback`). What is this game's own:
//   • The places are framed habitat cards (HabitatCard), sized by `cardGrid` from the room measured.
//   • A hit makes the ANIMAL's own sound and says its home ("Bondegården"); a tap on an animal sitting in
//     its home says where it lives ("Grisen bor på bondegården.").
//   • Placed animals carry a compressed real-world scale (WORLD_SCALE) around a card-relative base.
import React, { useMemo } from 'react'
import { Box } from '@mui/material'
import { NaturSortScreen, ItemImg, PlacedItem } from '../sort/NaturSortScreen'
import { useSortGame } from '../sort/useSortGame'
import { useMeasuredField } from '../sort/useMeasuredField'
import { HabitatCard } from './HabitatCard'
import { cardGrid } from './cardGrid'
import { createRun, type SortRun } from '../sort/sortModel'
import { ANIMALS, HABITATS, HVOR_BOR_DYRET_TASKS, soundCueOf, NATUR_SOUND_CUES, worldScaleOf, type Animal, type Habitat } from '../../../config/natur/habitats'
import { HVOR_BOR_DYRET_INTRO, animalHomeLine, animalQuestionLine, habitatNameLine } from '../../../config/natur/naturPhrases'
import { naturDyrHintLine } from '../../../config/hintLines'
import { NATUR_DYR } from '../../../config/difficulty'
import { naturAnimalArt, naturPanelArt } from '../../../assets/games/natur'
import { useDifficulty } from '../../../hooks/useDifficulty'
import type { SfxCue } from '../../../services/sfxClient'

type AnimalItem = Animal & { homes: readonly Habitat[] }

/** How long the placed animals take to leave before the next tray slides in. */
const TRAY_SWAP_MS = 650

const HvorBorDyretGame: React.FC = () => {
  const tuning = NATUR_DYR[useDifficulty('natur')]
  // The board is rebuilt when the level changes (habitats, pool and tray all move with it).
  const board: SortRun<AnimalItem> = useMemo(
    () => createRun({ pool: ANIMALS as AnimalItem[], zones: tuning.habitats.map((id) => ({ id })), traySize: tuning.tray, window: HVOR_BOR_DYRET_TASKS }),
    [tuning],
  )
  const game = useSortGame<AnimalItem>({
    gameId: 'natur.dyr',
    tasks: HVOR_BOR_DYRET_TASKS,
    welcome: 'naturdyr',
    componentId: 'HvorBorDyretGame',
    run: board,
    swapMs: TRAY_SWAP_MS,
    cues: NATUR_SOUND_CUES.map((c): SfxCue => `natur-${c}`),
    art: (a) => naturAnimalArt[a.id],
    question: animalQuestionLine,
    hint: naturDyrHintLine,
    place: (h) => habitatNameLine(h as Habitat),
    // The animal's call IS the verdict (no marimba); its home is said.
    hit: (a, h) => ({ cue: `natur-${soundCueOf(a)}`, say: habitatNameLine(h as Habitat) }),
  })
  const { reduce, leaving, state, justPlaced } = game

  // THE CARD GRID (owner, 2026-12-19: framed habitat cards), from the room the zones really have.
  const { ref: zonesRef, field } = useMeasuredField()
  const gap = field.w < 600 ? 12 : 20
  const grid = cardGrid(tuning.habitats.length, field.w, field.h, gap)
  // A placed animal's base size follows the CARD, so it reads the same in a big Let card and a small
  // Svær one; WORLD_SCALE then sets the real-world proportion around it.
  const placedBase = Math.max(48, Math.min(grid.cardH * 0.34, grid.cardW * 0.4, 130))
  const placedIn = (habitat: string) =>
    state.placed.filter((p) => p.zoneId === habitat).map((p) => state.tray.find((a) => a.id === p.itemId)!).filter(Boolean)

  return (
    <NaturSortScreen<AnimalItem>
      game={game}
      title="Hvor bor dyret?"
      intro={HVOR_BOR_DYRET_INTRO}
      slots={tuning.tray}
      art={(a) => naturAnimalArt[a.id]}
      alt={(a) => a.name}
      zonesRef={zonesRef}
      zonesSx={{
        display: 'grid',
        gridTemplateColumns: `repeat(${grid.cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${grid.rows}, minmax(0, 1fr))`,
        gap: `${gap}px`,
      }}
      ariaNames={tuning.habitats.map((h) => HABITATS[h].name).join(', ')}
      renderZone={(zone, { over, glowing, shake }) => (
        <HabitatCard panel={naturPanelArt[zone.id]} name={zone.id} glowing={glowing} over={over} shake={shake} reduce={reduce}>
          {/* The placed animals sit in the lower part of their home, on a SIBLING layer. */}
          <Box
            sx={{
              position: 'relative',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              alignItems: 'flex-end',
              gap: '4px',
              px: '6%',
              pb: '6%',
              minHeight: '30%',
              transition: reduce ? 'opacity 0.2s' : 'opacity 0.5s ease, transform 0.6s ease',
              opacity: leaving ? 0 : 1,
              transform: leaving && !reduce ? 'translateX(28px)' : 'none',
            }}
          >
            {placedIn(zone.id).map((a) => (
              <PlacedItem key={a.id} id={a.id} justPlaced={justPlaced === a.id} reduce={reduce} onSay={() => game.sayPlaced(animalHomeLine(a, zone.id as Habitat))}>
                {/* Real-world proportions in the landscape (WORLD_SCALE), around a medium animal. */}
                <ItemImg src={naturAnimalArt[a.id]} alt={a.name} size={`${Math.round(placedBase * worldScaleOf(a.id))}px`} />
              </PlacedItem>
            ))}
          </Box>
        </HabitatCard>
      )}
    />
  )
}

export default HvorBorDyretGame
