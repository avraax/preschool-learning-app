import React, { useEffect, useRef, useState } from 'react'
import { VolumeX } from 'lucide-react'
import { Box, ButtonBase, Typography } from '@mui/material'
import {
  AGAIN_LINE, ALREADY_LINE, ARROW_LINE, KNOWN_LINE, LEARN_LINE, MORE_LINE, NEARER_LINE, ODD_LINE, PAIR_LINE, RESTART_LINE, ROUND_LINE, SCAN_LINE, SEE_ME_LINE, TILT_LINE, TOGETHER_LINE, TURN_BACK_LINE, redoLine, wantLine,
} from '../../../config/cube/cubePhrases'
import type { Face } from '../../../config/cube/cubeColors'
import { getCategoryTheme } from '../../../config/categoryThemes'
import { cubeSession } from '../../../services/cubeSession'
import { gameDiary } from '../../../services/gameDiary'
import { mascotBus } from '../../../services/mascotBus'
import { sfx } from '../../../services/sfxClient'
import { StayAwake } from '../../../services/stayAwake'
import ColorWords from './ColorWords'
import CubeMirror, { type Paint } from './CubeMirror'
import { CubeScreen, HearAgain, type CubeScreenProps } from './CubeScreen'
import CubeSides from './CubeSides'
import ModeSwitch, { type CubeMode } from './ModeSwitch'
import LessonCard from './LessonCard'
import GoalChip from './GoalChip'
import { arrowOn } from './cubeArrow'
import { dotsOn } from './cubeDots'
import { canTeach, lineOf } from './learnWords'
import { warmMethod } from './methodSolver'
import { useLesson, type Ask } from './useLesson'
import { CubeAsks, type Asked, type Asks } from './cubeAsks'
import { HERE_MS } from './cubeInSight'
import { LearnAsks } from './learnAsks'
import { askLine, eventLine, heldLine } from './cubeDiary'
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

// The whole of Professorterning while it is played: the child in a mirror with the real cube, and one thing to do at a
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
/** A long one longer: a question and what it is about. */
const readMs = (line: string) => Math.max(READ_MS, 900 + line.length * 55)
/** A clip needs a moment before it is known how long it lasts. */
const STARTS_MS = 500
/** The flower's table is built while the sides are shown, a little with each picture: at once it would stand still. */
const WARM_MS = 4
/** A sheet lies over the game (feedback, "Hvem spiller?", the PIN): it waits, and is quiet. It went on talking while the owner wrote. */
const covered = () => !!document.querySelector('[role=dialog]')
/** What Lær is, is said once while the app is open. */
let greeted = false

export interface CubeLiveProps {
  audio: CubeAudio
  /** Lær or Løs, and the switch between them. */
  mode: CubeMode
  onMode: (mode: CubeMode) => void
  celebration?: CubeScreenProps['celebration']
  /** The cube is whole. `learnt`: in Lær; `alone`: without a single arrow. */
  onHome: (how: { learnt: boolean; alone: boolean }) => void
  onPieces: (n: number) => void
  onCheer: () => void
  onStep: (then: () => void) => void
  /** The camera was refused, is missing, or was taken by another app. */
  onProblem: (refused: boolean) => void
}

