import React, { useEffect, useRef, useState } from 'react'
import { ArrowRight, Camera, Hand, RotateCw, Sparkles, Undo2 } from 'lucide-react'
import { Box, ButtonBase, Typography } from '@mui/material'
import { useCelebration } from '../../common/CelebrationEffect'
import { MathRepeatButton } from '../../common/RepeatButton'
import type { GuideReaction } from '../../common/ThemeMascot'
import {
  CUBE_PARTS, LESSON_WORDS, LOST_LINE, OWN_SOLVED_LINE, TAP_NEXT_LINE, TURN_BACK_LINE, WATCHING_LINE, WRONG_WAY_LINE, holdLine, showLine, type LessonWords,
} from '../../../config/cube/cubePhrases'
import type { Face } from '../../../config/cube/cubeColors'
import { getCategoryTheme } from '../../../config/categoryThemes'
import { useTaskRun } from '../../../hooks/useTaskRun'
import { cameraAllowed, cubeSession, type OwnMode } from '../../../services/cubeSession'
import { mascotBus } from '../../../services/mascotBus'
import { sfx } from '../../../services/sfxClient'
import CameraConsent from './CameraConsent'
import { cueFor, sideLine } from './coachLines'
import CubeCameraView from './CubeCameraView'
import { CubeButton, CubeScreen } from './CubeScreen'
import CubeStage, { type CubeStageHandle } from './CubeStage'
import { invertTurn, isSolved, makeTurn, turnCube, turnFace, turnQuarters, type CubeState, type Turn } from './cubeModel'
import { viewShowing } from './cubeView'
import { stageLesson } from './lessons'
import { cubeAt, learnRun, saveOf, type OwnRun } from './ownCube'
import { cameraPossible } from './scan/cubeCamera'
import type { Light, Pixels } from './scan/facelets'
import { TurnWatcher, sideToWatch } from './scan/watchTurn'
import { MEND, SHOW_AGAIN } from './putRight'
import { useCameraGate } from './useCameraGate'
import { useCubeLines, type CubeAudio } from './useCubeLines'

// The real cube's way home, one turn at a time (cube PRD §4.3). Knap: the arrow shows the turn, the child
// makes it on the cube in their hands and taps Næste (or the arrow). The app cannot see a mistake, so the
// cube on screen always shows how the real one SHOULD look, Tilbage takes the last turn back, and
// "Vis terningen igen" starts again from however it really is.
//
// Kamera: the app watches the side facing away and does Næste by itself; the buttons stay, because the
// camera cannot see everything. A wrong turn is shown on screen with the way back.

const TURN_MS = 900
const HALF_CLICK_MS = 700
/** Kamera: no turn seen for this long. */
const QUIET_MS = 15000
/** Longer than the line itself takes. */
const LOST_AGAIN_MS = 9000
/** One finished solve, or one finished stage, is about as many turns as a round elsewhere. */
const TASKS_IN_ROUND = 1

export interface CubeOwnRunProps {
  run: OwnRun
  at: number
  audio: CubeAudio
  /** The colours as the scan saw them, while this screen lives. */
  palette?: Readonly<Record<Face, Light>>
  intro?: string
  /** Leave the run, with the cube as it is now. */
  onBack: (now: CubeState) => void
  /** The real cube looks different, or a new one: fill it in again, starting from this one or from nothing. */
  onCheck: (expected: CubeState) => void
  onNew: () => void
  /** From the method to the short way, after a stage. */
  onSolve: (cube: CubeState) => void
}

