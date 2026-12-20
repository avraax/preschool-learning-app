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
//     sparkle / leaves / snowflakes — never a forever-running loop, §4.2) and the season's sound plays:
//     the sound is the verdict. One item = one task with live XP; the ceremony fires at the seam.
//   • The trees are framed picture cards on the skin's own world (PRD-01 §10), capped to a portrait shape
//     and centred, so Let's two trees never stretch into giant panels (§4.2).
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Box } from '@mui/material'
import { alpha, useTheme } from '@mui/material/styles'
import GameShell from '../../common/GameShell'
import type { GuideReaction } from '../../common/ThemeMascot'
import { useCelebration } from '../../common/CelebrationEffect'
import { NaturRepeatButton } from '../../common/RepeatButton'
import { SortBoard } from '../sort/SortBoard'
import { HabitatCard } from '../dyr/HabitatCard'
import { cappedCardGrid } from '../dyr/cardGrid'
import { acceptingZones, createRun, dealTray, firstTry, type ResolveResult, type SortRun, type SortState } from '../sort/sortModel'
import { AARSTIDSTRAEET_TASKS, AARSTID_SOUND_CUES, SEASONS, aarstidCueOf, seasonPool, type Season, type SeasonItem } from '../../../config/natur/seasons'
import { AARSTIDSTRAEET_INTRO, AARSTIDSTRAEET_TITLE, seasonHomeLine, seasonNameLine, seasonQuestionLine } from '../../../config/natur/naturPhrases'
import { naturAarstidHintLine } from '../../../config/hintLines'
import { NATUR_AARSTID } from '../../../config/difficulty'
import { naturAarstidArt, naturTreeArt } from '../../../assets/games/natur'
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

const TRAY_SWAP_MS = 650
/** A tree card is never wider than this share of its height (the art is 2:3). */
const CARD_MAX_ASPECT = 0.8

