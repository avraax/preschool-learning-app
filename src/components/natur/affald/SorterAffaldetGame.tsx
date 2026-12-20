// Sorter affaldet (`natur.affald`, Natur PRD-02) — drag each piece of household waste into the Danish
// bin it belongs in. The sort IS the lesson; the 2nd-miss line says what happens to it next.
//
// Rules that live here (the engine's are in `sort/sortModel.ts`, the facts in `config/natur/affald.ts`):
//   • Every tray item can be dragged; a TAP selects it and asks "Hvor skal bananskrællen hen?" (never
//     the bin), so a tap on a bin can place it (tap parity). A bin tapped with nothing selected names
//     itself ("Madaffald").
//   • Right bin → the item drops in, the bin gulps, and its MATERIAL sound plays — the sound is the
//     verdict (one press, one sound). One item = one task with live XP; the ceremony fires at the seam.
//   • Wrong → spring-back; the 2nd miss on the same item speaks the why line (fraction + what happens
//     next) and lights the right bin.
//   • Never `await` narration in a drop handler: verdict → come-alive → sound → tracked fixed dwell →
//     hold once for `speechHoldMs`.
//   • The bins are drawn as clay renders with an EMPTY label, and our own vector pictogram is laid on
//     the label's measured plate (BIN_PLATES, perspective-mapped; re-derived by a test).
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Box } from '@mui/material'
import { alpha, useTheme } from '@mui/material/styles'
import GameShell from '../../common/GameShell'
import type { GuideReaction } from '../../common/ThemeMascot'
import { useCelebration } from '../../common/CelebrationEffect'
import { NaturRepeatButton } from '../../common/RepeatButton'
import { SortBoard } from '../sort/SortBoard'
import { acceptingZones, createRun, dealTray, firstTry, type ResolveResult, type SortRun, type SortState } from '../sort/sortModel'
import { AffaldPictogram } from './AffaldPictogram'
import { BIN_PLATES, binRowStarts, binRows, plateTransform } from './binLayout'
import { AFFALD_SOUND_CUES, SORTER_AFFALDET_TASKS, WASTE_ITEMS, affaldCueOf, type Fraction, type WasteItem } from '../../../config/natur/affald'
import { SORTER_AFFALDET_INTRO, SORTER_AFFALDET_TITLE, fractionNameLine, wasteQuestionLine } from '../../../config/natur/naturPhrases'
import { naturAffaldHintLine } from '../../../config/hintLines'
import { NATUR_AFFALD } from '../../../config/difficulty'
import { naturAffaldArt } from '../../../assets/games/natur'
import { useTaskRun } from '../../../hooks/useTaskRun'
import { useDifficulty } from '../../../hooks/useDifficulty'
import { useNeverFailHint } from '../../../hooks/useNeverFailHint'
import { useReducedMotion } from '../../../hooks/useReducedMotion'
import { TapBounce } from '../../common/TapBounce'
import { useSimplifiedAudioHook } from '../../../hooks/useSimplifiedAudio'
import { sfx, type SfxCue } from '../../../services/sfxClient'
import { mascotBus } from '../../../services/mascotBus'
import { DWELL_CORRECT, speechHoldMs } from '../../../theme/motion'
import { PHONE_LANDSCAPE, PHONE_PORTRAIT } from '../../../theme/phoneMedia'

/** How long the tray takes to swap once it is empty. */
const TRAY_SWAP_MS = 500
/** The drop-into-the-bin come-alive. */
const DROP_MS = 700

// THE TRAY ITEM SIZE — one size for every item (the Hvor bor dyret? rule), bounded by the band's height
// and by its width shared among the slots (`--slots`; 240px is the Hør igen pill + margins).
/** The white plate's margin around the printed pictogram, as a share of the plate. */
const PLATE_INSET = 0.1

/**
 * The pictogram printed on one bin's plate. It measures its own box, because the bin render is drawn
 * `contain` (a square centred in a box that is not quite square — 247×243 measured) and the projective
 * map is built for real px (`plateTransform`).
 */
const BinPlate: React.FC<{ fraction: Fraction }> = ({ fraction }) => {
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
        </Box>
      )}
    </Box>
  )
}
const TRAY_ITEM = 'min(calc(min(22vh, 190px) * 0.8), calc((100vw - 240px) / var(--slots) - 12px), 150px)'
const TRAY_ITEM_PHONE = 'min(78px, calc((100vw - 200px) / var(--slots) - 8px))'
const TRAY_ITEM_PHONE_PORTRAIT = 'min(100px, calc((100vw - 24px) / var(--slots) - 8px), calc(26vh - 74px))'

