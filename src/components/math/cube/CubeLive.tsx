import React, { useEffect, useRef, useState } from 'react'
import { VolumeX } from 'lucide-react'
import { Box, ButtonBase, Typography } from '@mui/material'
import {
  AGAIN_LINE, ALREADY_LINE, CUBE_PARTS, ARROW_LINE, KNOWN_LINE, MORE_LINE, NEARER_LINE, PAIR_LINE, RESTART_LINE, ROUND_LINE, SCAN_LINE, SEE_ME_LINE, TILT_LINE, TURN_BACK_LINE, redoLine, wantLine,
} from '../../../config/cube/cubePhrases'
import type { Face } from '../../../config/cube/cubeColors'
import { getCategoryTheme } from '../../../config/categoryThemes'
import { cubeSession } from '../../../services/cubeSession'
import { gameDiary } from '../../../services/gameDiary'
import { mascotBus } from '../../../services/mascotBus'
import { sfx } from '../../../services/sfxClient'
import { StayAwake } from '../../../services/stayAwake'
import CubeMirror, { type Paint } from './CubeMirror'
import { CubeScreen, HearAgain } from './CubeScreen'
import CubeSides from './CubeSides'
import { arrowOn } from './cubeArrow'
import { CubeAsks, HERE_MS, type Asked } from './cubeAsks'
import { askLine, eventLine } from './cubeDiary'
import type { CubeState, Turn } from './cubeModel'
import { isMixed } from './ownCube'
import { CubeCoach } from './scan/cubeCoach'
import type { Shape } from './scan/cubeCamera'
import { Nearer, whereOf } from './scan/closeLook'
import { CubeGuide, type GuideEvent } from './scan/cubeGuide'
import { lensOf } from './scan/cubePose'
import type { SideSample } from './scan/facelets'
import { holdHere, marksOf, nearerOn, seenOn } from './scan/scanMarks'
import type { Grid } from './scan/scanSession'
import type { Blob } from './scan/stickerBlobs'
import { solveShort } from './shortSolveClient'
import { useCubeLines, type CubeAudio } from './useCubeLines'

// The whole of "Min egen terning" while it is played: the child in a mirror with the real cube, and one thing to do at a
// time, drawn on the cube and said once. The camera stays on from the first look to the last turn. `CubeGuide` knows
// where the cube is on its way home, whatever was done to it; nothing here has to be tapped (owner, 2026-12-27).

/** After a new side the child finds the next one alone; then one is asked for. */
const ASK_MS = 6000
/** The tick on the cube when a turn is seen: the next arrow comes after it, or the same arrow twice looks like one that was not heard. */
const TICK_MS = 700
/** The drawing that shows where the cube belongs comes up slowly. */
const HERE_SLOWLY_MS = 700
/** Before any cube was seen it shows how to begin, so it need not wait for hands. */
const FIRST_MS = 1400
/** With the voice off the words are all there is: they stand long enough to be read. */
const READ_MS = 2600
/** What is asked has to stay that so long before it is written: a shaking hand made a sentence flash by. */
const WRITE_MS = 300
/** One blurred picture must not make the marks blink. */
const GRID_MS = 260
/** `shown`: the drawing says it too. */
interface Ask { key: string; line: string; shown?: boolean }
/** A sheet lies over the game (feedback, "Hvem spiller?", the PIN): it waits, and is quiet. It went on talking while the owner wrote. */
const covered = () => !!document.querySelector('[role=dialog]')

export interface CubeLiveProps {
  audio: CubeAudio
  onHome: () => void
  /** The camera was refused, is missing, or was taken by another app. */
  onProblem: (refused: boolean) => void
}

