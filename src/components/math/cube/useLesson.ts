import { useEffect, useRef, useState } from 'react'
import { CUBE_LAYER_ART, CUBE_SOLVED, CUBE_STEP_ART } from '../../../assets/games/cube'
import { BROKE_LINE, ARROW_LINE, PLAN_LINE, TRICK_LINES, TRICK_NAMES, TURN_BACK_LINE } from '../../../config/cube/cubePhrases'
import { cubeSession } from '../../../services/cubeSession'
import { gameDiary } from '../../../services/gameDiary'
import { mascotBus } from '../../../services/mascotBus'
import { sfx } from '../../../services/sfxClient'
import type { Asked } from './cubeAsks'
import type { LearnAsks } from './learnAsks'
import type { Card } from './LessonCard'
import type { Rung } from './helpLadder'
import { doneLine, holdLine, lineOf, petalOf, questionOf, trickLine, wordFor, wordsOf } from './learnWords'
import type { LearnTurn, Task } from './learnGuide'
import type { Stage } from './methodSolver'
import type { CubeCoach } from './scan/cubeCoach'
import type { CubeGuide } from './scan/cubeGuide'
import { StepMemory } from './stepMemory'
import { Teacher } from './teacher'

// Lær in `CubeLive`: the cards, the questions, the rhymes and what is paid. `teacher.ts` decides how much help there is;
// here it is said, and nothing here knows about the camera.

/** Something to do now, in words. `shown`: the drawing says it too. `written`: this stands in writing instead. */
export interface Ask { key: string; line: string; shown?: boolean; written?: string }

export interface LessonDeps {
  guide: CubeGuide
  asks: LearnAsks
  coach: CubeCoach
  /** Said at once; and said to the end, one after the other, and then `after`. */
  say: (line: string | null) => void
  sayFirst: (lines: readonly string[], after?: () => void) => void
  /** Said also when the voice is off: somebody pressed for it. */
  aloud: (line: string) => void
  /** In writing only. */
  write: (line: string) => void
  /** Nothing is being said, and what is written has been there long enough. */
  silent: () => boolean
  /** So many pieces came into place. */
  onPieces: (n: number) => void
  /** A step is done: now, while its card comes up. */
  onCheer: () => void
  /** Its line is said; `then`: when a sticker, if one was due, is given. */
  onStep: (then: () => void) => void
}

/** How the whole cube is done is said once while the app is open, to one who has not done the first step often. */
const PLAN_TIMES = 3
let planned = false
/** The trick's line waits so long for the cube to be held as the rhyme goes: just after a turn it is read as standing otherwise. */
const RHYME_WAITS_MS = 1500

/** The same question is said so often in a game; then it stands in writing, and the coach says it to one who is stuck. */
const ASKED = 2