const SorterAffaldetGame: React.FC = () => {
  const muiTheme = useTheme()
  const wash = muiTheme.palette.background.default
  const reduce = useReducedMotion()
  const level = useDifficulty('natur')
  const tuning = NATUR_AFFALD[level]
  const audio = useSimplifiedAudioHook({ componentId: 'SorterAffaldetGame', autoInitialize: false })
  const run = useTaskRun({ tasksInRound: SORTER_AFFALDET_TASKS, gameId: 'natur.affald' })
  const { celebrateTier, showCelebration, celebrationIntensity, celebrationDuration, stopCelebration } = useCelebration()
  const { hint: litZones, setHint: setLitZones, reset: resetHint } = useNeverFailHint<string[]>()

  const board: SortRun<WasteItem> = useMemo(
    () => createRun({ pool: WASTE_ITEMS, zones: tuning.bins.map((id) => ({ id })), traySize: tuning.tray, window: SORTER_AFFALDET_TASKS }),
    [tuning],
  )
  const [state, setState] = useState<SortState<WasteItem>>(() => dealTray(board))
  const [gameReady, setGameReady] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [shakeZone, setShakeZone] = useState<string | null>(null)
  // The item currently dropping into its bin (shown over the bin, then gone) and the bin that gulps.
  const [dropping, setDropping] = useState<{ item: WasteItem; bin: string; n: number } | null>(null)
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

  // The material sounds are lazy cues (they only matter here) — start loading them now.
  useEffect(() => { sfx.warm(AFFALD_SOUND_CUES.map((c): SfxCue => `natur-${c}`)) }, [])
  // Warm the level's item pictures, so the next tray never shows an empty slot while one loads.
  useEffect(() => { for (const i of board.dealable) new Image().src = naturAffaldArt[i.id] }, [board])

  // A level change rebuilds the board; deal a fresh tray from it (skips the first render).
  const firstBoard = useRef(board)
  useEffect(() => {
    if (firstBoard.current === board) return
    firstBoard.current = board
    isAdvancing.current = false
    resetHint()
    setSelectedId(null)
    setState(dealTray(board))
  }, [board, resetHint])

  // The board is answerable at once; the welcome is not awaited by anything the child does.
  useEffect(() => {
    setGameReady(true)
    if (!audio.isAudioReady || welcomeDone.current) return
    welcomeDone.current = true
    if (interacted.current) return
    void (async () => {
      try { await audio.playGameWelcome('naturaffald') } catch { /* ignore */ }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audio.isAudioReady])

  const reactGuide = (r: GuideReaction) => { setGuideReaction(r); later(() => setGuideReaction(null), 1100) }

  const nextTray = () => {
    setLeaving(true)
    later(() => {
      setLeaving(false)
      resetHint()
      setState(dealTray(board))
      setSelectedId(null)
      isAdvancing.current = false
    }, reduce ? 200 : TRAY_SWAP_MS)
  }

  const onResolved = (result: ResolveResult<WasteItem>, item: WasteItem, zone: { id: string }) => {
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
        setLitZones(acceptingZones(board, result.state, item.id).map((z) => z.id))
        litFor.current = item.id
        mascotBus.emit('hint')
        void audio.speak(naturAffaldHintLine(item)).catch(() => {})
      } else {
        // Owner 2026-12-20: what is pressed is always SAID — the chosen place is named on a miss too.
        void audio.speak(fractionNameLine(zone.id as Fraction)).catch(() => {})
      }
      return
    }
    // Correct: the verdict, then the come-alive, then the material sound — synchronously.
    isAdvancing.current = true
    const wasFirstTry = firstTry(result.state, item.id)
    setState(result.state)
    setLitZones(null)
    setSelectedId(null)
    setDropping((d) => ({ item, bin: zone.id, n: (d?.n ?? 0) + 1 }))
    later(() => setDropping(null), reduce ? 300 : DROP_MS)
    audio.cancelCurrentAudio()
    sfx.play(`natur-${affaldCueOf(item.homes[0])}`)
    void audio.speak(fractionNameLine(zone.id as Fraction)).catch(() => {}) // the bin it went in, said
    reactGuide('cheer')
    const advance = (held: boolean) => {
      const hold = held ? 0 : speechHoldMs(audio)
      if (hold) { later(() => advance(true), hold); return }
      stopCelebration()
      // THE SEAM: one item = one task; a crossing plays the ceremony before the board moves on.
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

  const itemImg = (i: WasteItem, size: string) => (
    <Box
      component="img"
      src={naturAffaldArt[i.id]}
      alt={i.name}
      draggable={false}
      sx={{ width: size, height: size, objectFit: 'contain', display: 'block', pointerEvents: 'none', userSelect: 'none', filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.25))' }}
    />
  )

  // THE BIN ROWS — sized from the room the zones really have, measured (never a tuned percentage).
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
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const gap = 4
  const layout = binRows(tuning.bins.length, field.w, field.h, gap)
  const perRow = layout.rows[0]
  // Every short row is centred by starting it half a bin in per missing bin (a grid of half-width columns).
  const rowStarts = Object.fromEntries(binRowStarts(layout.rows).map((r) => [`& > :nth-of-type(${r.index})`, { gridColumn: `${r.column} / span 2` }]))
  const binPx = Math.max(0, Math.floor(layout.binW))

  return (
    <GameShell
      categoryId="natur"
      title={SORTER_AFFALDET_TITLE}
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
        <SortBoard<WasteItem>
          run={board}
          state={state}
          enabled={gameReady && !leaving}
          onResolved={onResolved}
          selectedId={selectedId}
          onPickUp={(i) => {
            interacted.current = true
            audio.cancelCurrentAudio()
            sfx.play('pick-up')
            if (litFor.current && litFor.current !== i.id) { setLitZones(null); litFor.current = null }
          }}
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
            pt: 'calc(env(safe-area-inset-top) + 96px)',
            pb: '12px',
            px: 'max(16px, env(safe-area-inset-left))',
            [PHONE_LANDSCAPE]: { pt: '58px', pb: '6px' },
          }}
          onItemTap={(i) => {
            interacted.current = true
            pulse(`item:${i.id}`)
            setSelectedId(i.id)
            audio.updateUserInteraction()
            void audio.speak(wasteQuestionLine(i)).catch(() => {})
          }}
          onZonePress={(z) => pulse(`zone:${z.id}`)}
          onZoneTap={(z) => {
            audio.updateUserInteraction()
            void audio.speak(fractionNameLine(z.id as Fraction)).catch(() => {})
          }}
          renderZone={(zone, { over }) => {
            const f = zone.id as Fraction
            const glowing = !!litZones?.includes(f)
            const isDropTarget = dropping?.bin === f
            return (
              <TapBounce pulse={pulseOf(`zone:${f}`)} kind="press" reduce={reduce} sx={{ flex: 1, display: 'flex', minWidth: 0 }}>
                <Box
                  data-bin={f}
                  data-glow={glowing ? 'on' : undefined}
                  sx={{
                    position: 'relative',
                    flex: 1,
                    '@keyframes binShake': {
                      '0%, 100%': { transform: 'translateX(0)' },
                      '20%, 60%': { transform: 'translateX(-6px)' },
                      '40%, 80%': { transform: 'translateX(6px)' },
                    },
                    animation: shakeZone === f && !reduce ? 'binShake 0.42s ease-in-out' : 'none',
                  }}
                >
                  {/* The hint glow / drag-over ring sits UNDER the bin, a sibling layer. */}
                  <Box
                    aria-hidden
                    sx={{
                      position: 'absolute',
                      left: '12%',
                      right: '12%',
                      top: '4%',
                      bottom: '4%',
                      borderRadius: '28px',
                      pointerEvents: 'none',
                      background: glowing
                        ? 'radial-gradient(closest-side, rgba(255,214,64,0.75), rgba(255,214,64,0) 100%)'
                        : over
                          ? 'radial-gradient(closest-side, rgba(255,255,255,0.85), rgba(255,255,255,0) 100%)'
                          : 'none',
                      '@keyframes binGlow': { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.5 } },
                      animation: glowing && !reduce ? 'binGlow 1.1s ease-in-out infinite' : 'none',
                    }}
                  />
                  <Box
                    sx={{
                      position: 'absolute',
                      inset: 0,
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
                    <Box
                      component="img"
                      src={naturAffaldArt[`bin-${f}`]}
                      alt=""
                      draggable={false}
                      sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none', userSelect: 'none', filter: 'drop-shadow(0 8px 10px rgba(0,0,0,0.22))' }}
                    />
                    {/* Our pictogram PRINTED on the bin's label: the whole bin-sized square mapped onto the
                        measured plate (perspective), inset so the white plate frames it. */}
                    <BinPlate fraction={f} />
                  </Box>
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
                      {itemImg(dropping.item, '100%')}
                    </Box>
                  )}
                </Box>
              </TapBounce>
            )
          }}
          renderItem={(i, { selected }) => (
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
              <TapBounce pulse={pulseOf(`item:${i.id}`)} kind="boing" reduce={reduce} sx={{ position: 'relative', zIndex: 1, width: '100%', height: '100%' }}>
                {itemImg(i, '100%')}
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
              <Box sx={{ flex: '0 0 auto' }}>
                {/* Hør igen repeats the game's intro — the same line the arrival speaks. */}
                <NaturRepeatButton
                  onClick={() => {
                    audio.updateUserInteraction()
                    void audio.speak(SORTER_AFFALDET_INTRO).catch(() => {})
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

export default SorterAffaldetGame
