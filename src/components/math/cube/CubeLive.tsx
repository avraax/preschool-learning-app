import React, { useEffect, useRef, useState } from 'react'
import { VolumeX } from 'lucide-react'
import { Box, ButtonBase, Typography } from '@mui/material'
import {
  AGAIN_LINE, ALREADY_LINE, CUBE_PARTS, KNOWN_LINE, MORE_LINE, PAIR_LINE, RESTART_LINE, SCAN_LINE, SEE_ME_LINE, TILT_LINE, TURN_BACK_LINE, WRONG_WAY_LINE, bringLine, followLine, redoLine, wantLine,
} from '../../../config/cube/cubePhrases'
import { CUBE_COLORS, type Face } from '../../../config/cube/cubeColors'
import { getCategoryTheme } from '../../../config/categoryThemes'
import { cubeSession } from '../../../services/cubeSession'
import { mascotBus } from '../../../services/mascotBus'
import { sfx } from '../../../services/sfxClient'
import CubeMirror from './CubeMirror'
import { CubeScreen, HearAgain } from './CubeScreen'
import CubeSides from './CubeSides'
import { arrowOn, facingOf, sideToBring, steadied } from './cubeArrow'
import { turnFace, type CubeState, type Turn } from './cubeModel'
import { isMixed } from './ownCube'
import { sideToShow } from './scan/cubeBelief'
import { CubeCoach } from './scan/cubeCoach'
import type { Shape } from './scan/cubeCamera'
import { CubeGuide, type GuideEvent } from './scan/cubeGuide'
import { lensOf, turnBetween, type Pose } from './scan/cubePose'
import type { SideSample } from './scan/facelets'
import { marksOf } from './scan/scanMarks'
import type { Grid } from './scan/scanSession'
import type { Blob } from './scan/stickerBlobs'
import { solveShort } from './shortSolveClient'
import { useCubeLines, type CubeAudio } from './useCubeLines'

// The whole of "Min egen terning" while it is played: the child in a mirror with the real cube, and one thing to do at a
// time, drawn on the cube and said once. The camera stays on from the first look to the last turn. `CubeGuide` knows
// where the cube is on its way home, whatever was done to it; nothing here has to be tapped (owner, 2026-12-27).

/** After a new side the child finds the next one alone; then one is asked for. */
const ASK_MS = 6000
/** One blurred picture must not make the marks blink. */
const GRID_MS = 260
/** Out of sight: the arrow stands, then fades. A cube does not flip over between two pictures. */
const ARROW = { stands: 180, gone: 480, flip: 40, looks: 4 }
/** What to do is said when it is seen how the cube is held, or after this long. */
const BLIND_MS = 1800
/** Nobody is holding it up. */
const GONE_MS = 9000
/** The cube is seen, but not where the turn is: the ring asks for a side that shows it, until it is seen this well. */
const HIDDEN = { ms: 2600, facing: 0.5 }

interface Ask { key: string; line: string }

export interface CubeLiveProps {
  audio: CubeAudio
  onHome: () => void
  /** The camera was refused, is missing, or was taken by another app. */
  onProblem: () => void
}