const CubeLive: React.FC<CubeLiveProps> = ({ audio, mode, onMode, celebration, onHome, onPieces, onCheer, onStep, onProblem }) => {
  const lines = useCubeLines(audio), { stop, later } = lines
  const [guide] = useState(() => new CubeGuide())
  const [coach] = useState(() => new CubeCoach())
  const [together] = useState(() => new CubeAsks(guide))
  const [taught] = useState(() => new LearnAsks(guide))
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

  /** Until then what was said or written is still being taken in. */
  const busy = useRef(0)
  const takes = (line: string) => { busy.current = performance.now() + (quiet.current ? readMs(line) : STARTS_MS) }
  const silent = () => !talking.current && performance.now() >= busy.current && (quiet.current || audio.speechRemainingMs() <= 0)
  /** For what runs past React: the mode now. `helped`: this cube was solved together for a while. */
  const how = useRef({ mode, helped: mode === 'solve', plan: 0 })
  const asks = (): Asks => (how.current.mode === 'learn' ? taught : together)
  const say = (line: string | null) => {
    // A step is done, and its card is up: what goes on under it is not talked about, and must not cut its line off.
    if (lesson.over.current?.done) return
    lesson.show(null)
    stop()
    talking.current = false
    if (line) { setWords(line); takes(line) }
    if (!quiet.current) lines.sayAll([line])
  }
  /** Said to the end, and then `after`: the next thing to do. */
  const sayFirst = (words: readonly string[], after: () => void = () => {}) => {
    const card = lesson.over.current, own = card && words.includes(lineOf(card))
    if (card?.done && !own) { after(); return }
    if (!own) lesson.show(null)
    stop()
    talking.current = true
    // Its card has it in writing: it must not flash by below when the card goes.
    setWords(own ? '' : words[words.length - 1])
    const done = () => { talking.current = false; after() }
    if (quiet.current) later(done, readMs(words[words.length - 1]))
    else lines.sayAll(words, done)
  }
  const lesson = useLesson({ guide, asks: taught, coach, say, sayFirst, silent, aloud: (line) => { if (quiet.current) lines.say(line) }, write: (line) => { setWords(line); takes(line) }, onPieces, onCheer, onStep })

  // For `cube-story.mjs`, that plays a whole game and holds every line against what is in sight.
  if (import.meta.env.DEV) Object.assign(window, { __cube: { get asks() { return asks() }, guide, lesson, busy: () => !silent() } })

  useEffect(() => {
    const t = later(() => sayFirst(mode === 'learn' && !greeted ? [LEARN_LINE, SCAN_LINE] : [SCAN_LINE], () => coach.mark('scan', performance.now())), 200)
    if (mode === 'learn') greeted = true
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const solve = (cube: CubeState, again = true): void => {
    const mine = ++how.current.plan
    solveShort(cube).then((turns) => {
      if (over.current) return
      // The other mode was chosen meanwhile, and has its own way.
      if (mine !== how.current.plan) return
      guide.take(cube, turns)
      together.begin()
      next.current = { turn: guide.rest[0] ?? null, more: false }
      setLeft(guide.rest.length)
      gameDiary.note('cube', `way home, ${guide.rest.length} turns: ${guide.rest.join(' ')}`)
    }, (err) => {
      console.warn('[Professorterning] no short route', err)
      if (over.current || mine !== how.current.plan) return
      if (again) solve(cube, false)
      else { guide.lookAgain(); looks([AGAIN_LINE]) }
    })
  }
  /** The method's way for this cube, and its first step. */
  const teach = (cube: CubeState, first: readonly string[] = []): void => {
    how.current.plan++
    guide.change(lesson.teacher)
    guide.take(cube, lesson.teacher.begin(cube))
    taught.begin()
    next.current = { turn: guide.rest[0] ?? null, more: false }
    setLeft(guide.rest.length)
    gameDiary.note('cube', `to learn, ${guide.rest.length} turns`)
    lesson.step(first)
  }
  /** The switch: the same cube, and another way home (PRD 02 D3). */
  const choose = (to: CubeMode) => {
    audio.updateUserInteraction()
    sfx.play('tap')
    if (to === how.current.mode && !lesson.over.current?.done) return
    const known = guide.phase === 'turn' || guide.phase === 'wait'
    lesson.show(null)
    if (to === 'learn' && known && !canTeach(guide.layout)) { say(ODD_LINE); return }
    gameDiary.note('cube', `mode: ${to}`)
    how.current.mode = to
    onMode(to)
    coach.fresh()
    if (to === 'learn') { if (known) teach(guide.cube); return }
    how.current.helped = true
    if (guide.change(null)) { setLeft(null); solve(guide.cube); sayFirst([TOGETHER_LINE], () => coach.mark('turn', performance.now())) }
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
    if (e.type === 'whole') { lesson.anew(); how.current.helped = how.current.mode === 'solve'; sfx.play('correct'); cubeSession.setMixed(false); looks([ALREADY_LINE]); return }
    if (e.type === 'lost') { looks([AGAIN_LINE]); return }
    if (e.type === 'solve') {
      sfx.play('correct')
      setSeen({ sides: guide.scan.sides, names: guide.scan.names })
      setAsked(null)
      // It pays when it is whole, however near the end the child goes on tomorrow.
      if (isMixed(e.cube)) cubeSession.setMixed(true)
      if (how.current.mode === 'learn') {
        if (canTeach(guide.layout)) { teach(e.cube, [KNOWN_LINE]); return }
        how.current = { ...how.current, mode: 'solve', helped: true }
        onMode('solve')
        guide.change(null)
        sayFirst([ODD_LINE], () => coach.fresh())
      } else sayFirst([KNOWN_LINE], () => coach.fresh())
      solve(e.cube)
      return
    }
    if (e.type === 'home') {
      over.current = true
      stop()
      const { mode: at, helped } = how.current, learnt = at === 'learn'
      if (learnt) { lesson.home(); if (lesson.teacher.last?.placed) onPieces(lesson.teacher.last.placed) }
      setLeft(0)
      sfx.play('correct')
      later(() => onHome({ learnt, alone: learnt && !helped && lesson.teacher.ladder.arrows === 0 && cubeSession.mixed() }), 500)
      return
    }
    setLeft(guide.rest.length)
    asks().fresh()
    const turn = guide.rest[0]
    next.current = { turn, more: false }
    if (how.current.mode === 'learn') { if (e.type === 'turned') lesson.turned(now); else { sfx.play('correct'); say(null) } return }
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
  const inWords = (asked: Asked): Ask => (how.current.mode === 'learn' && lesson.words(asked)) ||
    (asked.what === 'nearer' ? { key: 'nearer', line: NEARER_LINE } : asked.what === 'gone' ? { key: 'gone', line: SEE_ME_LINE }
      : asked.what === 'bring' ? { key: 'bring', line: ROUND_LINE, shown: true }
        : next.current.more ? { key: 'more', line: MORE_LINE } : { key: 'turn', line: ARROW_LINE, shown: true })

  const where = () => whereOf(guide)
  const onLook = (spots: readonly Blob[], now: number, shape: Shape): Paint | null => {
    if (over.current || covered()) return null
    onEvent(guide.follow(spots, shape.width, shape.height, now), now)
    const place = where(), far = nearer.look(place, now)
    awake.current?.tick(now, !!place)
    if (over.current || guide.phase === 'wait' || lesson.over.current) return null
    // One thing at a time: while it is asked for, only the frame that is to be filled is shown.
    const come: Paint | null = far ? (t, view) => nearerOn(nearer.place!, view, shape.height, t - nearer.from) : null
    if (guide.phase === 'look') {
      if (how.current.mode === 'learn') { const till = performance.now() + WARM_MS; warmMethod(() => performance.now() < till) }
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
    const learning = how.current.mode === 'learn'
    if (learning) lesson.look(now, !far && !!guide.belief!.tracked)
    const plain = asks().look(now, !!coach.key), asked: Asked | null = far ? { what: 'nearer' } : plain
    if (asked) {
      const half = asked.what === 'hold' && coach.key.startsWith('hold') && !silent() && inWords(asked).key !== coach.key
      // First the top and then the front: the one is said to its end, or it is cut off by whoever turns the cube at once.
      const spoke = half || (learning && lesson.speak(asked, now))
      const ask = last.current = inWords(asked), written = ask.written ?? ask.line, line = askLine(asked, guide)
      if (noted.current !== line) { noted.current = line; gameDiary.note('cube', line + (learning ? heldLine(taught) : '')) }
      if (coming.current.line !== written) coming.current = { line: written, since: now }
      if (!spoke && !talking.current && now - coming.current.since >= WRITE_MS) setWords(written)
      if (!spoke && !(asked.what === 'gone' && asked.quiet) && !talking.current && coach.hears(ask.key, now, !!guide.belief!.tracked, ask.shown)) { say(ask.line); if (ask.written) setWords(ask.written) }
    }
    if (come) return come
    if (!asks().at(now)) return missing(asks().away, now, shape)
    // Painted more often than the camera gives a picture, so it glides; what is asked is as it was at this look.
    const lens = lensOf(shape.width, shape.height), { bring, about, since } = asks(), side = learning && taught.waits ? null : asks().side, turn = guide.rest[0], ticked = sight.current.turn + TICK_MS, from = Math.max(since, ticked), dots = asked?.what === 'find' ? lesson.points() : null
    // "Vis mig den blå midte": there it is, as soon as it comes into sight.
    const marks = learning && bring ? taught.marks : []
    return (t) => {
      const held = asks().at(t)
      return !held ? '' : t < ticked ? seenOn(held.pose, lens, 1 - (ticked - t) / TICK_MS) : dots ? dotsOn(held.pose, lens, dots, t - Math.max(dots.since, ticked), held.fade) : arrowOn({ ...held, lens, turn, side, bring, about, age: t - from }) + (marks.length ? dotsOn(held.pose, lens, { piece: [], place: marks }, t - from, held.fade) : '')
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
    if (how.current.mode === 'learn' && (lesson.over.current || guide.phase === 'turn') && lesson.again(performance.now(), last.current.key)) return
    stop()
    talking.current = false
    coach.mark(last.current.key, performance.now())
    lines.say(last.current.line)
  }

  return (
    <CubeScreen
      celebration={celebration}
      mode={<ModeSwitch mode={mode} onMode={choose} />}
      above={
        // As high in both, so the picture stands still when one gives way to the other.
        <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 'calc(clamp(28px, 6vmin, 44px) + 22px)' }}>
          {left === null ? <CubeSides {...seen} asked={asked} /> : <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            {mode === 'learn' && lesson.goal && <GoalChip stage={lesson.goal} onPress={() => { audio.updateUserInteraction(); sfx.play('tap'); lesson.step() }} />}
            <TurnsLeft key={mode} left={left} />
          </Box>}
        </Box>
      }
      controls={<><HearAgain onPress={repeat} /><VoiceSwitch mute={mute} onPress={hush} /></>}
    >
      <CubeMirror words={lesson.card || !words ? '' : mode === 'learn' ? <ColorWords text={words} /> : words} onLook={onLook} where={where} idle={covered} standStill={() => nearer.asking} onProblem={(refused) => { if (!over.current) { over.current = true; stop(); onProblem(refused) } }} />
      {lesson.card && <LessonCard {...lesson.card} onGo={() => { audio.updateUserInteraction(); sfx.play('tap'); lesson.show(null); if (guide.phase === 'look') looks([AGAIN_LINE]); else lesson.step() }} />}
      {import.meta.env.DEV && <span hidden data-cube-live={left === null ? 'look' : 'turn'} data-cube-next={left ? guide.rest[0] : undefined} data-cube-state={guide.cube} data-cube-want={mode === 'learn' && lesson.teacher.next ? `${lesson.teacher.next.want.up}${lesson.teacher.next.want.front ?? ''}${lesson.teacher.next.want.aside ?? ''}` : undefined} data-cube-rung={mode === 'learn' ? lesson.teacher.ladder.rung : undefined} data-cube-trick={mode === 'learn' ? lesson.teacher.next?.trick : undefined} data-cube-stage={mode === 'learn' ? lesson.teacher.learn.stage ?? undefined : undefined} />}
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
