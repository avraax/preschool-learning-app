// Fra æg til frø (`natur.livet`, Natur PRD-02 E3) — put the stages of a life cycle in order. Children in
// K–2 often hold an incomplete cycle and leave out the egg; sequencing the stages IS the lesson.
//
//   Let     3 stages on a path, the first already placed
//   Normal  the full cycle on a path, nothing placed
//   Svær    the full cycle as a RING — the grown animal lays the egg again; any rotation is right
//
// Rules that live here (the order-aware accepts are `lineAccepts` / `ringAccepts` in sortModel.ts):
//   • One cycle at a time, dealt from a bag of cycles that never repeats one back-to-back. Each cycle is
//     its own sort run (its slot count differs: høne is 3 stages, the rest 4).
//   • The slots carry NO picture, silhouette or name of their stage (§5) — only a number and the arrows.
//   • A tray tap selects a stage and asks "Hvornår kommer haletudsen?"; a tap on a slot places it.
//   • Right slot → the stage settles there with the house `correct` cue (one press, one sound). Wrong →
//     spring-back; the 2nd miss names the neighbours ("Haletudsen kommer efter frøæggene og før frøen.")
//     and lights the slot it belongs on — on a ring that is the COMPUTED slot, not slot k.
//   • The last correct stage starts the LIFE ANIMATION under the advance lock: the stages light up in
//     order along the arrows with the chime, and only then does the seam (ceremony) run and the next
//     cycle slide in (§4.3). A drop during it is ignored (the board is disabled).
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Box } from '@mui/material'
import { alpha, useTheme } from '@mui/material/styles'
import GameShell from '../../common/GameShell'
import type { GuideReaction } from '../../common/ThemeMascot'
import { useCelebration } from '../../common/CelebrationEffect'
import { NaturRepeatButton } from '../../common/RepeatButton'
import { SortBoard } from '../sort/SortBoard'
import {
  acceptingZones,
  createRun,
  dealTray,
  firstTry,
  lineAccepts,
  ringAccepts,
  slotIndexOf,
  slotZones,
  type OrderedItem,
  type ResolveResult,
  type SortRun,
  type SortState,
} from '../sort/sortModel'
import { slotGeometry } from './lifeLayout'
import { FRA_AEG_TIL_FROE_TASKS, LIVET_SOUND_CUES, cycleById, makeCycleDealer, stagesFor, type CycleId, type LifeCycle, type Stage } from '../../../config/natur/lifeCycles'
import { FRA_AEG_TIL_FROE_INTRO, FRA_AEG_TIL_FROE_TITLE, stageNameLine, stageQuestionLine } from '../../../config/natur/naturPhrases'
import { naturLivetHintLine } from '../../../config/hintLines'
import { NATUR_LIVET } from '../../../config/difficulty'
import { naturLivetArt } from '../../../assets/games/natur'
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

type StageItem = Stage & OrderedItem

/** Each stage's light-up in the life animation; the whole run is n × this (≈ 2.5 s for 4). */
const LIFE_STEP_MS = 620
const CYCLE_SWAP_MS = 500

