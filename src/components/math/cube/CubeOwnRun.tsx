import React, { useEffect, useRef, useState } from 'react'
import { ArrowRight, RotateCw, ScanSearch, Sparkles, Undo2 } from 'lucide-react'
import { Box, Typography } from '@mui/material'
import { useCelebration } from '../../common/CelebrationEffect'
import { MathRepeatButton } from '../../common/RepeatButton'
import type { GuideReaction } from '../../common/ThemeMascot'
import { CUBE_PARTS, LESSON_WORDS, OWN_SOLVED_LINE, holdLine, type LessonWords } from '../../../config/cube/cubePhrases'
import type { Face } from '../../../config/cube/cubeColors'
import { getCategoryTheme } from '../../../config/categoryThemes'
import { useTaskRun } from '../../../hooks/useTaskRun'
import { cubeSession } from '../../../services/cubeSession'
import { mascotBus } from '../../../services/mascotBus'
import { sfx } from '../../../services/sfxClient'
import { cueFor, sideLine } from './coachLines'
import { CubeButton, CubeScreen } from './CubeScreen'
import CubeStage, { type CubeStageHandle } from './CubeStage'
import { invertTurn, isSolved, makeTurn, turnFace, turnQuarters, type CubeState, type Turn } from './cubeModel'
import { stageLesson } from './lessons'
import { cubeAt, learnRun, saveOf, type OwnRun } from './ownCube'
import type { CubeAudio } from './useCubeLines'
import { useCubeLines } from './useCubeLines'

// The real cube's way home, one turn at a time (cube PRD §4.3). Knap: the arrow shows the turn, the child
// makes it on the cube in their hands and taps Næste (or the arrow). The app cannot see a mistake, so the
// cube on screen always shows how the real one SHOULD look, Tilbage takes the last turn back, and
// "Tjek den" starts again from however it really is.

const TURN_MS = 420
/** One finished solve, or one finished stage, is about as many turns as a round elsewhere. */
const TASKS_IN_ROUND = 1

export interface CubeOwnRunProps {
  run: OwnRun
  at: number
  audio: CubeAudio
  intro?: string
  /** Leave the run, with the cube as it is now. */
  onBack: (now: CubeState) => void
  /** The real cube looks different, or a new one: fill it in again, starting from this one or from nothing. */
  onCheck: (expected: CubeState) => void
  onNew: () => void
  /** From the method to the short way, after a stage. */
  onSolve: (cube: CubeState) => void
}

