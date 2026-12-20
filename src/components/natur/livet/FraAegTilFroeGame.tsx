// Fra æg til frø (`natur.livet`, Natur PRD-02 E3) — put the stages of a life cycle in order. Children in
// K–2 often hold an incomplete cycle and leave out the egg; sequencing the stages IS the lesson.
//
//   Let     3 stages on a path, the first already placed
//   Normal  the full cycle on a path, nothing placed
//   Svær    the full cycle as a RING — the grown animal lays the egg again; any rotation is right
//
// The game loop, the screen and the feedback are the SHARED ones every Natur game runs (`sort/useSortGame`,
// `sort/NaturSortScreen`, `sort/zoneFeedback`). What is this game's own:
//   • One cycle at a time, dealt from a bag of cycles that never repeats one back-to-back. Each cycle is
//     its own sort run (its slot count differs: høne is 3 stages, the rest 4) — the shared loop's `next`.
//   • The order-aware accepts (`lineAccepts` / `ringAccepts`); the hint lights the slot the stage belongs
//     on — on a ring the COMPUTED slot, not slot k (the shared `acceptingZones`).
//   • The slots carry NO picture, silhouette or name of their stage (§5) — only a number and the arrows.
//     A slot is SAID as its number; a hit says the stage's name.
//   • The last correct stage starts the LIFE ANIMATION under the advance lock (the shared loop's
//     `beforeLastSeam`): the stages light up in order along the arrows with the chime, and only then does
//     the seam (ceremony) run and the next cycle slide in (§4.3). A drop during it is ignored.
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Box } from '@mui/material'
import { NaturSortScreen, ItemImg, PlacedItem } from '../sort/NaturSortScreen'
import { useSortGame } from '../sort/useSortGame'
import { useMeasuredField } from '../sort/useMeasuredField'
import { OVER_RING, shakeSx } from '../sort/zoneFeedback'
import { ZoneHint } from '../sort/ZoneHint'
import { createRun, lineAccepts, ringAccepts, slotIndexOf, slotZones, type OrderedItem, type SortRun } from '../sort/sortModel'
import { slotGeometry } from './lifeLayout'
import { FRA_AEG_TIL_FROE_TASKS, LIVET_SOUND_CUES, cycleById, makeCycleDealer, stagesFor, type CycleId, type LifeCycle, type Stage } from '../../../config/natur/lifeCycles'
import { FRA_AEG_TIL_FROE_INTRO, FRA_AEG_TIL_FROE_TITLE, stageNameLine, stageQuestionLine } from '../../../config/natur/naturPhrases'
import { naturLivetHintLine } from '../../../config/hintLines'
import { NATUR_LIVET } from '../../../config/difficulty'
import { naturLivetArt } from '../../../assets/games/natur'
import { useDifficulty } from '../../../hooks/useDifficulty'
import { sfx, type SfxCue } from '../../../services/sfxClient'
import { mascotBus } from '../../../services/mascotBus'

type StageItem = Stage & OrderedItem

/** Each stage's light-up in the life animation; the whole run is n × this (≈ 2.5 s for 4). */
const LIFE_STEP_MS = 620
const CYCLE_SWAP_MS = 500

interface CycleBoard {
  cycle: LifeCycle
  /** The level's stage list, in order. */
  list: StageItem[]
  run: SortRun<StageItem>
}

const buildCycle = (id: CycleId, short: boolean, shape: 'line' | 'ring', prePlaced: number): CycleBoard => {
  const cycle = cycleById(id)
  const list: StageItem[] = stagesFor(cycle, short).map((s, index) => ({ ...s, index }))
  const indexOf = (itemId: string) => list.findIndex((s) => s.id === itemId)
  const toPlace = list.slice(prePlaced)
  const run = createRun<StageItem>({
    pool: toPlace,
    zones: slotZones(list.length, prePlaced),
    traySize: toPlace.length,
    window: toPlace.length,
    accepts: shape === 'ring' ? ringAccepts<StageItem>(list.length, indexOf) : lineAccepts<StageItem>(),
  })
  return { cycle, list, run }
}

