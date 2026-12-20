// Hvor bor dyret? (`natur.dyr`, Natur PRD-01) — drag each Danish animal home: skov · mose · sø ·
// bondegård · strand · hav. The sort IS the lesson (classification); the feedback says WHY.
//
// Rules that live here (the engine's are in `sort/sortModel.ts`):
//   • One active animal at a time, asked about when it becomes active ("Hvor bor grisen?" — it names
//     the animal, never the habitat). A tap on ANY tray animal, or Hør igen, asks about it; a tap on an
//     animal already sitting in its home says where it lives ("Grisen bor på bondegården.") — owner,
//     2026-12-19: every tap on an animal is narrated, each line fitting where the animal is.
//   • Right home → the animal comes alive there and makes ITS sound (one press, one sound: the animal
//     call IS the verdict, no marimba). One animal = one task with live XP; the ceremony fires at the
//     seam. Wrong → spring-back cue; the 2nd miss on the same animal speaks its why line and lights the
//     true home(s) (D6). No line on a correct move.
//   • When the tray empties the placed animals leave together and a new tray comes; nothing
//     accumulates across trays (progress shows in the world only as ambient density).
//   • Never `await` narration in a drop handler: verdict → come-alive → `void speak` → a tracked fixed
//     dwell → hold once for `speechHoldMs`.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Box } from '@mui/material'
import { alpha, useTheme } from '@mui/material/styles'
import GameShell from '../../common/GameShell'
import type { GuideReaction } from '../../common/ThemeMascot'
import { useCelebration } from '../../common/CelebrationEffect'
import { NaturRepeatButton } from '../../common/RepeatButton'
import { SortBoard } from '../sort/SortBoard'
import { HabitatCard } from './HabitatCard'
import { cardGrid } from './cardGrid'
import { acceptingZones, createRun, dealTray, firstTry, type ResolveResult, type SortRun, type SortState } from '../sort/sortModel'
import { ANIMALS, HABITATS, HVOR_BOR_DYRET_TASKS, soundCueOf, NATUR_SOUND_CUES, worldScaleOf, type Animal, type Habitat } from '../../../config/natur/habitats'
import { HVOR_BOR_DYRET_INTRO, animalHomeLine, animalQuestionLine, habitatNameLine } from '../../../config/natur/naturPhrases'
import { naturDyrHintLine } from '../../../config/hintLines'
import { NATUR_DYR } from '../../../config/difficulty'
import { naturAnimalArt, naturPanelArt } from '../../../assets/games/natur'
import { useTaskRun } from '../../../hooks/useTaskRun'
import { useDifficulty } from '../../../hooks/useDifficulty'
import { useNeverFailHint } from '../../../hooks/useNeverFailHint'
import { useReducedMotion } from '../../../hooks/useReducedMotion'
import { TapBounce } from '../../common/TapBounce'
import { playTapBounce } from '../../common/tapBounceMotion'
import { useSimplifiedAudioHook } from '../../../hooks/useSimplifiedAudio'
import { sfx, type SfxCue } from '../../../services/sfxClient'
import { mascotBus } from '../../../services/mascotBus'
import { DWELL_CORRECT, speechHoldMs } from '../../../theme/motion'
import { PHONE_LANDSCAPE, PHONE_PORTRAIT } from '../../../theme/phoneMedia'

type AnimalItem = Animal & { homes: readonly Habitat[] }

/** How long the placed animals take to leave before the next tray slides in. */
const TRAY_SWAP_MS = 650

// THE TRAY'S ANIMAL SIZE — one size for every animal in it (owner, 2026-12-19: "the same size and fill as
// much as possible"). The active one is marked by a spotlight under it, not by being bigger. Bounded by
// the tray's height (the band is 22vh, capped 190px) AND by its width shared among the tray's slots
// (`--slots` = the tray size; 240px is the Hør igen pill + margins), so five fit on a portrait iPad.
const TRAY_ANIMAL = 'min(calc(min(22vh, 190px) * 0.8), calc((100vw - 240px) / var(--slots) - 12px), 160px)'
const TRAY_ANIMAL_PHONE = 'min(78px, calc((100vw - 200px) / var(--slots) - 8px))'
// Phone portrait stacks the pill ABOVE the row, so the row gets the whole width.
// …and bounded by the stacked tray's height too (26vh minus the pill + gaps), or a short phone pushes the
// row out of the tray (measured at 375×667, Let).
const TRAY_ANIMAL_PHONE_PORTRAIT = 'min(100px, calc((100vw - 24px) / var(--slots) - 8px), calc(26vh - 74px))'