const CubeOwnRun: React.FC<CubeOwnRunProps> = ({ run: first, at: from, audio, intro, onBack, onCheck, onNew, onSolve }) => {
  const stage = useRef<CubeStageHandle>(null)
  const { sayAll, say, stop } = useCubeLines(audio)
  const task = useTaskRun({ tasksInRound: TASKS_IN_ROUND, gameId: 'math.cube' })
  const fx = useCelebration()
  const [run, setRun] = useState(first)
  const [at, setAt] = useState(from)
  const [busy, setBusy] = useState(false)
  const [rest, setRest] = useState(false)
  const [reaction, setReaction] = useState<GuideReaction>(null)
  const [initial] = useState(() => cubeAt(first, from))

  const words: LessonWords | null = run.stage ? LESSON_WORDS[stageLesson(run.stage).id] : null
  const named = (f: Face): Face => run.layout[f]
  const step = run.plan[Math.min(at, run.plan.length - 1)]

  /** What to do now: how to hold it when that is new, then the turn. */
  const cue = (r: OwnRun, i: number, fresh: boolean, before: (string | undefined)[] = []) => {
    const p = r.plan[i], last = fresh ? undefined : r.plan[i - 1]
    if (!p) return
    const held = !last || last.hold.up !== p.hold.up || last.hold.front !== p.hold.front
    const turn = r.kind === 'solve' ? sideLine(p.turn, p, true, (f) => r.layout[f]) : cueFor(p, held ? undefined : last, true) ?? p.word
    stop()
    sayAll([...before, held ? holdLine(r.layout[p.hold.up], r.layout[p.hold.front]) : undefined, turn])
  }

  const begun = useRef(false)
  useEffect(() => {
    if (begun.current) return
    begun.current = true
    cubeSession.saveOwn(saveOf(run, at))
    cue(run, at, true, [intro, at === 0 ? words?.goal : undefined, at === 0 ? words?.warn : undefined])
    return () => { begun.current = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** A half turn is one step shown as two clicks. */
  const show = (turn: Turn, done: () => void) => {
    const half = turnQuarters(turn) === 2
    setBusy(true)
    const began = stage.current?.play(half ? makeTurn(turnFace(turn), 1) : turn, TURN_MS, () => {
      if (half) stage.current?.play(makeTurn(turnFace(turn), 1), TURN_MS, done)
      else done()
    })
    if (!began) setBusy(false)
  }

  const finish = () => {
    const end = cubeAt(run, run.plan.length)
    const whole = isSolved(end)
    cubeSession.saveOwn(whole ? null : saveOf(learnRun(end, run.pays) ?? run, 0))
    const crossed = run.pays && task.completeTask(true).crossedLevel
    setReaction('cheer')
    fx.celebrateTier(whole ? 'page' : 'streak')
    if (whole) mascotBus.emit('streak')
    stop()
    sayAll([whole ? OWN_SOLVED_LINE : words?.done], () => {
      // The seam: a sticker is given when the last word is said, before anything new begins.
      if (crossed) fx.stopCelebration()
      task.thenContinue(() => { setReaction(null); setBusy(false); setRest(true) })
    })
  }

  const next = () => {
    audio.updateUserInteraction()
    if (busy || rest || !run.plan[at]) return
    stop()
    show(run.plan[at].turn, () => {
      setAt(at + 1)
      if (at + 1 >= run.plan.length) { finish(); return }
      setBusy(false)
      cubeSession.saveOwn(saveOf(run, at + 1))
      cue(run, at + 1, false)
    })
  }
  const back = () => {
    audio.updateUserInteraction()
    if (busy || at === 0) return
    stop()
    show(invertTurn(run.plan[at - 1].turn), () => {
      setBusy(false)
      setAt(at - 1)
      cubeSession.saveOwn(saveOf(run, at - 1))
      cue(run, at - 1, true)
    })
  }
  const repeat = () => {
    audio.updateUserInteraction()
    stop()
    say(sideLine(step.turn, step, true, named))
  }
  const goOn = () => {
    audio.updateUserInteraction()
    sfx.play('tap')
    const r = learnRun(cubeAt(run, run.plan.length), run.pays)
    if (!r) return
    fx.stopCelebration()
    setRun(r)
    setAt(0)
    setRest(false)
    cubeSession.saveOwn(saveOf(r, 0))
    const w: LessonWords = LESSON_WORDS[stageLesson(r.stage!).id]
    cue(r, 0, true, [w.goal, w.warn])
  }
  const leave = (fn: () => void) => () => { audio.updateUserInteraction(); sfx.play('tap'); stop(); fn() }

  const over = rest && isSolved(cubeAt(run, at))
  return (
    <CubeScreen
      title={words?.title ?? CUBE_PARTS.egen.title}
      onBack={() => { stop(); audio.cancelCurrentAudio(); if (over) onNew(); else onBack(cubeAt(run, at)) }}
      celebration={{ show: fx.showCelebration, intensity: fx.celebrationIntensity, duration: fx.celebrationDuration, onComplete: fx.stopCelebration }}
      guideReaction={reaction}
      above={<StepCount at={Math.min(at + 1, run.plan.length)} of={run.plan.length} />}
      controls={
        rest ? (
          over ? <CubeButton dataId="new" label="En til" icon={<RotateCw size={24} />} onPress={leave(onNew)} strong /> : (
            <>
              <CubeButton dataId="on" label="Videre" icon={<ArrowRight size={24} />} onPress={goOn} strong />
              <CubeButton dataId="solve" label="Løs den" icon={<Sparkles size={24} />} onPress={leave(() => onSolve(cubeAt(run, at)))} />
            </>
          )
        ) : (
          <>
            <CubeButton dataId="next" label="Næste" icon={<ArrowRight size={24} />} onPress={next} disabled={busy} strong />
            <CubeButton dataId="back" label="Tilbage" icon={<Undo2 size={24} />} onPress={back} disabled={busy || at === 0} />
            <Box data-cube-control="repeat" sx={{ display: 'flex', justifyContent: 'center', '& button': { whiteSpace: 'nowrap' } }}><MathRepeatButton onClick={repeat} disabled={busy} /></Box>
            <CubeButton dataId="check" label="Tjek den" icon={<ScanSearch size={24} />} onPress={leave(() => onCheck(cubeAt(run, at)))} disabled={busy} />
          </>
        )
      }
    >
      <CubeStage
        ref={stage}
        initial={initial}
        layout={run.layout}
        hold={step.hold}
        view={step.view}
        hint={busy || rest ? null : step.turn}
        enabled={false}
        onHintTap={next}
        onTouch={audio.updateUserInteraction}
      />
    </CubeScreen>
  )
}

const StepCount: React.FC<{ at: number; of: number }> = ({ at, of }) => {
  const theme = getCategoryTheme('math')
  return (
    <Typography data-cube-count sx={{ px: 2, py: 0.5, borderRadius: '999px', background: `${theme.tileSurface}, #FFFFFF`, color: theme.onTileColor, fontWeight: 700, fontSize: '1.05rem' }}>
      {at} af {of}
    </Typography>
  )
}

export default CubeOwnRun