const TRAY_ITEM = 'min(calc(min(22vh, 190px) * 0.8), calc((100vw - 240px) / var(--slots) - 12px), 150px)'
const TRAY_ITEM_PHONE = 'min(78px, calc((100vw - 200px) / var(--slots) - 8px))'
const TRAY_ITEM_PHONE_PORTRAIT = 'min(100px, calc((100vw - 24px) / var(--slots) - 8px), calc(26vh - 74px))'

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
  const muiTheme = useTheme()
  const wash = muiTheme.palette.background.default
  const reduce = useReducedMotion()
  const level = useDifficulty('natur')
  const tuning = NATUR_LIVET[level]
  const audio = useSimplifiedAudioHook({ componentId: 'FraAegTilFroeGame', autoInitialize: false })
  const run = useTaskRun({ tasksInRound: FRA_AEG_TIL_FROE_TASKS, gameId: 'natur.livet' })
  const { celebrateTier, showCelebration, celebrationIntensity, celebrationDuration, stopCelebration } = useCelebration()
  const { hint: litZones, setHint: setLitZones, reset: resetHint } = useNeverFailHint<string[]>()

  // The dealer is rebuilt with the level (its cycles change); each deal builds that cycle's own run.
  const dealer = useMemo(() => makeCycleDealer(tuning.cycles), [tuning])
  const deal = () => buildCycle(dealer.next(), tuning.short, tuning.shape, tuning.prePlaced)
  const [board, setBoard] = useState<CycleBoard>(deal)
  const [state, setState] = useState<SortState<StageItem>>(() => dealTray(board.run))
  const [gameReady, setGameReady] = useState(false)
  const [swapping, setSwapping] = useState(false)
  // The life animation: which stage (by index) is lit right now, or null.
  const [lifeLit, setLifeLit] = useState<number | null>(null)
  const [shakeZone, setShakeZone] = useState<string | null>(null)
  const [justPlaced, setJustPlaced] = useState<string | null>(null)
  const [guideReaction, setGuideReaction] = useState<GuideReaction>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [tapPulse, setTapPulse] = useState<{ id: string; n: number }>({ id: '', n: 0 })
  const pulse = (id: string) => setTapPulse((p) => ({ id, n: p.n + 1 }))
  const pulseOf = (id: string) => (tapPulse.id === id ? tapPulse.n : 0)

  const isAdvancing = useRef(false)
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([])
  const mounted = useRef(true)
  const welcomeDone = useRef(false)
  // Set by ANY child action. Audio unlocks on the first gesture, so on a cold start the welcome would
  // begin AFTER that gesture — and if it was a correct drop, the advance then held for the whole intro
  // and swallowed the next drops (found by the ring probe, 2026-12-20). Once the child has acted, the
  // welcome is skipped; Hør igen still says it.
  const interacted = useRef(false)
  const litFor = useRef<string | null>(null)
  const later = (fn: () => void, ms: number) => { timers.current.push(setTimeout(() => { if (mounted.current) fn() }, ms)) }

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; timers.current.forEach(clearTimeout); timers.current = [] }
  }, [])

  useEffect(() => { sfx.warm(LIVET_SOUND_CUES.map((c): SfxCue => `natur-${c}`)) }, [])
  // Warm every stage picture of the level's cycles, so a new cycle never shows an empty slot.
  useEffect(() => {
    for (const id of tuning.cycles) for (const s of cycleById(id).stages) new Image().src = naturLivetArt[s.id]
  }, [tuning])

  const startCycle = (b: CycleBoard) => {
    setBoard(b)
    setState(dealTray(b.run))
    setSelectedId(null)
    setJustPlaced(null)
    setLifeLit(null)
    resetHint()
  }

  // A level change deals a fresh cycle from the new dealer (skips the first render).
  const firstDealer = useRef(dealer)
  useEffect(() => {
    if (firstDealer.current === dealer) return
    firstDealer.current = dealer
    timers.current.forEach(clearTimeout)
    timers.current = []
    isAdvancing.current = false
    setSwapping(false)
    startCycle(deal())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dealer])

  useEffect(() => {
    setGameReady(true)
    if (!audio.isAudioReady || welcomeDone.current) return
    welcomeDone.current = true
    if (interacted.current) return
    void (async () => {
      try { await audio.playGameWelcome('naturlivet') } catch { /* ignore */ }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audio.isAudioReady])

  const reactGuide = (r: GuideReaction) => { setGuideReaction(r); later(() => setGuideReaction(null), 1100) }

  const nextCycle = () => {
    setSwapping(true)
    later(() => {
      startCycle(deal())
      setSwapping(false)
      isAdvancing.current = false
    }, reduce ? 200 : CYCLE_SWAP_MS)
  }

  // The life animation: each stage lights up in order along the arrows, then `done`.
  const playLife = (done: () => void) => {
    const n = board.list.length
    sfx.play('natur-livet-chime')
    mascotBus.emit('streak')
    if (reduce) {
      setLifeLit(n - 1)
      later(done, 900)
      return
    }
    for (let i = 0; i < n; i++) later(() => setLifeLit(i), i * LIFE_STEP_MS)
    later(done, n * LIFE_STEP_MS + 300)
  }

  const onResolved = (result: ResolveResult<StageItem>, item: StageItem, zone: { id: string }) => {
    interacted.current = true
    if (isAdvancing.current) return
    audio.updateUserInteraction()
    if (result.verdict === 'wrong') {
      sfx.play('spring-back')
      setState(result.state)
      setShakeZone(zone.id)
      later(() => setShakeZone(null), 450)
      reactGuide('think')
      if (result.hintNow) {
        // On a ring this is the COMPUTED slot (s₀ + k − k₀), never slot k (§4.3).
        setLitZones(acceptingZones(board.run, result.state, item.id).map((z) => z.id))
        litFor.current = item.id
        mascotBus.emit('hint')
        void audio.speak(naturLivetHintLine(board.cycle, board.list, item.index, tuning.shape)).catch(() => {})
      } else {
        // Owner 2026-12-20: what is pressed is always SAID — the chosen place is named on a miss too.
        void audio.speakNumber(slotIndexOf(zone.id) + 1).catch(() => {})
      }
      return
    }
    isAdvancing.current = true
    const wasFirstTry = firstTry(result.state, item.id)
    setState(result.state)
    setLitZones(null)
    setSelectedId(null)
    setJustPlaced(item.id)
    audio.cancelCurrentAudio()
    sfx.play('correct')
    void audio.speak(stageNameLine(item)).catch(() => {}) // the stage that landed, said
    reactGuide('cheer')
    const advance = (held: boolean) => {
      const hold = held ? 0 : speechHoldMs(audio)
      if (hold) { later(() => advance(true), hold); return }
      stopCelebration()
      // One stage = one task (a pre-placed stage is not one); the seam runs AFTER the life animation.
      const r = run.completeTask(wasFirstTry)
      if (r.streak > 0 && r.streak % 3 === 0 && !r.crossedLevel && !result.state.trayDone) celebrateTier('streak')
      const go = () => run.thenContinue(() => {
        if (!mounted.current) return
        resetHint()
        if (result.state.trayDone) nextCycle()
        else isAdvancing.current = false
      })
      if (result.state.trayDone) playLife(go)
      else go()
    }
    later(() => advance(false), DWELL_CORRECT())
  }

  const stageImg = (s: Stage, size: string) => (
    <Box
      component="img"
      src={naturLivetArt[s.id]}
      alt={s.name}
      draggable={false}
      sx={{ width: size, height: size, objectFit: 'contain', display: 'block', pointerEvents: 'none', userSelect: 'none', filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.25))' }}
    />
  )

  // THE SLOT FIELD — measured (never a tuned percentage); slots and arrows are placed from slotGeometry.
  const zonesRef = useRef<HTMLDivElement | null>(null)
  const [field, setField] = useState({ w: 0, h: 0, x: 0, y: 0, pl: 0, pt: 0 })
  useLayoutEffect(() => {
    const el = zonesRef.current
    if (!el) return
    const measure = () => {
      const cs = getComputedStyle(el)
      const pl = parseFloat(cs.paddingLeft)
      const pt = parseFloat(cs.paddingTop)
      setField({
        w: el.clientWidth - pl - parseFloat(cs.paddingRight),
        h: el.clientHeight - pt - parseFloat(cs.paddingBottom),
        x: el.offsetLeft + pl,
        y: el.offsetTop + pt,
        pl,
        pt,
      })
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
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
        sx={{
          position: 'relative',
          width: '100%',
          height: '100%',
          borderRadius: '50%',
          // A stepping stone on the path, a lily pad on the ring — no stage picture, only the number.
          background: ringMode
            ? 'radial-gradient(circle at 40% 35%, #A5D6A7 0%, #66BB6A 70%, #43A047 100%)'
            : 'radial-gradient(circle at 40% 35%, #EFEBE9 0%, #BCAAA4 75%, #A1887F 100%)',
          boxShadow: opts.glowing
            ? '0 0 0 6px rgba(255, 200, 40, 0.95), 0 8px 18px rgba(60,40,10,0.25)'
            : opts.over
              ? '0 0 0 5px rgba(255,255,255,0.95), 0 8px 18px rgba(60,40,10,0.25)'
              : '0 6px 14px rgba(60,40,10,0.22)',
          transition: 'box-shadow 0.2s ease',
          '@keyframes slotGlow': { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.6 } },
          '@keyframes slotShake': {
            '0%, 100%': { transform: 'translateX(0)' },
            '20%, 60%': { transform: 'translateX(-6px)' },
            '40%, 80%': { transform: 'translateX(6px)' },
          },
          animation: opts.shake && !reduce ? 'slotShake 0.42s ease-in-out' : opts.glowing && !reduce ? 'slotGlow 1.1s ease-in-out infinite' : 'none',
        }}
      >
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
          <Box
            data-on-slot={s.id}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              // A tap on a placed stage names it — consumed, so it never also reaches the slot.
              e.stopPropagation()
              playTapBounce(e.currentTarget.firstElementChild as HTMLElement | null, 'boing', reduce)
              audio.updateUserInteraction()
              void audio.speak(stageNameLine(s)).catch(() => {})
            }}
            sx={{
              position: 'absolute',
              inset: '6%',
              cursor: 'pointer',
              '@keyframes stageSettle': {
                '0%': { transform: 'translateY(-18px) scale(0.7)', opacity: 0 },
                '55%': { transform: 'translateY(3px) scale(1.06)', opacity: 1 },
                '100%': { transform: 'translateY(0) scale(1)', opacity: 1 },
              },
              '@keyframes stageLife': {
                '0%': { transform: 'scale(1)' },
                '40%': { transform: 'scale(1.18)' },
                '100%': { transform: 'scale(1)' },
              },
              animation:
                lifeLit === s.index && !reduce
                  ? `stageLife ${LIFE_STEP_MS}ms ease-out`
                  : justPlaced === s.id && !reduce
                    ? 'stageSettle 0.7s ease-out'
                    : 'none',
            }}
          >
            {stageImg(s, '100%')}
          </Box>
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
    <GameShell
      categoryId="natur"
      title={FRA_AEG_TIL_FROE_TITLE}
      fullBleed
      lightScene
      guide={false}
      guideReaction={guideReaction}
      celebration={{ show: showCelebration, intensity: celebrationIntensity, duration: celebrationDuration, onComplete: stopCelebration }}
    >
      <Box
        data-natur-board
        data-cycle={board.cycle.id}
        data-shape={tuning.shape}
        data-life={lifeLit === null ? undefined : 'on'}
        sx={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          background: `linear-gradient(180deg, ${alpha(wash, 0.86)} 0%, ${alpha(wash, 0.94)} 100%)`,
        }}
      >
        {/* The arrows and the pre-placed first stage (not a drop zone) — one layer over the slot field. */}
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
            opacity: swapping ? 0 : 1,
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
        <SortBoard<StageItem>
          run={board.run}
          state={state}
          enabled={gameReady && !swapping && lifeLit === null}
          onResolved={onResolved}
          selectedId={selectedId}
          onPickUp={(s) => {
            interacted.current = true
            audio.cancelCurrentAudio()
            sfx.play('pick-up')
            if (litFor.current && litFor.current !== s.id) { setLitZones(null); litFor.current = null }
          }}
          zonesRef={zonesRef}
          zonesSx={{
            position: 'relative',
            display: 'block',
            ...slotSx,
            pt: 'calc(env(safe-area-inset-top) + 96px)',
            pb: '16px',
            px: 'max(20px, env(safe-area-inset-left))',
            [PHONE_LANDSCAPE]: { pt: '58px', pb: '8px' },
            transition: reduce ? 'opacity 0.2s' : 'opacity 0.4s ease',
            opacity: swapping ? 0 : 1,
          }}
          onItemTap={(s) => {
            interacted.current = true
            pulse(`item:${s.id}`)
            setSelectedId(s.id)
            audio.updateUserInteraction()
            void audio.speak(stageQuestionLine(s)).catch(() => {})
          }}
          onZonePress={(z) => pulse(`zone:${z.id}`)}
          onZoneTap={(z) => {
            // Nothing picked up: the slot says its own number (what is pressed is always said).
            interacted.current = true
            audio.updateUserInteraction()
            void audio.speakNumber(slotIndexOf(z.id) + 1).catch(() => {})
          }}
          renderZone={(zone, { over }) => (
            <TapBounce pulse={pulseOf(`zone:${zone.id}`)} kind="press" reduce={reduce} sx={{ flex: 1, display: 'flex', minWidth: 0 }}>
              {slotVisual(slotIndexOf(zone.id), { glowing: !!litZones?.includes(zone.id), over, shake: shakeZone === zone.id })}
            </TapBounce>
          )}
          renderItem={(s, { selected }) => (
            <Box
              data-tray-slot={selected ? 'selected' : 'idle'}
              sx={{
                position: 'relative',
                width: TRAY_ITEM,
                height: TRAY_ITEM,
                [PHONE_LANDSCAPE]: { width: TRAY_ITEM_PHONE, height: TRAY_ITEM_PHONE },
                [PHONE_PORTRAIT]: { width: TRAY_ITEM_PHONE_PORTRAIT, height: TRAY_ITEM_PHONE_PORTRAIT },
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                '&::before': selected
                  ? { content: '""', position: 'absolute', inset: '-6%', borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(255,255,255,0.95), rgba(255,236,170,0.55) 55%, rgba(255,236,170,0) 100%)', zIndex: 0 }
                  : undefined,
              }}
            >
              <TapBounce pulse={pulseOf(`item:${s.id}`)} kind="boing" reduce={reduce} sx={{ position: 'relative', zIndex: 1, width: '100%', height: '100%' }}>
                {stageImg(s, '100%')}
              </TapBounce>
            </Box>
          )}
          renderTray={(items) => (
            <Box
              data-natur-tray
              style={{ ['--slots' as string]: String(Math.max(3, n - tuning.prePlaced)) }}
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
              }}
            >
              <Box sx={{ flex: '0 0 auto' }}>
                <NaturRepeatButton
                  onClick={() => {
                    audio.updateUserInteraction()
                    void audio.speak(FRA_AEG_TIL_FROE_INTRO).catch(() => {})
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
      </Box>
    </GameShell>
  )
}

export default FraAegTilFroeGame