const CubeOwnRun: React.FC<CubeOwnRunProps> = ({ run: first, at: from, audio, palette, intro, onBack, onCheck, onNew, onSolve }) => {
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
  /** Kamera: a wrong turn the camera saw, still to be undone. */
  const [detour, setDetour] = useState<Turn | null>(null)
  const gate = useCameraGate()
  const [mode, setMode] = useState<OwnMode>(() => (cameraPossible() && cameraAllowed() ? cubeSession.mode() : 'knap'))
  const watcher = useRef<{ key: string; w: TurnWatcher } | null>(null)
  const quiet = useRef(0)
  const lostAt = useRef(-Infinity)

  const words: LessonWords | null = run.stage ? LESSON_WORDS[stageLesson(run.stage).id] : null
  const named = (f: Face): Face => run.layout[f]
  const step = run.plan[Math.min(at, run.plan.length - 1)]
  const hint = detour ? invertTurn(detour) : step.turn

  /** What to do now: how to hold it when that is new, then the turn. */
  const cue = (r: OwnRun, i: number, fresh: boolean, before: (string | undefined)[] = [], how: OwnMode = mode) => {
    const p = r.plan[i], last = fresh ? undefined : r.plan[i - 1]
    if (!p) return
    quiet.current = 0
    const held = !last || last.hold.up !== p.hold.up || last.hold.front !== p.hold.front
    const turn = r.kind === 'solve' ? sideLine(p.turn, p, true, (f) => r.layout[f]) : cueFor(p, held ? undefined : last, true) ?? p.word
    stop()
    sayAll([...before, held ? holdLine(r.layout[p.hold.up], r.layout[p.hold.front]) : undefined, turn, how === 'kamera' ? seeLine(r, i) : undefined])
  }
  /** Said when the camera cannot see this turn from behind. */
  const seeLine = (r: OwnRun, i: number): string | undefined => {
    const target = sideToWatch({ cube: cubeAt(r, i), turn: r.plan[i].turn, hold: r.plan[i].hold })
    if (target?.back) return undefined
    return target ? showLine(r.layout[target.side]) : TAP_NEXT_LINE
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
    const half = turnQuarters(turn) === 2, ms = half ? HALF_CLICK_MS : TURN_MS
    setBusy(true)
    const began = stage.current?.play(half ? makeTurn(turnFace(turn), 1) : turn, ms, () => {
      if (half) stage.current?.play(makeTurn(turnFace(turn), 1), ms, done)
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
    mascotBus.emit(whole ? 'round' : 'correct')
    stop()
    sayAll([whole ? OWN_SOLVED_LINE : words?.done], () => {
      // The seam: a sticker is given when the last word is said, before anything new begins.
      if (crossed) fx.stopCelebration()
      task.thenContinue(() => { setReaction(null); setBusy(false); setRest(true) })
    })
  }

  const goBackOn = () => {
    show(invertTurn(detour!), () => { setDetour(null); setBusy(false); cue(run, at, true) })
  }
  const next = () => {
    audio.updateUserInteraction()
    if (busy || rest || !run.plan[at]) return
    stop()
    if (detour) { goBackOn(); return }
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
    if (busy || (at === 0 && !detour)) return
    stop()
    if (detour) { goBackOn(); return }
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
    say(sideLine(hint, step, true, named))
    stage.current?.showHow()
  }

  // ----- Kamera ---------------------------------------------------------------------------------------
  const onFrame = (px: Pixels, now: number): boolean => {
    if (busy || rest) return false
    const cube = real()
    const want = { cube, turn: hint, hold: step.hold, layout: run.layout }
    const key = `${run.stage ?? ''}${at}${detour ?? ''}`
    if (!watcher.current) watcher.current = { key, w: new TurnWatcher(want, palette) }
    else if (watcher.current.key !== key) { watcher.current.key = key; watcher.current.w.next(want) }
    const { w } = watcher.current
    const e = w.feed(px, now)
    if (e === 'done') { sfx.play('correct'); next() }
    else if (e === 'lost' || (typeof e === 'object' && detour)) {
      // Said whole, and then a while of peace: the watcher goes on noticing it several times a second.
      if (now - lostAt.current > LOST_AGAIN_MS) { lostAt.current = quiet.current = now; stop(); say(LOST_LINE) }
    }
    else if (typeof e === 'object') {
      const { wrong } = e
      stop()
      say(turnFace(wrong) === turnFace(hint) ? WRONG_WAY_LINE : TURN_BACK_LINE)
      show(wrong, () => { setBusy(false); setDetour(wrong) })
    } else {
      // Never a silent wait: after a while the turn is said again, and how to show it.
      quiet.current ||= now
      if (now - quiet.current > QUIET_MS) { quiet.current = now; stop(); sayAll([sideLine(hint, step, true, named), seeLine(run, at) ?? WATCHING_LINE]) }
    }
    return w.seen
  }
  const switchTo = (to: OwnMode) => {
    audio.updateUserInteraction()
    if (to === mode) return
    sfx.play('tap')
    const go = () => {
      watcher.current = null
      quiet.current = 0
      setMode(to)
      cubeSession.setMode(to)
      stop()
      if (!rest && !busy) sayAll([to === 'kamera' ? WATCHING_LINE : undefined, sideLine(hint, step, true, named), to === 'kamera' && !detour ? seeLine(run, at) : undefined])
    }
    if (to === 'kamera') void gate.withCamera(go)
    else go()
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

  /** The cube in the child's hands, as far as anyone knows: a wrong turn the camera saw counts. */
  const real = (): CubeState => (detour ? turnCube(cubeAt(run, at), detour) : cubeAt(run, at))
  /** Said no to the camera, or has none: the cube is mended by tapping. */
  const seen = cameraPossible() && cameraAllowed()
  const over = rest && isSolved(cubeAt(run, at))
  return (
    <CubeScreen
      title={words?.title ?? CUBE_PARTS.egen.title}
      onBack={() => { stop(); audio.cancelCurrentAudio(); if (isSolved(real())) onNew(); else onBack(real()) }}
      celebration={{ show: fx.showCelebration, intensity: fx.celebrationIntensity, duration: fx.celebrationDuration, onComplete: fx.stopCelebration }}
      guideReaction={reaction}
      above={
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <StepCount at={Math.min(at + 1, run.plan.length)} of={run.plan.length} />
          {cameraPossible() && <ModeSwitch mode={mode} onPick={switchTo} />}
        </Box>
      }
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
            <CubeButton dataId="back" label="Tilbage" icon={<Undo2 size={24} />} onPress={back} disabled={busy || (at === 0 && !detour)} />
            <Box data-cube-control="repeat" sx={{ display: 'flex', justifyContent: 'center', '& button': { whiteSpace: 'nowrap' } }}><MathRepeatButton onClick={repeat} disabled={busy} /></Box>
            <CubeButton dataId="check" {...(seen ? SHOW_AGAIN : MEND)} onPress={leave(() => onCheck(real()))} disabled={busy} />
          </>
        )
      }
    >
      <Box sx={{ position: 'absolute', inset: 0, containerType: 'size', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, '@media (orientation: landscape)': { flexDirection: 'row' } }}>
        {mode === 'kamera' && !rest && (
          <Box sx={{ flex: '0 0 auto', width: 'min(62cqw, 32cqh)', '@media (orientation: landscape)': { width: 'min(34cqw, 62cqh)' } }}>
            <CubeCameraView onFrame={onFrame} onProblem={() => { setMode('knap'); cubeSession.setMode('knap'); if (!busy) cue(run, at, true, [], 'knap') }} />
          </Box>
        )}
        <Box sx={{ flex: '1 1 0', minWidth: 0, minHeight: 0, width: '100%', '@media (orientation: landscape)': { width: 'auto', height: '100%' } }}>
          <CubeStage
            ref={stage}
            initial={initial}
            layout={run.layout}
            hold={step.hold}
            view={detour ? viewShowing(step.hold, [turnFace(hint)], step.view) : step.view}
            hint={busy || rest ? null : hint}
            preview
            enabled={false}
            onHintTap={next}
            onTouch={audio.updateUserInteraction}
          />
        </Box>
      </Box>
      <CameraConsent open={gate.asking} onYes={gate.yes} onNo={gate.no} />
    </CubeScreen>
  )
}

/** Knap: the child says when. Kamera: the app looks. */
const ModeSwitch: React.FC<{ mode: OwnMode; onPick: (m: OwnMode) => void }> = ({ mode, onPick }) => {
  const theme = getCategoryTheme('math')
  return (
    <Box role="group" aria-label="Knap eller kamera" sx={{ display: 'flex', borderRadius: '999px', background: `${theme.tileSurface}, #FFFFFF` }}>
      {([['knap', 'Knap', Hand], ['kamera', 'Kamera', Camera]] as const).map(([m, label, Icon]) => (
        <ButtonBase
          key={m}
          data-cube-ui={`mode-${m}`}
          aria-pressed={m === mode}
          onClick={() => onPick(m)}
          sx={{
            minHeight: 44, minWidth: 44, px: 1.75, gap: 0.75, borderRadius: '999px', fontFamily: 'inherit', fontWeight: 700, fontSize: '1rem', color: theme.onTileColor,
            border: `3px solid ${m === mode ? theme.accentColor : 'transparent'}`, opacity: m === mode ? 1 : 0.72,
          }}
        >
          <Icon size={20} />{label}
        </ButtonBase>
      ))}
    </Box>
  )
}

const StepCount: React.FC<{ at: number; of: number }> = ({ at, of }) => {
  const theme = getCategoryTheme('math')
  return (
    <Typography data-cube-count sx={{ px: 2, py: 0.5, borderRadius: '999px', background: `${theme.tileSurface}, #FFFFFF`, color: theme.onTileColor, fontWeight: 700, fontSize: '1.05rem', whiteSpace: 'nowrap' }}>
      {at} af {of}
    </Typography>
  )
}

export default CubeOwnRun