const FraAegTilFroeGame: React.FC = () => {
  const tuning = NATUR_LIVET[useDifficulty('natur')]
  // The dealer is rebuilt with the level (its cycles change); each deal builds that cycle's own run.
  const dealer = useMemo(() => makeCycleDealer(tuning.cycles), [tuning])
  const deal = () => buildCycle(dealer.next(), tuning.short, tuning.shape, tuning.prePlaced)
  const [board, setBoard] = useState<CycleBoard>(deal)
  // The life animation: which stage (by index) is lit right now, or null.
  const [lifeLit, setLifeLit] = useState<number | null>(null)

  // A level change deals a fresh cycle from the new dealer (skips the first render); the new run makes
  // the shared loop deal and reset.
  const firstDealer = useRef(dealer)
  useEffect(() => {
    if (firstDealer.current === dealer) return
    firstDealer.current = dealer
    setBoard(deal())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dealer])
  useEffect(() => { setLifeLit(null) }, [board])
  // Warm every stage picture of the level's cycles, so a new cycle never shows an empty slot.
  useEffect(() => {
    for (const id of tuning.cycles) for (const s of cycleById(id).stages) new Image().src = naturLivetArt[s.id]
  }, [tuning])

  const game = useSortGame<StageItem>({
    gameId: 'natur.livet',
    tasks: FRA_AEG_TIL_FROE_TASKS,
    welcome: 'naturlivet',
    componentId: 'FraAegTilFroeGame',
    run: board.run,
    swapMs: CYCLE_SWAP_MS,
    cues: LIVET_SOUND_CUES.map((c): SfxCue => `natur-${c}`),
    art: (s) => naturLivetArt[s.id],
    question: stageQuestionLine,
    // The neighbours, in THIS level's list ("… kommer efter frøæggene og før frøen").
    hint: (s) => naturLivetHintLine(board.cycle, board.list, s.index, tuning.shape),
    place: (z) => ({ number: slotIndexOf(z) + 1 }),
    hit: (s) => ({ cue: 'correct', say: stageNameLine(s) }),
    // The life animation: each stage lights up in order along the arrows, then the seam.
    beforeLastSeam: (go) => {
      const n = board.list.length
      sfx.play('natur-livet-chime')
      mascotBus.emit('streak')
      if (game.reduce) {
        setLifeLit(n - 1)
        game.later(go, 900)
        return
      }
      for (let i = 0; i < n; i++) game.later(() => setLifeLit(i), i * LIFE_STEP_MS)
      game.later(go, n * LIFE_STEP_MS + 300)
    },
    next: () => setBoard(deal()),
  })
  const { reduce, leaving, state, justPlaced } = game

  // THE SLOT FIELD — measured (never a tuned percentage); slots and arrows are placed from slotGeometry.
  const { ref: zonesRef, field } = useMeasuredField()
  const n = board.list.length
  const geo = slotGeometry(tuning.shape, n, field.w, field.h)
  const S = geo.size
  // Each zone (slot prePlaced + k) is the (k+1)-th child of the zones container: place it absolutely.
  // An absolute child is measured from the container's PADDING edge, so the content-box padding is added
  // (first screenshot, 2026-12-20: without it every slot sat 96px above its arrows).
  const slotSx = Object.fromEntries(
    board.run.zones.map((z, k) => {
      const c = geo.centres[slotIndexOf(z.id)] ?? { x: 0, y: 0 }
      return [`& > :nth-of-type(${k + 1})`, { position: 'absolute', left: `${field.pl + c.x - S / 2}px`, top: `${field.pt + c.y - S / 2}px`, width: `${S}px`, height: `${S}px`, flex: 'none' }]
    }),
  )
  const placedOn = (slot: number): StageItem | undefined => {
    const p = state.placed.find((pl) => slotIndexOf(pl.zoneId) === slot)
    if (p) return board.list.find((s) => s.id === p.itemId)
    return slot < tuning.prePlaced ? board.list[slot] : undefined
  }
  const ringMode = tuning.shape === 'ring'

  // The arrows, in field coordinates: centre to centre, trimmed to the slot edges; clockwise on a ring.
  const arrows: Array<{ x1: number; y1: number; x2: number; y2: number }> = []
  for (let i = 0; i < n; i++) {
    const j = i + 1
    if (j >= n && !ringMode) break
    const a = geo.centres[i]
    const b = geo.centres[j % n]
    if (!a || !b) continue
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const ux = (b.x - a.x) / d
    const uy = (b.y - a.y) / d
    const trim = S / 2 + 6
    arrows.push({ x1: a.x + ux * trim, y1: a.y + uy * trim, x2: b.x - ux * trim, y2: b.y - uy * trim })
  }

  const slotVisual = (slot: number, opts: { glowing: boolean; over: boolean; shake: boolean }) => {
    const s = placedOn(slot)
    const lit = lifeLit !== null && (reduce ? true : slot <= lifeLit)
    return (
      <Box
        data-slot={slot}
        data-glow={opts.glowing ? 'on' : undefined}
        sx={[{
          position: 'relative',
          width: '100%',
          height: '100%',
          borderRadius: '50%',
          // A stepping stone on the path, a lily pad on the ring — no stage picture, only the number.
          background: ringMode
            ? 'radial-gradient(circle at 40% 35%, #A5D6A7 0%, #66BB6A 70%, #43A047 100%)'
            : 'radial-gradient(circle at 40% 35%, #EFEBE9 0%, #BCAAA4 75%, #A1887F 100%)',
          boxShadow: opts.over ? `${OVER_RING}, 0 8px 18px rgba(60,40,10,0.25)` : '0 6px 14px rgba(60,40,10,0.22)',
          transition: 'box-shadow 0.2s ease',
        }, shakeSx(opts.shake, reduce)]}
      >
        {/* The hint (2nd miss): the shared gold ring — its own layer pulses, the slot never fades. */}
        <ZoneHint glowing={opts.glowing} reduce={reduce} radius="50%" />
        {!s && (
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: '"Comic Sans MS", "Comic Sans", cursive',
              fontWeight: 700,
              fontSize: `${Math.max(16, S * 0.3)}px`,
              color: ringMode ? 'rgba(255,255,255,0.9)' : 'rgba(93,64,55,0.75)',
              pointerEvents: 'none',
            }}
          >
            {slot + 1}
          </Box>
        )}
        {s && (
          <PlacedItem
            id={s.id}
            justPlaced={justPlaced === s.id}
            reduce={reduce}
            onSay={() => game.sayPlaced(stageNameLine(s))}
            sx={{
              position: 'absolute',
              inset: '6%',
              '@keyframes stageLife': { '0%': { transform: 'scale(1)' }, '40%': { transform: 'scale(1.18)' }, '100%': { transform: 'scale(1)' } },
            }}
            animation={lifeLit === s.index && !reduce ? `stageLife ${LIFE_STEP_MS}ms ease-out` : undefined}
          >
            <ItemImg src={naturLivetArt[s.id]} alt={s.name} size="100%" />
          </PlacedItem>
        )}
        {/* The life animation's light: a warm ring that stays on once the stage has been reached. */}
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            inset: '-8%',
            borderRadius: '50%',
            pointerEvents: 'none',
            background: 'radial-gradient(closest-side, rgba(255,236,150,0) 62%, rgba(255,214,64,0.85) 80%, rgba(255,214,64,0) 100%)',
            opacity: lit ? 1 : 0,
            transition: 'opacity 0.3s ease',
          }}
        />
      </Box>
    )
  }

  return (
    <NaturSortScreen<StageItem>
      game={game}
      title={FRA_AEG_TIL_FROE_TITLE}
      intro={FRA_AEG_TIL_FROE_INTRO}
      slots={Math.max(3, n - tuning.prePlaced)}
      art={(s) => naturLivetArt[s.id]}
      alt={(s) => s.name}
      enabled={lifeLit === null}
      boardData={{ cycle: board.cycle.id, shape: tuning.shape, life: lifeLit === null ? undefined : 'on' }}
      zonesRef={zonesRef}
      zonesSx={{
        position: 'relative',
        display: 'block',
        ...slotSx,
        transition: reduce ? 'opacity 0.2s' : 'opacity 0.4s ease',
        opacity: leaving ? 0 : 1,
      }}
      overlay={
        // The arrows and the pre-placed first stage (not a drop zone) — one layer over the slot field.
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            left: `${field.x}px`,
            top: `${field.y}px`,
            width: `${field.w}px`,
            height: `${field.h}px`,
            pointerEvents: 'none',
            transition: reduce ? 'opacity 0.2s' : 'opacity 0.4s ease',
            opacity: leaving ? 0 : 1,
          }}
        >
          <svg width={field.w} height={field.h} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
            <defs>
              <marker id="lifeArrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M0 0 L10 5 L0 10 z" fill="#8D6E63" />
              </marker>
            </defs>
            {arrows.map((a, i) => (
              <line key={i} data-arrow={i} x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} stroke="#8D6E63" strokeWidth={Math.max(4, S * 0.05)} strokeLinecap="round" markerEnd="url(#lifeArrow)" />
            ))}
          </svg>
          {Array.from({ length: tuning.prePlaced }, (_, slot) => {
            const c = geo.centres[slot]
            if (!c) return null
            return (
              <Box key={slot} data-preplaced={slot} sx={{ position: 'absolute', left: `${c.x - S / 2}px`, top: `${c.y - S / 2}px`, width: `${S}px`, height: `${S}px` }}>
                {slotVisual(slot, { glowing: false, over: false, shake: false })}
              </Box>
            )
          })}
        </Box>
      }
      renderZone={(zone, { over, glowing, shake }) => slotVisual(slotIndexOf(zone.id), { glowing, over, shake })}
    />
  )
}

export default FraAegTilFroeGame