export function useLesson(deps: LessonDeps) {
  const live = useRef(deps)
  live.current = deps
  const [memory] = useState(() => new StepMemory(cubeSession))
  const [teacher] = useState(() => { const t = new Teacher(deps.asks, memory.times, memory.tooHard); t.speaks = true; return t })
  const [card, setCard] = useState<Card | null>(null)
  /** The same for what runs past React. */
  const over = useRef<Card | null>(null)
  const show = (next: Card | null) => { if (next === over.current) return; over.current = next; setCard(next) }
  // While the sides are shown: a card is up for some seconds only, and came without its picture.
  useEffect(() => { for (const src of [...CUBE_LAYER_ART, ...Object.values(CUBE_STEP_ART), CUBE_SOLVED]) new Image().src = src }, [])
  /** What was asked last, how often each question was said, and since when the dots are there. */
  const mind = useRef({ task: '', said: new Map<string, number>(), rung: null as Rung | null, since: 0, warned: false, given: false, due: 0 })
  /** For the turn that is asked for: its word, if the arrow goes that way. Decided when it is said, or it would change with every shake. */
  const word = useRef({ of: null as LearnTurn | null, is: null as string | null })

  const keyOf = (next: LearnTurn) => (teacher.underWay ? `trick${next.trick}` : `find${nameOf(next.task)}`)
  // A white edge that was to be found and is now pointed at is another thing to say; so is one that has room now.
  const shown = () => teacher.ladder.rung !== 'ask'
  const nameOf = (t: Task) => `${t.stage}${t.kind}${t.piece?.join('') ?? ''}${t.kind === 'petal' && teacher.next?.task === t ? petalOf(teacher.next, live.current.guide.cube, shown()) : ''}`

  /** The picture of the step, for as long as its line lasts; before the first one, the whole way. */
  const step = (first: readonly string[] = []) => {
    const stage = teacher.learn.stage
    if (!stage) return
    mind.current.task = ''
    if (!planned && stage === 1 && memory.times(1) < PLAN_TIMES) {
      planned = true
      show({ stage, done: false, plan: true })
      live.current.coach.fresh()
      live.current.sayFirst([...first, PLAN_LINE], () => step())
      return
    }
    gameDiary.note('cube', `step ${stage} begins`)
    show({ stage, done: false })
    live.current.coach.fresh()
    live.current.sayFirst([...first, wordsOf(stage).goal], begun)
  }

  const begun = () => { if (over.current && !over.current.done) show(null) }

  /** A turn was seen. */
  const turned = (now: number): void => {
    const m = teacher.last, { coach, say, sayFirst, onPieces } = live.current
    if (!m) return
    if (m.placed) onPieces(m.placed)
    if (over.current?.done) { if (m.done) show({ ...over.current, stage: m.done, line: doneLine(m.done, live.current.guide.cube) }); return }
    show(null)
    if (m.done) { finished(m.done); return }
    if (m.broke || (m.back && teacher.learn.mends)) {
      sfx.play('tap')
      sayFirst([m.broke ? BROKE_LINE : TURN_BACK_LINE])
      coach.mark('turn', now)
      return
    }
    // Another turn than we had in mind, and no harm done: followed in silence (PRD 02 D10).
    if (!m.helps) { say(null); return }
    sfx.play('correct')
    mascotBus.emit('correct')
    say(null)
    const next = teacher.next
    // The same thing still to be found, or the same trick: heard already, so only a reminder after a while.
    if (next && mind.current.task === nameOf(next.task)) coach.mark(keyOf(next), now)
    else coach.fresh()
  }

  const finished = (stage: Stage) => {
    gameDiary.note('cube', `step ${stage} done`)
    const line = doneLine(stage, live.current.guide.cube)
    show({ stage, done: true, line })
    memory.done(stage)
    mind.current.given = false
    live.current.onCheer()
    live.current.sayFirst([line], praised)
  }

  /** The line about it is said: a sticker, if one is due, and then the two ways on. */
  const praised = () => {
    if (mind.current.given) return
    mind.current.given = true
    live.current.onStep(() => { if (over.current?.done) show({ ...over.current, rest: true }) })
  }
  /** Whole in the hands of the child: the last step was done too. */
  const home = () => { const m = teacher.last; if (m?.done) memory.done(m.done) }
  /** Another cube than before. */
  const anew = () => { memory.anew(); teacher.ladder.anew(); mind.current = { task: '', said: new Map(), rung: null, since: 0, warned: false, given: false, due: 0 } }

  /**
   * "Hør igen": under a card its line once more, otherwise the next help at once (PRD 02 D8), so nobody who is stuck is without
   * a way on. False: what was asked last is what helps (hold it otherwise, hold it up), so that is said again.
   */
  const again = (now: number, key: string): boolean => {
    const { say, sayFirst, aloud, coach, asks } = live.current, card = over.current, next = teacher.next
    if (card) {
      const line = lineOf(card)
      sayFirst([line], card.plan ? () => step() : card.done ? praised : begun)
      aloud(line)
      return true
    }
    if (!next || asks.tips || ['bring', 'gone', 'nearer'].includes(key)) return false
    const rung = teacher.up()
    gameDiary.note('cube', `asked for help: ${rung}`)
    // The trick is not said yet: it comes now by itself, and then its arrow.
    if (rung === 'arrow' && next.trick && next.first && !teacher.underWay) { say(null); return true }
    const ask = words({ what: rung === 'arrow' ? 'turn' : 'find' }) ?? { key: 'turn', line: ARROW_LINE }, line = ask.written ?? ask.line
    say(line)
    aloud(line)
    coach.mark(ask.key, now)
    return true
  }

  /** Before `asks.look`, with every picture. */
  const look = (now: number, seen: boolean) => {
    const next = teacher.next, { silent } = live.current, m = mind.current
    // The first question is said before any help comes: the help's clock waits for it.
    const rung = teacher.look(now, seen && !!next && (m.task === nameOf(next.task) || !!next.undo), silent(), live.current.guide.doubt)
    if (rung !== m.rung) { m.rung = rung; m.since = now }
  }

  /** After it: is there something to say that is said once? True when there was. */
  const speak = (asked: Asked, now: number): boolean => {
    const next = teacher.next, m = mind.current, { say, write, silent, guide, coach } = live.current
    if (!next || asked.what === 'hold' || asked.what === 'gone' || asked.what === 'nearer') return false
    // Just given up: the arrow comes with the next picture, or a ring to where it can lie, and no question about what is not held in sight.
    if (asked.what !== 'turn' && live.current.asks.gaveUp) return asked.what === 'find'
    const name = nameOf(next.task), asks = m.task !== name && !next.undo && asked.what === 'find'
    // Its question, or the trick's rhyme, is still to be said, when the last line is over and the cube is in sight. Until then nobody else says it: it was heard twice in five seconds.
    if (!silent() || (m.task !== name && !guide.belief?.tracked)) return asks || !!teacher.due && asked.what === 'find'
    if (m.task !== name && !next.undo) {
      m.task = name
      if (asked.what !== 'turn') {
        const line = questionOf(next, guide.cube, guide.layout, shown()), often = m.said.get(line) ?? 0
        m.said.set(line, often + 1)
        coach.mark(`find${name}`, now)
        // It looks wrecked from here on, until the last corner.
        const warn = next.task.kind === 'twist' && !m.warned ? wordsOf(8).warn : undefined
        if (warn) { m.warned = true; live.current.sayFirst([warn, line]) } else if (often < ASKED) say(line)
        else write(line)
        return true
      }
    }
    if (teacher.due) {
      const row = teacher.ladder.row(next.stage), held = live.current.asks.heldFor(next.want)
      if (row.rhyme && !held && now - (m.due ||= now) < RHYME_WAITS_MS) return asked.what === 'find'
      m.due = 0
      const line = trickLine(teacher.due, row, held)
      teacher.told()
      if (line) { say(line); coach.mark(`trick${next.trick}`, now); return true }
    }
    return false
  }

  /** What is asked, in words. Null: the same as in Løs. */
  const words = (asked: Asked): Ask | null => {
    const next = teacher.next, { asks, guide } = live.current
    if (!next) return null
    if (asked.what === 'hold') { const line = holdLine(asked.want, asks.bring, guide.layout); return { key: `hold${line}`, line, shown: true } }
    const row = teacher.ladder.row(next.stage), w = word.current
    if (asked.what !== 'turn') w.of = null
    // Until it is said it may still change: the first look after a turn is often a quarter wrong.
    else if (asks.heading !== null && (w.of !== next || live.current.coach.key !== `word${guide.rest.length}`)) { w.of = next; w.is = wordFor(next.word, asks.heading) }
    // What is said is true only while it is held as the words go; what stands in writing is the rhyme all the way, or it flickered after every turn.
    const held = asked.what === 'turn' && next.word ? w.of === next && w.is !== null : asks.heldFor(next.want)
    const rhyme = next.trick && !next.undo && !asks.gaveUp ? (row.rhyme ? TRICK_LINES : TRICK_NAMES)[next.trick] : undefined
    if (asked.what === 'find') return { key: keyOf(next), line: teacher.underWay && rhyme ? rhyme : questionOf(next, guide.cube, guide.layout, shown()) }
    if (asked.what !== 'turn' || !rhyme) return null
    // The first times every turn has its word; the rhyme stands in writing all the way.
    return row.words && next.word && held ? { key: `word${guide.rest.length}`, line: next.word, written: rhyme } : { key: 'turn', line: ARROW_LINE, shown: true, written: rhyme }
  }

  /** The dots, for when there is no arrow: also while a trick's line is said, or nobody knows which corner it is about. */
  const points = () => (mind.current.rung !== 'ask' || teacher.over ? { ...teacher.points, since: mind.current.since } : null)

  /** What is being made just now, for the picture above. */
  const goal = card ? null : teacher.learn.stage

  return { teacher, goal, card, over, show, step, turned, look, speak, words, points, home, anew, again }
}