const CubeLive: React.FC<CubeLiveProps> = ({ audio, onHome, onProblem }) => {
  const lines = useCubeLines(audio), { stop, later } = lines
  const [guide] = useState(() => new CubeGuide())
  const [coach] = useState(() => new CubeCoach())
  const [seen, setSeen] = useState(() => ({ sides: [] as readonly SideSample[], names: [] as readonly Face[] }))
  /** The side asked for by name, ringed above. */
  const [asked, setAsked] = useState<Face | null>(null)
  /** Turns to go; null while it is looking. */
  const [left, setLeft] = useState<number | null>(null)
  const [mute, setMute] = useState(() => cubeSession.quiet())
  const quiet = useRef(mute)
  const over = useRef(false)
  /** Something is being said to its end: what to do comes after. */
  const talking = useRef(true)
  /** Looking: what helps now. */
  const help = useRef<Ask>({ key: 'scan', line: SCAN_LINE })
  const grid = useRef({ grid: null as Grid | null, at: 0 })
  const pose = useRef<{ at: number; pose: Pose; flips: number } | null>(null)
  const bring = useRef<Face | null>(null)
  /** A side that would tell whether the turn is made. */
  const show = useRef<Face | null>(null)
  /** The turn that is asked for, and whether it is the same as the one just made. */
  const next = useRef({ turn: null as Turn | null, more: false })
  const last = useRef({ found: 0, hidden: 0, ask: { key: 'scan', line: SCAN_LINE } as Ask })

  const say = (...words: (string | null)[]) => { stop(); talking.current = false; if (!quiet.current) lines.sayAll(words) }
  /** Said to the end, and then `after`: the next thing to do. */
  const sayFirst = (words: readonly string[], after: () => void = () => {}) => {
    stop()
    talking.current = true
    lines.sayAll(quiet.current ? [] : words, () => { talking.current = false; after() })
  }

  useEffect(() => {
    const t = later(() => sayFirst([SCAN_LINE], () => coach.mark('scan', performance.now())), 200)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const solve = (cube: CubeState, again = true): void => {
    solveShort(cube).then((turns) => {
      if (over.current) return
      guide.take(cube, turns)
      last.current.found = last.current.hidden = 0
      next.current = { turn: guide.rest[0] ?? null, more: false }
      setLeft(guide.rest.length)
    }, (err) => {
      console.warn('[Professorterning] no short route', err)
      if (over.current) return
      if (again) solve(cube, false)
      else { guide.lookAgain(); looks([AGAIN_LINE]) }
    })
  }
  /** All six sides once more. */
  const looks = (words: readonly string[]) => {
    help.current = { key: 'scan', line: SCAN_LINE }
    setSeen({ sides: [], names: [] })
    setAsked(null)
    setLeft(null)
    coach.fresh()
    sayFirst(words, () => coach.mark('scan', performance.now()))
  }

  const onEvent = (e: GuideEvent, now: number): void => {
    if (e.type === 'none') return
    if (e.type === 'tilt') { say(TILT_LINE); coach.mark(coach.key, now); return }
    if (e.type === 'side' || e.type === 'ask' || e.type === 'redo') {
      sfx.play(e.type === 'redo' ? 'tap' : 'correct')
      setSeen({ sides: guide.scan.sides, names: guide.scan.names })
      const next = e.type === 'redo' ? e.side : guide.scan.wanted
      help.current = e.type === 'ask' || !next ? { key: 'pair', line: PAIR_LINE } : { key: `want${next}`, line: wantLine(next) }
      setAsked(e.type === 'redo' ? e.side : null)
      // A new side answers what was being said; its sound is enough.
      say(e.type === 'ask' ? PAIR_LINE : e.type === 'redo' ? redoLine(e.side) : null)
      coach.mark(help.current.key, now, e.type === 'side' ? ASK_MS : undefined)
      return
    }
    if (e.type === 'restart') { sfx.play('tap'); looks([RESTART_LINE, SCAN_LINE]); return }
    if (e.type === 'whole') { sfx.play('correct'); cubeSession.setMixed(false); looks([ALREADY_LINE]); return }
    if (e.type === 'lost') { looks([AGAIN_LINE]); return }
    if (e.type === 'solve') {
      sfx.play('correct')
      setSeen({ sides: guide.scan.sides, names: guide.scan.names })
      setAsked(null)
      // It pays when it is whole, however near the end the child goes on tomorrow.
      if (isMixed(e.cube)) cubeSession.setMixed(true)
      sayFirst([KNOWN_LINE], () => coach.fresh())
      solve(e.cube)
      return
    }
    if (e.type === 'home') { over.current = true; stop(); setLeft(0); sfx.play('correct'); later(onHome, 500); return }
    setLeft(guide.rest.length)
    bring.current = show.current = null
    last.current.hidden = 0
    const was = next.current.turn, turn = guide.rest[0]
    next.current = { turn, more: false }
    if (e.type === 'again') { sfx.play('correct'); say(null); coach.fresh(); return }
    coach.fresh()
    if (e.how === 'done') {
      // The same arrow once more: said in other words, or it sounds as if the turn was not seen.
      next.current.more = e.turns[e.turns.length - 1] === turn
      sfx.play('correct')
      mascotBus.emit('correct')
      say(null)
      return
    }
    // Still the same arrow: it went the other way round.
    sayFirst([was === turn ? WRONG_WAY_LINE : TURN_BACK_LINE])
    coach.mark('turn', now)
  }

  /** Where the arrow lies. A reading that flips the cube over has to say so a few times. */
  const place = (next: Pose | null, now: number) => {
    const was = pose.current
    if (was && now - was.at > ARROW.gone) pose.current = null
    if (!next) return
    if (pose.current && turnBetween(pose.current.pose, next) > ARROW.flip && pose.current.flips < ARROW.looks) { pose.current.flips++; return }
    pose.current = { at: now, pose: steadied(pose.current?.pose ?? null, next), flips: 0 }
  }

  const named = (f: Face): Face => guide.layout[f]
  /** The next turn in words; null while there is nothing to go by. */
  const turnAsk = (now: number): Ask | null => {
    const turn = guide.rest[0], l = last.current, found = !!guide.belief!.tracked
    const plain: Ask = bring.current
      ? { key: `bring${bring.current}`, line: bringLine(named(bring.current)) }
      : { key: 'turn', line: next.current.more ? MORE_LINE : followLine(named(turnFace(turn))) }
    l.found ||= now
    if (!found) {
      if (now - l.found > GONE_MS) return { key: 'gone', line: SEE_ME_LINE }
      return !coach.key && now - l.found > BLIND_MS ? plain : null
    }
    l.found = now
    return plain
  }
  /** The side that has to come round, or null: the row that turns, and stickers that change with it, have to be in sight. */
  const toBring = (at: Pose, now: number): Face | null => {
    const turn = guide.rest[0], l = last.current
    // None of what is seen changes colour with this turn, or it may be made and this side does not say.
    if (!guide.doubt && guide.belief!.telling(turn)) l.hidden = 0
    else l.hidden ||= now
    if (l.hidden && now - l.hidden > HIDDEN.ms) show.current ??= sideToShow(guide.cube, turn)
    if (show.current && facingOf(at, show.current) > HIDDEN.facing) { show.current = null; l.hidden = 0 }
    return show.current ?? sideToBring(at, turn, bring.current)
  }

  const onLook = (spots: readonly Blob[], now: number, shape: Shape): string => {
    if (over.current) return ''
    onEvent(guide.follow(spots, shape.width, shape.height, now), now)
    if (over.current || guide.phase === 'wait') return ''
    if (guide.phase === 'look') {
      const g = guide.scan.grid, drawn = grid.current
      if (g) grid.current = { grid: g, at: now }
      last.current.ask = help.current
      if (!talking.current && coach.hears(help.current.key, now, !!g)) {
        if (help.current.key.startsWith('want')) setAsked(help.current.key.slice(4) as Face)
        say(help.current.line)
      }
      return g ? marksOf(g) : drawn.grid && now - drawn.at < GRID_MS ? marksOf(drawn.grid) : ''
    }
    const { tracked } = guide.belief!, turn = guide.rest[0]
    place(tracked?.pose ?? null, now)
    if (tracked) bring.current = toBring(tracked.pose, now)
    const ask = turnAsk(now)
    if (ask) {
      last.current.ask = ask
      if (!talking.current && coach.hears(ask.key, now, !!tracked)) say(ask.line)
    }
    if (!pose.current) return ''
    const old = now - pose.current.at, fade = Math.max(0, Math.min(1, (ARROW.gone - old) / (ARROW.gone - ARROW.stands)))
    return arrowOn({ pose: pose.current.pose, lens: lensOf(shape.width, shape.height), turn, now, bring: bring.current, color: bring.current ? CUBE_COLORS[named(bring.current)].hex : undefined, fade })
  }

  const hush = () => {
    audio.updateUserInteraction()
    sfx.play('tap')
    quiet.current = !mute
    if (!mute) { say(null); audio.cancelCurrentAudio() }
    cubeSession.setQuiet(!mute)
    setMute(!mute)
  }
  const repeat = () => {
    audio.updateUserInteraction()
    stop()
    talking.current = false
    coach.mark(last.current.ask.key, performance.now())
    lines.say(last.current.ask.line)
  }

  return (
    <CubeScreen
      title={CUBE_PARTS.egen.title}
      picture
      above={
        // As high in both, so the picture stands still when one gives way to the other.
        <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 'calc(clamp(28px, 6vmin, 44px) + 22px)' }}>
          {left === null ? <CubeSides {...seen} asked={asked} /> : <TurnsLeft left={left} />}
        </Box>
      }
      controls={<><HearAgain onPress={repeat} /><VoiceSwitch mute={mute} onPress={hush} /></>}
    >
      <CubeMirror onLook={onLook} onProblem={() => { if (!over.current) { over.current = true; stop(); onProblem() } }} />
      {import.meta.env.DEV && <span hidden data-cube-live={left === null ? 'look' : 'turn'} data-cube-next={left ? guide.rest[0] : undefined} data-cube-state={guide.cube} />}
    </CubeScreen>
  )
}

/** Silence, on or off: never the same picture as "Hør igen" beside it. */
const VoiceSwitch: React.FC<{ mute: boolean; onPress: () => void }> = ({ mute, onPress }) => {
  const theme = getCategoryTheme('math')
  return (
    <ButtonBase
      data-cube-ui="voice"
      aria-label="Sluk stemmen"
      aria-pressed={mute}
      onClick={onPress}
      sx={{ width: 50, height: 50, flex: 'none', borderRadius: '50%', border: `3px solid ${mute ? theme.accentColor : 'transparent'}`, color: theme.onTileColor, background: `${theme.tileSurface}, #FFFFFF`, opacity: mute ? 1 : 0.75 }}
    >
      <VolumeX size={22} />
    </ButtonBase>
  )
}

const TurnsLeft: React.FC<{ left: number }> = ({ left }) => {
  const theme = getCategoryTheme('math')
  return (
    <Typography data-cube-count={left} sx={{ px: 2.5, py: 1, borderRadius: '999px', background: `${theme.tileSurface}, #FFFFFF`, color: theme.onTileColor, fontWeight: 700, fontSize: '1.15rem', whiteSpace: 'nowrap' }}>
      {left} drej tilbage
    </Typography>
  )
}

export default CubeLive