const CubeLive: React.FC<CubeLiveProps> = ({ audio, onHome, onProblem }) => {
  const lines = useCubeLines(audio), { stop, later } = lines
  const [guide] = useState(() => new CubeGuide())
  const [coach] = useState(() => new CubeCoach())
  const [asks] = useState(() => new CubeAsks(guide))
  const [nearer] = useState(() => new Nearer())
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
  /** When a side, and a turn that was asked for, was seen last. */
  const sight = useRef({ side: 0, turn: -Infinity })
  /** What to do now, in writing: for the one who reads along, and when the voice is off. */
  const [words, setWords] = useState(SCAN_LINE)
  const coming = useRef({ line: SCAN_LINE, since: 0 })
  /** The turn that is asked for, and whether it is the same as the one just made. */
  const next = useRef({ turn: null as Turn | null, more: false })
  const last = useRef<Ask>({ key: 'scan', line: SCAN_LINE })
  /** What the diary said last about what is asked. */
  const noted = useRef('')
  /** Both hands are on the cube: nobody touches the screen, and it must not go dark. */
  const awake = useRef<StayAwake | null>(null)
  useEffect(() => {
    const mine = (awake.current = new StayAwake(performance.now()))
    return () => mine.close()
  }, [])

  const say = (line: string | null) => {
    stop()
    talking.current = false
    if (line) setWords(line)
    if (!quiet.current) lines.sayAll([line])
  }
  /** Said to the end, and then `after`: the next thing to do. */
  const sayFirst = (words: readonly string[], after: () => void = () => {}) => {
    stop()
    talking.current = true
    setWords(words[words.length - 1])
    const done = () => { talking.current = false; after() }
    if (quiet.current) later(done, READ_MS)
    else lines.sayAll(words, done)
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
      asks.begin()
      next.current = { turn: guide.rest[0] ?? null, more: false }
      setLeft(guide.rest.length)
      gameDiary.note('cube', `way home, ${guide.rest.length} turns: ${guide.rest.join(' ')}`)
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
    gameDiary.note('cube', eventLine(e, guide)!)
    noted.current = ''
    if (e.type === 'turned' && e.how === 'done') sight.current.turn = now
    if (e.type === 'tilt') { say(TILT_LINE); coach.mark(coach.key, now); return }
    if (e.type === 'side' || e.type === 'ask' || e.type === 'redo') {
      sfx.play(e.type === 'redo' ? 'tap' : 'correct')
      setSeen({ sides: guide.scan.sides, names: guide.scan.names })
      const next = e.type === 'redo' ? e.side : guide.scan.wanted
      help.current = e.type === 'ask' || !next ? { key: 'pair', line: PAIR_LINE } : { key: `want${next}`, line: wantLine(next) }
      setAsked(e.type === 'redo' ? e.side : null)
      setWords(SCAN_LINE)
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
    asks.fresh()
    const turn = guide.rest[0]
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
    // Not "den anden vej": the arrow is the right way already, and he turned against it, twice (owner's iPad, 2026-12-29).
    sayFirst([TURN_BACK_LINE])
    coach.mark('turn', now)
  }

  /** What is asked, in words. */
  const inWords = (asked: Asked): Ask =>
    asked.what === 'nearer' ? { key: 'nearer', line: NEARER_LINE } : asked.what === 'gone' ? { key: 'gone', line: SEE_ME_LINE }
      : asked.what === 'bring' ? { key: 'bring', line: ROUND_LINE, shown: true }
        : next.current.more ? { key: 'more', line: MORE_LINE } : { key: 'turn', line: ARROW_LINE, shown: true }

  const where = () => whereOf(guide)
  const onLook = (spots: readonly Blob[], now: number, shape: Shape): Paint | null => {
    if (over.current || covered()) return null
    onEvent(guide.follow(spots, shape.width, shape.height, now), now)
    const place = where(), far = nearer.look(place, now)
    awake.current?.tick(now, !!place)
    if (over.current || guide.phase === 'wait') return null
    // One thing at a time: while it is asked for, only the frame that is to be filled is shown.
    const come: Paint | null = far ? (t, view) => nearerOn(nearer.place!, view, shape.height, t - nearer.from) : null
    if (guide.phase === 'look') {
      const g = guide.scan.grid, drawn = grid.current
      if (g) { grid.current = { grid: g, at: now }; sight.current.side = now }
      const ask = last.current = far ? inWords({ what: 'nearer' }) : help.current
      if (!far && coach.key === 'nearer' && !talking.current) setWords(help.current.line)
      if (!talking.current && coach.hears(ask.key, now, !!g)) {
        if (ask.key.startsWith('want')) setAsked(ask.key.slice(4) as Face)
        if (far) gameDiary.note('cube', askLine({ what: 'nearer' }, guide))
        say(ask.line)
      }
      if (come) return come
      const shown = g ?? (drawn.grid && now - drawn.at < GRID_MS ? drawn.grid : null), marks = shown && marksOf(shown)
      return marks ? () => marks : missing(now - (sight.current.side ||= now), now, shape, drawn.grid ? HERE_MS : FIRST_MS)
    }
    const plain = asks.look(now, !!coach.key), asked: Asked | null = far ? { what: 'nearer' } : plain
    if (asked) {
      const ask = last.current = inWords(asked), line = askLine(asked, guide)
      if (noted.current !== line) gameDiary.note('cube', noted.current = line)
      if (coming.current.line !== ask.line) coming.current = { line: ask.line, since: now }
      if (!talking.current && now - coming.current.since >= WRITE_MS) setWords(ask.line)
      if (!(asked.what === 'gone' && asked.quiet) && !talking.current && coach.hears(ask.key, now, !!guide.belief!.tracked, ask.shown)) say(ask.line)
    }
    if (come) return come
    if (!asks.at(now)) return missing(asks.away, now, shape)
    // Painted more often than the camera gives a picture, so it glides; what is asked is as it was at this look.
    const lens = lensOf(shape.width, shape.height), { side, bring } = asks, turn = guide.rest[0], ticked = sight.current.turn + TICK_MS, from = Math.max(asks.since, ticked)
    return (t) => {
      const held = asks.at(t)
      return !held ? '' : t < ticked ? seenOn(held.pose, lens, 1 - (ticked - t) / TICK_MS) : arrowOn({ ...held, lens, turn, side, bring, age: t - from })
    }
  }
  /** Nothing to draw on: after a while, where the cube belongs. */
  const missing = (away: number, now: number, { width, height }: Shape, after = HERE_MS): Paint | null =>
    away > after ? (t, view) => holdHere(width, height, t, Math.min(1, (away + t - now - after) / HERE_SLOWLY_MS), view) : null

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
    coach.mark(last.current.key, performance.now())
    lines.say(last.current.line)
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
      <CubeMirror words={words} onLook={onLook} where={where} idle={covered} standStill={() => nearer.asking} onProblem={(refused) => { if (!over.current) { over.current = true; stop(); onProblem(refused) } }} />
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

/** How many turns are left, and a bar that fills: a child who cannot read the number yet sees that it gets nearer. */
const TurnsLeft: React.FC<{ left: number }> = ({ left }) => {
  const theme = getCategoryTheme('math')
  const most = useRef(left)
  most.current = Math.max(most.current, left)
  return (
    <Box data-cube-count={left} sx={{ px: 2.5, pt: 0.75, pb: 1, borderRadius: '18px', background: `${theme.tileSurface}, #FFFFFF`, color: theme.onTileColor }}>
      <Typography sx={{ fontWeight: 700, fontSize: 'clamp(1.15rem, 2.3vmin, 1.5rem)', lineHeight: 1.3, whiteSpace: 'nowrap', textAlign: 'center' }}>{left} drej tilbage</Typography>
      <Box sx={{ mt: 0.5, width: 'clamp(150px, 24vmin, 230px)', height: 8, borderRadius: '4px', overflow: 'hidden', background: `color-mix(in srgb, ${theme.accentColor} 20%, #FFFFFF)` }}>
        <Box data-cube-bar sx={{ width: '100%', height: '100%', borderRadius: '4px', background: theme.accentColor, transformOrigin: 'left', transform: `scaleX(${(1 - left / most.current).toFixed(3)})`, transition: 'transform 400ms cubic-bezier(0.22, 1, 0.36, 1)' }} />
      </Box>
    </Box>
  )
}

export default CubeLive