const TRAY_ITEM = 'min(calc(min(22vh, 190px) * 0.8), calc((100vw - 240px) / var(--slots) - 12px), 150px)'
const TRAY_ITEM_PHONE = 'min(78px, calc((100vw - 200px) / var(--slots) - 8px))'
const TRAY_ITEM_PHONE_PORTRAIT = 'min(100px, calc((100vw - 24px) / var(--slots) - 8px), calc(26vh - 74px))'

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
  const muiTheme = useTheme()
  const wash = muiTheme.palette.background.default
  const reduce = useReducedMotion()
  const level = useDifficulty('natur')
  const tuning = NATUR_AARSTID[level]
  const audio = useSimplifiedAudioHook({ componentId: 'AarstidstraeetGame', autoInitialize: false })
  const run = useTaskRun({ tasksInRound: AARSTIDSTRAEET_TASKS, gameId: 'natur.aarstid' })
  const { celebrateTier, showCelebration, celebrationIntensity, celebrationDuration, stopCelebration } = useCelebration()
  const { hint: litZones, setHint: setLitZones, reset: resetHint } = useNeverFailHint<string[]>()

  // The pool is the level's (subtle items only at Svær); the engine still deals only items with a tree.
  const board: SortRun<SeasonItem> = useMemo(
    () => createRun({ pool: seasonPool(tuning.seasons, tuning.subtle), zones: tuning.seasons.map((id) => ({ id })), traySize: tuning.tray, window: AARSTIDSTRAEET_TASKS }),
    [tuning],
  )
  const [state, setState] = useState<SortState<SeasonItem>>(() => dealTray(board))
  const [gameReady, setGameReady] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [shakeZone, setShakeZone] = useState<string | null>(null)
  const [justPlaced, setJustPlaced] = useState<string | null>(null)
  const [puff, setPuff] = useState<{ season: Season; n: number } | null>(null)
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

  useEffect(() => { sfx.warm(AARSTID_SOUND_CUES.map((c): SfxCue => `natur-${c}`)) }, [])
  // Warm the level's item pictures, so the next tray never shows an empty slot while one loads.
  useEffect(() => { for (const i of board.dealable) new Image().src = naturAarstidArt[i.id] }, [board])

  const firstBoard = useRef(board)
  useEffect(() => {
    if (firstBoard.current === board) return
    firstBoard.current = board
    isAdvancing.current = false
    resetHint()
    setSelectedId(null)
    setState(dealTray(board))
  }, [board, resetHint])

  useEffect(() => {
    setGameReady(true)
    if (!audio.isAudioReady || welcomeDone.current) return
    welcomeDone.current = true
    if (interacted.current) return
    void (async () => {
      try { await audio.playGameWelcome('naturaarstid') } catch { /* ignore */ }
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

  const onResolved = (result: ResolveResult<SeasonItem>, item: SeasonItem, zone: { id: string }) => {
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
        void audio.speak(naturAarstidHintLine(item)).catch(() => {})
      } else {
        // Owner 2026-12-20: what is pressed is always SAID — the chosen place is named on a miss too.
        void audio.speak(seasonNameLine(zone.id as Season)).catch(() => {})
      }
      return
    }
    isAdvancing.current = true
    const wasFirstTry = firstTry(result.state, item.id)
    setState(result.state)
    setLitZones(null)
    setSelectedId(null)
    setJustPlaced(item.id)
    if (!reduce) setPuff((p) => ({ season: zone.id as Season, n: (p?.n ?? 0) + 1 }))
    audio.cancelCurrentAudio()
    sfx.play(`natur-${aarstidCueOf(zone.id as Season)}`)
    void audio.speak(seasonNameLine(zone.id as Season)).catch(() => {}) // the season it went to, said
    reactGuide('cheer')
    const advance = (held: boolean) => {
      const hold = held ? 0 : speechHoldMs(audio)
      if (hold) { later(() => advance(true), hold); return }
      stopCelebration()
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

  const itemImg = (i: SeasonItem, size: string) => (
    <Box
      component="img"
      src={naturAarstidArt[i.id]}
      alt={i.name}
      draggable={false}
      sx={{ width: size, height: size, objectFit: 'contain', display: 'block', pointerEvents: 'none', userSelect: 'none', filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.25))' }}
    />
  )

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
  const gap = field.w < 600 ? 12 : 20
  // Capped to a portrait card and centred — Let's two trees never become giant landscape panels (§4.2).
  const grid = cappedCardGrid(tuning.seasons.length, field.w, field.h, gap, CARD_MAX_ASPECT)
  const cardW = Math.max(0, Math.floor(grid.cardW))
  const placedBase = Math.max(44, Math.min(grid.cardH * 0.26, cardW * 0.34, 110))

  const placedIn = (season: string) =>
    state.placed.filter((p) => p.zoneId === season).map((p) => state.tray.find((a) => a.id === p.itemId)!).filter(Boolean)

  return (
    <GameShell
      categoryId="natur"
      title={AARSTIDSTRAEET_TITLE}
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
        <SortBoard<SeasonItem>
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
            gridTemplateColumns: `repeat(${grid.cols}, ${cardW}px)`,
            gridTemplateRows: `repeat(${grid.rows}, minmax(0, 1fr))`,
            justifyContent: 'center',
            gap: `${gap}px`,
            pt: 'calc(env(safe-area-inset-top) + 96px)',
            pb: '16px',
            px: 'max(20px, env(safe-area-inset-left))',
            [PHONE_LANDSCAPE]: { pt: '58px', pb: '8px' },
          }}
          onItemTap={(i) => {
            interacted.current = true
            pulse(`item:${i.id}`)
            setSelectedId(i.id)
            audio.updateUserInteraction()
            void audio.speak(seasonQuestionLine(i)).catch(() => {})
          }}
          onZonePress={(z) => pulse(`zone:${z.id}`)}
          onZoneTap={(z) => {
            audio.updateUserInteraction()
            void audio.speak(seasonNameLine(z.id as Season)).catch(() => {})
          }}
          renderZone={(zone, { over }) => (
            <TapBounce pulse={pulseOf(`zone:${zone.id}`)} kind="press" reduce={reduce} sx={{ flex: 1, display: 'flex', minWidth: 0 }}>
              <HabitatCard
                panel={naturTreeArt[zone.id]}
                name={zone.id}
                edge={0}
                glowing={!!litZones?.includes(zone.id)}
                over={over}
                shake={shakeZone === zone.id}
                reduce={reduce}
              >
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
                    <Box
                      key={i.id}
                      data-placed={i.id}
                      // A tap on a placed item SAYS where it belongs — consumed here, so it never also
                      // reaches the card underneath and places the selected item.
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation()
                        playTapBounce(e.currentTarget.firstElementChild as HTMLElement | null, 'boing', reduce)
                        audio.updateUserInteraction()
                        void audio.speak(seasonHomeLine(i, zone.id as Season)).catch(() => {})
                      }}
                      sx={{
                        cursor: 'pointer',
                        '@keyframes seasonSettle': {
                          '0%': { transform: 'translateY(-26px) scale(0.6)', opacity: 0 },
                          '50%': { transform: 'translateY(4px) scale(1.05)', opacity: 1 },
                          '100%': { transform: 'translateY(0) scale(1)', opacity: 1 },
                        },
                        '@keyframes seasonFadeIn': { from: { opacity: 0 }, to: { opacity: 1 } },
                        animation: justPlaced === i.id ? (reduce ? 'seasonFadeIn 0.3s ease-out' : 'seasonSettle 0.8s ease-out') : 'none',
                      }}
                    >
                      {itemImg(i, `${Math.round(placedBase)}px`)}
                    </Box>
                  ))}
                </Box>
              </HabitatCard>
            </TapBounce>
          )}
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
                <NaturRepeatButton
                  onClick={() => {
                    audio.updateUserInteraction()
                    void audio.speak(AARSTIDSTRAEET_INTRO).catch(() => {})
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
        {/* Season names for the adult reading along (aria), never spoken as a giveaway. */}
        <Box component="span" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
          {tuning.seasons.map((s) => SEASONS[s].name).join(', ')}
        </Box>
      </Box>
    </GameShell>
  )
}

export default AarstidstraeetGame