const HvorBorDyretGame: React.FC = () => {
  // The cards stand on the app's OWN world, in the active skin (owner, 2026-12-19: every theme) — under a
  // calm wash of that skin's own background colour (~90%), so only a hint of the theme shows through and
  // the cards and animals carry the focus (owner: the world behind was "too noisy"). The wash is light on
  // every skin, so the header takes its light-surface colours (`lightScene`).
  const muiTheme = useTheme()
  const wash = muiTheme.palette.background.default
  const reduce = useReducedMotion()
  const level = useDifficulty('natur')
  const tuning = NATUR_DYR[level]
  const audio = useSimplifiedAudioHook({ componentId: 'HvorBorDyretGame', autoInitialize: false })
  const run = useTaskRun({ tasksInRound: HVOR_BOR_DYRET_TASKS, gameId: 'natur.dyr' })
  const { celebrateTier, showCelebration, celebrationIntensity, celebrationDuration, stopCelebration } = useCelebration()
  // The never-fail hint's glow state. WHEN it trips is the engine's (`hintNow` at exactly the 2nd miss
  // of an item — sortModel.ts), so the hook is only the shared "what is lit" state + reset.
  const { hint: litZones, setHint: setLitZones, reset: resetHint } = useNeverFailHint<string[]>()

  // The board is rebuilt when the level changes (habitats, pool and tray all move with it).
  const board: SortRun<AnimalItem> = useMemo(
    () => createRun({ pool: ANIMALS as AnimalItem[], zones: tuning.habitats.map((id) => ({ id })), traySize: tuning.tray, window: HVOR_BOR_DYRET_TASKS }),
    [tuning],
  )
  const [state, setState] = useState<SortState<AnimalItem>>(() => dealTray(board))
  const [gameReady, setGameReady] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [shakeZone, setShakeZone] = useState<string | null>(null)
  const [justPlaced, setJustPlaced] = useState<string | null>(null)
  const [guideReaction, setGuideReaction] = useState<GuideReaction>(null)

  const isAdvancing = useRef(false)
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([])
  const mounted = useRef(true)
  const welcomeDone = useRef(false)
  const lastNamed = useRef<string | null>(null)
  // Which animal the hint glow belongs to (the one that just missed twice).
  const litFor = useRef<string | null>(null)
  // Set by ANY child action. The welcome's own follow-up (the first name) must never speak after it:
  // it would cut off whatever the action started — measured cutting the why line off after 0.47 s.
  const interacted = useRef(false)
  const later = (fn: () => void, ms: number) => { timers.current.push(setTimeout(() => { if (mounted.current) fn() }, ms)) }

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; timers.current.forEach(clearTimeout); timers.current = [] }
  }, [])

  // The animal sounds are lazy cues (they only matter here) — start loading them now.
  useEffect(() => { sfx.warm(NATUR_SOUND_CUES.map((c): SfxCue => `natur-${c}`)) }, [])

  // A level change rebuilds the board; deal a fresh tray from it (skips the first render).
  const firstBoard = useRef(board)
  useEffect(() => {
    if (firstBoard.current === board) return
    firstBoard.current = board
    isAdvancing.current = false
    resetHint()
    setState(dealTray(board))
  }, [board, resetHint])

  // EVERY tray animal can be dragged (owner, 2026-12-19). A TAP on one selects it (and asks about it), so a
  // tap on a habitat can place it — the tap alternative the drag-and-drop rules require.
  const [selectedId, setSelectedId] = useState<string | null>(null)
  // Touch feedback (owner, 2026-12-19): the last tapped thing and a counter that replays its bounce.
  const [tapPulse, setTapPulse] = useState<{ id: string; n: number }>({ id: '', n: 0 })
  const pulse = (id: string) => setTapPulse((p) => ({ id, n: p.n + 1 }))
  const pulseOf = (id: string) => (tapPulse.id === id ? tapPulse.n : 0)

  const speakQuestion = (a: Animal) => {
    lastNamed.current = a.id
    audio.updateUserInteraction()
    void audio.speak(animalQuestionLine(a)).catch(() => {})
  }

  // The welcome (the game's intro line). The board is visible and answerable at once (game-dev rule
  // 1–2); the welcome is not awaited by anything the child does.
  useEffect(() => {
    setGameReady(true)
    if (!audio.isAudioReady || welcomeDone.current) return
    welcomeDone.current = true
    // A child who already acted (audio unlocks on that first gesture) gets no late intro: a correct drop
    // would otherwise hold its advance for the whole line (Natur PRD-02 ring probe, 2026-12-20).
    if (interacted.current) return
    void (async () => {
      try { await audio.playGameWelcome('naturdyr') } catch { /* ignore */ }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audio.isAudioReady])


  const reactGuide = (r: GuideReaction) => { setGuideReaction(r); later(() => setGuideReaction(null), 1100) }

  const nextTray = () => {
    setLeaving(true)
    later(() => {
      setLeaving(false)
      setJustPlaced(null)
      resetHint()
      setState(dealTray(board))
      setSelectedId(null)
      isAdvancing.current = false
    }, reduce ? 200 : TRAY_SWAP_MS)
  }

  const onResolved = (result: ResolveResult<AnimalItem>, item: AnimalItem, zone: { id: string }) => {
    if (isAdvancing.current) return
    interacted.current = true
    audio.updateUserInteraction()
    if (result.verdict === 'wrong') {
      // One press, one sound: the spring-back cue is the verdict. The 2nd miss names WHY and lights home.
      sfx.play('spring-back')
      setState(result.state)
      setShakeZone(zone.id)
      later(() => setShakeZone(null), 450)
      reactGuide('think')
      if (result.hintNow) {
        setLitZones(acceptingZones(board, result.state, item.id).map((z) => z.id))
        litFor.current = item.id
        // The glow fades on its own (useNeverFailHint, app-wide, HINT_FADE_MS).
        mascotBus.emit('hint')
        void audio.speak(naturDyrHintLine(item)).catch(() => {})
      } else {
        // Owner 2026-12-20: what is pressed is always SAID — the chosen place is named on a miss too.
        void audio.speak(habitatNameLine(zone.id as Habitat)).catch(() => {})
      }
      return
    }
    // Correct: the verdict, then the come-alive, then the animal's own sound — synchronously.
    isAdvancing.current = true
    const wasFirstTry = firstTry(result.state, item.id)
    setState(result.state)
    setLitZones(null)
    setSelectedId(null)
    setJustPlaced(item.id)
    audio.cancelCurrentAudio()
    sfx.play(`natur-${soundCueOf(item)}`)
    void audio.speak(habitatNameLine(zone.id as Habitat)).catch(() => {}) // the home it went to, said
    reactGuide('cheer')
    const advance = (held: boolean) => {
      const hold = held ? 0 : speechHoldMs(audio)
      if (hold) { later(() => advance(true), hold); return }
      stopCelebration()
      // THE SEAM: one animal = one task; a crossing plays the ceremony before the board moves on.
      const r = run.completeTask(wasFirstTry)
      if (r.streak > 0 && r.streak % 3 === 0 && !r.crossedLevel) {
        celebrateTier('streak')
        mascotBus.emit('streak')
      }
      run.thenContinue(() => {
        if (!mounted.current) return
        resetHint()
        if (result.state.trayDone) nextTray()
        else isAdvancing.current = false
      })
    }
    later(() => advance(false), DWELL_CORRECT())
  }

  const animalImg = (a: Animal, size: string) => (
    <Box
      component="img"
      src={naturAnimalArt[a.id]}
      alt={a.name}
      draggable={false}
      sx={{ width: size, height: size, objectFit: 'contain', display: 'block', pointerEvents: 'none', userSelect: 'none', filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.25))' }}
    />
  )

  // THE CARD GRID (owner, 2026-12-19: framed habitat cards). Sized from the room the zones really have,
  // measured — never a tuned percentage — so every level, orientation and phone gets its largest cards.
  const zonesRef = useRef<HTMLDivElement | null>(null)
  const [field, setField] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = zonesRef.current
    if (!el) return
    const measure = () => {
      const cs = getComputedStyle(el)
      setField({
        w: el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
        h: el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom),
      })
    }
    // Measured SYNCHRONOUSLY before the first paint (a layout effect's setState re-renders before the
    // browser paints) — waiting for the observer's first callback painted one frame of the unmeasured
    // fallback, all cards in one tall row, before they snapped into the grid (owner, 2026-12-19).
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const gap = field.w < 600 ? 12 : 20
  const grid = cardGrid(tuning.habitats.length, field.w, field.h, gap)
  // A placed animal's base size follows the CARD, so it reads the same in a big Let card and a small
  // Svær one; WORLD_SCALE then sets the real-world proportion around it.
  const placedBase = Math.max(48, Math.min(grid.cardH * 0.34, grid.cardW * 0.4, 130))

  const placedIn = (habitat: string) =>
    state.placed.filter((p) => p.zoneId === habitat).map((p) => state.tray.find((a) => a.id === p.itemId)!).filter(Boolean)

  return (
    <GameShell
      categoryId="natur"
      title="Hvor bor dyret?"
      fullBleed
      lightScene
      guide={false}
      guideReaction={guideReaction}
      celebration={{ show: showCelebration, intensity: celebrationIntensity, duration: celebrationDuration, onComplete: stopCelebration }}
    >
      <Box
        data-natur-board
        sx={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          background: `linear-gradient(180deg, ${alpha(wash, 0.86)} 0%, ${alpha(wash, 0.94)} 100%)`,
        }}
      >
        <SortBoard<AnimalItem>
          run={board}
          state={state}
          enabled={gameReady && !leaving}
          onResolved={onResolved}
          selectedId={selectedId}
          onPickUp={(a) => {
            audio.cancelCurrentAudio()
            sfx.play('pick-up')
            // A different animal picked up: the previous one's hint glow no longer applies.
            if (litFor.current && litFor.current !== a.id) { setLitZones(null); litFor.current = null }
          }}
          zonesRef={zonesRef}
          // The cards stand on the soft shared sky, in the grid `cardGrid` chose. The top padding keeps
          // them clear of the floating header (fullBleed).
          zonesSx={{
            display: 'grid',
            gridTemplateColumns: `repeat(${grid.cols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${grid.rows}, minmax(0, 1fr))`,
            gap: `${gap}px`,
            // Clear of the floating header's controls (back, ring, name pill, feedback): the probe measured
            // the top cards under them at 76px on landscape iPads.
            pt: 'calc(env(safe-area-inset-top) + 96px)',
            pb: '16px',
            px: 'max(20px, env(safe-area-inset-left))',
            [PHONE_LANDSCAPE]: { pt: '58px', pb: '8px' },
          }}
          onItemTap={(a) => { interacted.current = true; pulse(`item:${a.id}`); setSelectedId(a.id); speakQuestion(a) }}
          onZonePress={(z) => pulse(`zone:${z.id}`)}
          // A card tapped with no animal selected names its place: "Skoven" (owner, 2026-12-19).
          onZoneTap={(z) => {
            interacted.current = true
            audio.updateUserInteraction()
            void audio.speak(habitatNameLine(z.id as Habitat)).catch(() => {})
          }}
          renderZone={(zone, { over }) => (
            <TapBounce pulse={pulseOf(`zone:${zone.id}`)} kind="press" reduce={reduce} sx={{ flex: 1, display: 'flex', minWidth: 0 }}>
            <HabitatCard
              panel={naturPanelArt[zone.id]}
              name={zone.id}
              glowing={!!litZones?.includes(zone.id)}
              over={over}
              shake={shakeZone === zone.id}
              reduce={reduce}
            >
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
                  <Box
                    key={a.id}
                    data-placed={a.id}
                    // A tap on a sitting animal SAYS where it lives — and is consumed here, so it can never
                    // also reach the zone underneath and place the active animal.
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation()
                      // The bounce goes on the animal's own image layer, not this box (its hop owns it).
                      playTapBounce(e.currentTarget.firstElementChild as HTMLElement | null, 'boing', reduce)
                      interacted.current = true
                      audio.updateUserInteraction()
                      void audio.speak(animalHomeLine(a, zone.id as Habitat)).catch(() => {})
                    }}
                    sx={{
                      cursor: 'pointer',
                      '@keyframes naturHop': {
                        '0%': { transform: 'translateY(0) scale(0.6)', opacity: 0 },
                        '45%': { transform: 'translateY(-22px) scale(1.06)', opacity: 1 },
                        '70%': { transform: 'translateY(0) scale(0.97)' },
                        '85%': { transform: 'translateY(-6px) scale(1.01)' },
                        '100%': { transform: 'translateY(0) scale(1)', opacity: 1 },
                      },
                      '@keyframes naturFadeIn': { from: { opacity: 0 }, to: { opacity: 1 } },
                      animation: justPlaced === a.id ? (reduce ? 'naturFadeIn 0.3s ease-out' : 'naturHop 1.1s ease-out') : 'none',
                    }}
                  >
                    {/* Real-world proportions in the landscape (WORLD_SCALE), around a medium animal. */}
                    {animalImg(a, `${Math.round(placedBase * worldScaleOf(a.id))}px`)}
                  </Box>
                ))}
              </Box>
            </HabitatCard>
            </TapBounce>
          )}
          renderItem={(a, { selected }) => (
            <Box
              data-tray-slot={selected ? 'selected' : 'idle'}
              sx={{
                position: 'relative',
                width: TRAY_ANIMAL,
                height: TRAY_ANIMAL,
                [PHONE_LANDSCAPE]: { width: TRAY_ANIMAL_PHONE, height: TRAY_ANIMAL_PHONE },
                [PHONE_PORTRAIT]: { width: TRAY_ANIMAL_PHONE_PORTRAIT, height: TRAY_ANIMAL_PHONE_PORTRAIT },
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                // The SELECTED animal's spotlight (after a tap): a soft warm pool UNDER it (a sibling layer —
                // never a transform on the draggable). Every animal is equally movable otherwise.
                '&::before': selected
                  ? { content: '""', position: 'absolute', inset: '-6%', borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(255,255,255,0.95), rgba(255,236,170,0.55) 55%, rgba(255,236,170,0) 100%)', zIndex: 0 }
                  : undefined,
              }}
            >
              <TapBounce pulse={pulseOf(`item:${a.id}`)} kind="boing" reduce={reduce} sx={{ position: 'relative', zIndex: 1, width: '100%', height: '100%' }}>
                {animalImg(a, '100%')}
              </TapBounce>
            </Box>
          )}
          renderTray={(items) => (
            <Box
              data-natur-tray
              style={{ ['--slots' as string]: String(tuning.tray) }}
              sx={{
                flex: '0 0 auto',
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: { xs: 1.5, md: 3 },
                height: 'clamp(112px, 22vh, 190px)',
                pb: 'env(safe-area-inset-bottom)',
                px: 'max(12px, env(safe-area-inset-left))',
                background: 'linear-gradient(180deg, rgba(244,236,214,0.92) 0%, rgba(226,212,178,0.98) 100%)',
                boxShadow: '0 -6px 18px rgba(60,40,10,0.18)',
                borderTop: '3px solid rgba(255,255,255,0.7)',
                [PHONE_LANDSCAPE]: { height: '96px' },
                [PHONE_PORTRAIT]: { flexDirection: 'column', gap: '6px', justifyContent: 'center', height: 'clamp(140px, 26vh, 220px)' },
                transition: reduce ? 'opacity 0.2s' : 'opacity 0.35s ease',
                opacity: leaving ? 0.4 : 1,
              }}
            >
              {/* In flow, not absolute: the animal row centres in what is LEFT, so it can never run under it. */}
              <Box sx={{ flex: '0 0 auto' }}>
                {/* Hør igen repeats the game's INTRO — the same line the arrival speaks (owner, 2026-12-19);
                    the per-animal question belongs to a tap on the animal itself. */}
                <NaturRepeatButton
                  onClick={() => {
                    interacted.current = true
                    audio.updateUserInteraction()
                    void audio.speak(HVOR_BOR_DYRET_INTRO).catch(() => {})
                  }}
                  disabled={false}
                />
              </Box>
              <Box sx={{ flex: '1 1 auto', minWidth: 0, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px', [PHONE_LANDSCAPE]: { gap: '8px' }, [PHONE_PORTRAIT]: { flex: '0 0 auto', width: '100%', gap: '8px' } }}>
                {items}
              </Box>
            </Box>
          )}
        />
        {/* Habitat names for the adult reading along (aria), never spoken as a giveaway. */}
        <Box component="span" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
          {tuning.habitats.map((h) => HABITATS[h].name).join(', ')}
        </Box>
      </Box>
    </GameShell>
  )
}

export default HvorBorDyretGame
