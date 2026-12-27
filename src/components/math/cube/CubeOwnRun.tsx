import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Camera, FlipHorizontal2, Hand, RotateCw, Sparkles, Undo2, Volume2, VolumeX, type LucideIcon } from 'lucide-react'
import { Box, ButtonBase, Typography } from '@mui/material'
import { useCelebration } from '../../common/CelebrationEffect'
import type { GuideReaction } from '../../common/ThemeMascot'
import {
  CUBE_PARTS, LESSON_WORDS, LOST_LINE, MORE_LINE, OWN_SOLVED_LINE, TAP_NEXT_LINE, TURN_BACK_LINE, PAIR_LINE, ROUND_LINE, WATCHING_LINE, WRONG_WAY_LINE, followLine, holdLine, twiceLine, wantLine, type LessonWords,
} from '../../../config/cube/cubePhrases'
import type { Face } from '../../../config/cube/cubeColors'
import { getCategoryTheme } from '../../../config/categoryThemes'
import { useTaskRun } from '../../../hooks/useTaskRun'
import { cameraAllowed, cubeSession, type OwnMode } from '../../../services/cubeSession'
import { mascotBus } from '../../../services/mascotBus'
import { sfx } from '../../../services/sfxClient'
import CameraConsent from './CameraConsent'
import { cueFor, sideLine } from './coachLines'
import CubeMirror from './CubeMirror'
import { CubeButton, CubeScreen, HearAgain } from './CubeScreen'
import { arrowOn, steadied, wantsRound } from './cubeArrow'
import CubeStage, { type CubeStageHandle } from './CubeStage'
import { invertTurn, isSolved, makeTurn, turnCube, turnFace, turnQuarters, type CubeState, type Turn } from './cubeModel'
import { viewShowing } from './cubeView'
import { stageLesson } from './lessons'
import { cubeAt, learnRun, saveOf, type OwnRun } from './ownCube'
import { cameraPossible, type Shape } from './scan/cubeCamera'
import { lensOf, turnBetween, type Pose } from './scan/cubePose'
import type { Light } from './scan/facelets'
import type { Blob } from './scan/stickerBlobs'
import { TurnSeer, sideToShow } from './scan/turnSeer'
import { MEND, SHOW_AGAIN } from './putRight'
import { useCameraGate } from './useCameraGate'
import { useCubeLines, type CubeAudio } from './useCubeLines'

// The real cube's way home, one turn at a time (cube PRD §4.3). Knap: the arrow shows the turn, the child
// makes it on the cube in their hands and taps Næste (or the arrow). The app cannot see a mistake, so the
// cube on screen always shows how the real one SHOULD look, Tilbage takes the last turn back, and
// "Vis terningen igen" starts again from however it really is.
//
// Kamera: the child sees themselves and the real cube, large, with the next turn as one arrow lying on it (`cubeArrow`).
// A turn that is made is seen, and the next one comes; a half turn is two of them. The buttons stay, because a camera
// cannot see everything. A wrong turn is shown with the way back. The drawn cube of Knap runs along unseen: it keeps
// the state.

const TURN_MS = 900
const HALF_CLICK_MS = 700
/** Already made on the real cube, the drawn one only catches up. */
const SEEN_MS = 380
/** Kamera: no turn seen for this long. Said this often in one step, and then never again (owner, 2026-12-27: it went on for minutes). */
const QUIET_MS = 15000
const REMINDERS = 2
/** What to do is said when it is seen how the cube is held, or after this long. */
const BLIND_MS = 1500
/** So long the cube has to be held the other way before other words are said. */
const SETTLED_MS = 400
/** Longer than the line itself takes. */
const LOST_AGAIN_MS = 9000
/** The cube is seen, but not where the turn is: ask for a side that shows it. */
const HIDDEN_MS = 4500
/** The arrow stays through a blurred picture or two, and a cube does not flip over between two of them. */
const HOLD_MS = 600
const FLIP = { degrees: 40, looks: 4 }
/** One finished solve, or one finished stage, is about as many turns as a round elsewhere. */
const TASKS_IN_ROUND = 1

interface Told { said: 'round' | 'turn' | null; since: number; from: number; reminders: number }
const freshTold = (): Told => ({ said: null, since: 0, from: 0, reminders: 0 })
/** DEV, while the owner tries both: is the picture a mirror? Kept while the page lives. */
let asMirror = false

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
  const lines = useCubeLines(audio), { stop } = lines
  const task = useTaskRun({ tasksInRound: TASKS_IN_ROUND, gameId: 'math.cube' })
  const fx = useCelebration()
  const [run, setRun] = useState(first)
  const [at, setAt] = useState(from)
  const [busy, setBusy] = useState(false)
  // The camera looks again before the screen is drawn again: the same turn seen twice would begin twice, and the second
  // begin, refused, opened a step that was still on its way. So this is known at once, and let go with the new screen.
  const moving = useRef(false)
  useLayoutEffect(() => { moving.current = busy })
  const [rest, setRest] = useState(false)
  const [reaction, setReaction] = useState<GuideReaction>(null)
  const [initial] = useState(() => cubeAt(first, from))
  /** Kamera: a wrong turn the camera saw, still to be undone. */
  const [detour, setDetour] = useState<Turn | null>(null)
  /** Kamera: the quarter that is made of a half turn. */
  const [half, setHalf] = useState<Turn | null>(null)
  const [mirrored, setMirrored] = useState(asMirror)
  const gate = useCameraGate()
  const [mode, setMode] = useState<OwnMode>(() => (cameraPossible() && cameraAllowed() ? cubeSession.mode() : 'knap'))
  const [mute, setMute] = useState(() => cubeSession.quiet())
  const sayAll = (words: readonly (string | null | undefined)[], then?: () => void) => lines.sayAll(mute ? [] : words, then)
  const say = (line: string) => { if (!mute) lines.say(line) }
  const [seer] = useState(() => new TurnSeer(palette))
  const pose = useRef<{ at: number; pose: Pose; flips: number } | null>(null)
  const hidden = useRef(0)
  const quiet = useRef(0)
  /** What this step has said so far: `null` while something else is still being said. */
  const told = useRef<Told | null>(null)
  const round = useRef(false)
  const lost = useRef({ at: -Infinity, times: 0 })

  const words: LessonWords | null = run.stage ? LESSON_WORDS[stageLesson(run.stage).id] : null
  const named = (f: Face): Face => run.layout[f]
  const step = run.plan[Math.min(at, run.plan.length - 1)]
  const hint = detour ? invertTurn(detour) : half ?? step.turn
  const route = useMemo(() => Array.from({ length: run.plan.length + 1 }, (_, i) => cubeAt(run, i)), [run])

  /** What to do now: how to hold it when that is new, then the turn. */
  const cue = (r: OwnRun, i: number, fresh: boolean, before: (string | undefined)[] = [], how: OwnMode = mode) => {
    const p = r.plan[i], last = fresh ? undefined : r.plan[i - 1]
    if (!p) return
    quiet.current = 0
    const held = !last || last.hold.up !== p.hold.up || last.hold.front !== p.hold.front
    if (how === 'kamera') { tellNext(before); return }
    const turn = r.kind === 'solve' ? sideLine(p.turn, p, true, (f) => r.layout[f]) : cueFor(p, held ? undefined : last, true) ?? p.word
    stop()
    sayAll([...before, held ? holdLine(r.layout[p.hold.up], r.layout[p.hold.front]) : undefined, turn])
  }
  /** Kamera: first what comes before; the turn itself when it is seen how the cube is held (`onLook`). */
  const tellNext = (before: (string | undefined)[] = []) => {
    stop()
    told.current = null
    round.current = false
    lost.current.times = 0
    sayAll(before, () => { told.current = freshTold() })
  }
  /** Kamera: held any way at all, so no "op" and no "ned"; the arrow lies on the cube itself. */
  const onReal = (turn: Turn, r: OwnRun = run): string => (turnQuarters(turn) === 2 ? twiceLine : followLine)(r.layout[turnFace(turn)])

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
  const show = (turn: Turn, done: () => void, seen = false) => {
    const twice = turnQuarters(turn) === 2, ms = seen ? SEEN_MS : twice ? HALF_CLICK_MS : TURN_MS
    if (moving.current) return
    moving.current = true
    setBusy(true)
    const began = stage.current?.play(twice ? makeTurn(turnFace(turn), 1) : turn, ms, () => {
      if (twice) stage.current?.play(makeTurn(turnFace(turn), 1), ms, done)
      else done()
    })
    if (!began) { moving.current = false; setBusy(false) }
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

  const goBackOn = (seen = false) => {
    show(invertTurn(detour!), () => { setDetour(null); setBusy(false); cue(run, at, true) }, seen)
  }
  const next = (seen = false) => {
    audio.updateUserInteraction()
    if (busy || rest || !run.plan[at]) return
    stop()
    if (detour) { goBackOn(seen); return }
    show(half ?? run.plan[at].turn, () => arrive(at + 1), seen)
  }
  /** The cube stands at step `i` now. */
  const arrive = (i: number, fresh = false) => {
    setDetour(null)
    setHalf(null)
    setAt(i)
    if (i >= run.plan.length) { finish(); return }
    setBusy(false)
    cubeSession.saveOwn(saveOf(run, i))
    cue(run, i, fresh)
  }
  const back = () => {
    audio.updateUserInteraction()
    if (busy || (at === 0 && !detour && !half)) return
    stop()
    if (detour) { goBackOn(); return }
    if (half) { show(invertTurn(half), () => { setBusy(false); setHalf(null); cue(run, at, true) }); return }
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
    told.current ??= { ...freshTold(), said: round.current ? 'round' : 'turn' }
    lines.say(mode === 'kamera' ? (round.current ? ROUND_LINE : onReal(hint)) : sideLine(hint, step, true, named))
    stage.current?.showHow()
  }

  // ----- Kamera ---------------------------------------------------------------------------------------
  /** Where the arrow lies. A reading that flips the cube over has to say so a few times. */
  const place = (next: Pose | null, now: number) => {
    const last = pose.current
    if (last && now - last.at > HOLD_MS) pose.current = null
    if (!next) return
    if (pose.current && turnBetween(pose.current.pose, next) > FLIP.degrees && pose.current.flips < FLIP.looks) { pose.current.flips++; pose.current.at = now; return }
    pose.current = { at: now, pose: steadied(pose.current?.pose ?? null, next), flips: 0 }
  }
  const onLook = (spots: readonly Blob[], now: number, shape: Shape): string => {
    // Between two turns there is nothing to point at.
    if (rest || busy || moving.current) return ''
    seer.want(real(), hint, run.layout, route)
    const e = seer.follow(spots, shape.width, shape.height, now), { tracked } = seer
    place(tracked?.pose ?? null, now)
    if (e === 'done') { sfx.play('correct'); next(true); return '' }
    if (typeof e === 'object' && 'at' in e) {
      stage.current?.setCube(route[e.at])
      stop()
      setBusy(true)
      arrive(e.at, true)
      return ''
    }
    if (typeof e === 'object' && 'half' in e) {
      told.current = null
      stop()
      sayAll([MORE_LINE], () => { told.current = { ...freshTold(), said: 'turn' } })
      show(e.half, () => { setBusy(false); setHalf(e.half) }, true)
      return ''
    }
    // Straight from the wrong turn to the right place, without going back first.
    if (typeof e === 'object' && detour && turnCube(real(), e.wrong) === route[at + 1]) {
      sfx.play('correct')
      stop()
      show(e.wrong, () => arrive(at + 1), true)
      return ''
    }
    // The first quarter taken back: the step begins again.
    if (typeof e === 'object' && half && !detour && e.wrong === invertTurn(half)) {
      tellNext()
      show(e.wrong, () => { setBusy(false); setHalf(null) }, true)
      return ''
    }
    if (e === 'lost' || (typeof e === 'object' && detour)) {
      // Said whole, and then a while of peace: it goes on being noticed several times a second. Twice in a step is enough.
      if (lost.current.times < REMINDERS && now - lost.current.at > LOST_AGAIN_MS) { lost.current = { at: now, times: lost.current.times + 1 }; quiet.current = now; stop(); told.current ??= freshTold(); say(LOST_LINE) }
    } else if (typeof e === 'object') {
      const { wrong } = e
      told.current = null
      stop()
      sayAll([turnFace(wrong) === turnFace(hint) ? WRONG_WAY_LINE : TURN_BACK_LINE], () => { told.current = { ...freshTold(), said: 'turn' } })
      show(wrong, () => { setBusy(false); setDetour(wrong) }, true)
      return ''
    }
    if (tracked) round.current = wantsRound(tracked.pose, hint, round.current)
    coach(!!tracked, now)
    return pose.current ? arrowOn(pose.current.pose, lensOf(shape.width, shape.height), hint, round.current, now) : ''
  }
  /** Says what to do: once when it is seen how the cube is held, again when that changes, and a few reminders. */
  const coach = (found: boolean, now: number) => {
    const t = told.current
    if (!t) return
    t.from ||= now
    const what = round.current ? 'round' : 'turn'
    if (t.said !== what && (found || (t.said === null && now - t.from > BLIND_MS))) {
      t.since ||= now
      if (t.said !== null && now - t.since < SETTLED_MS) return
      Object.assign(t, { said: what, since: 0 })
      quiet.current = now
      hidden.current = 0
      stop()
      say(what === 'round' ? ROUND_LINE : onReal(hint))
      return
    }
    if (t.said === what) t.since = 0
    if (t.reminders >= REMINDERS) return
    // The row is in sight, and none of it changes colour with this turn: another side would show it.
    // Or it may be made, and one side alone does not say.
    const { doubt } = seer
    if (!doubt && (!found || round.current || seer.telling)) hidden.current = 0
    else hidden.current ||= now
    quiet.current ||= now
    const unseen = !!hidden.current && now - hidden.current > HIDDEN_MS
    if (now - quiet.current < (unseen ? HIDDEN_MS : QUIET_MS)) return
    t.reminders++
    quiet.current = now
    stop()
    const side = unseen ? sideToShow(real(), hint) : null
    say(unseen && doubt ? PAIR_LINE : unseen ? (side ? wantLine(named(side)) : TAP_NEXT_LINE) : !found ? WATCHING_LINE : round.current ? ROUND_LINE : onReal(hint))
  }
  const switchTo = (to: OwnMode) => {
    audio.updateUserInteraction()
    if (to === mode) return
    sfx.play('tap')
    const go = () => {
      pose.current = null
      quiet.current = hidden.current = 0
      setMode(to)
      cubeSession.setMode(to)
      stop()
      if (rest || busy) return
      if (to === 'kamera') tellNext([WATCHING_LINE])
      else sayAll([holdLine(named(step.hold.up), named(step.hold.front)), sideLine(hint, step, true, named)])
    }
    if (to === 'kamera') void gate.withCamera(go)
    else go()
  }
  const hush = () => {
    audio.updateUserInteraction()
    sfx.play('tap')
    stop()
    told.current ??= freshTold()
    if (!mute) audio.cancelCurrentAudio()
    cubeSession.setQuiet(!mute)
    setMute(!mute)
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

  /** The cube in the child's hands, as far as anyone knows: what the camera saw counts. */
  const real = (): CubeState => [half, detour].reduce<CubeState>((c, t) => (t ? turnCube(c, t) : c), cubeAt(run, at))
  /** Said no to the camera, or has none: the cube is mended by tapping. */
  const seen = cameraPossible() && cameraAllowed()
  const over = rest && isSolved(cubeAt(run, at))
  const watching = mode === 'kamera' && !rest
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
          <VoiceSwitch mute={mute} onPress={hush} />
          {import.meta.env.DEV && watching && <MirrorSwitch on={mirrored} onPress={() => { asMirror = !mirrored; setMirrored(asMirror) }} />}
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
            <CubeButton dataId="next" label="Næste" icon={<ArrowRight size={24} />} onPress={() => next()} disabled={busy} strong />
            <CubeButton dataId="back" label="Tilbage" icon={<Undo2 size={24} />} onPress={back} disabled={busy || (at === 0 && !detour && !half)} />
            <HearAgain onPress={repeat} disabled={busy} />
            <CubeButton dataId="check" {...(seen ? SHOW_AGAIN : MEND)} onPress={leave(() => onCheck(real()))} disabled={busy} />
          </>
        )
      }
    >
      {watching && <CubeMirror mirrored={mirrored} onLook={onLook} onProblem={() => { setMode('knap'); cubeSession.setMode('knap'); if (!busy) cue(run, at, true, [], 'knap') }} />}
      <Box sx={{ position: 'absolute', inset: 0, containerType: 'size', display: 'grid', placeItems: 'center', pointerEvents: 'none' }}>
        {/* In Kamera nobody sees this one: it keeps the state and the sound of a turn. */}
        <Box sx={{ position: 'relative', width: '100%', height: '100%', ...(watching ? { visibility: 'hidden' } : { pointerEvents: 'auto' }) }}>
          <CubeStage
            ref={stage}
            initial={initial}
            layout={run.layout}
            hold={step.hold}
            view={detour ? viewShowing(step.hold, [turnFace(hint)], step.view) : step.view}
            hint={busy || rest ? null : hint}
            preview={!watching}
            enabled={false}
            onHintTap={() => next()}
            onTouch={audio.updateUserInteraction}
          />
        </Box>
      </Box>
      <CameraConsent open={gate.asking} onYes={gate.yes} onNo={gate.no} />
    </CubeScreen>
  )
}

const VoiceSwitch: React.FC<{ mute: boolean; onPress: () => void }> = ({ mute, onPress }) => (
  <RoundSwitch id="voice" label={mute ? 'Tænd stemmen' : 'Sluk stemmen'} on={mute} Icon={mute ? VolumeX : Volume2} onPress={onPress} />
)
/** DEV only: the owner tries both ways round. */
const MirrorSwitch: React.FC<{ on: boolean; onPress: () => void }> = ({ on, onPress }) => (
  <RoundSwitch id="mirror" label="Spejl" on={on} Icon={FlipHorizontal2} onPress={onPress} />
)
const RoundSwitch: React.FC<{ id: string; label: string; on: boolean; Icon: LucideIcon; onPress: () => void }> = ({ id, label, on, Icon, onPress }) => {
  const theme = getCategoryTheme('math')
  return (
    <ButtonBase
      data-cube-ui={id}
      aria-label={label}
      aria-pressed={on}
      onClick={onPress}
      sx={{ width: 50, height: 50, borderRadius: '50%', color: theme.onTileColor, background: `${theme.tileSurface}, #FFFFFF`, border: `3px solid ${on ? theme.accentColor : 'transparent'}` }}
    >
      <Icon size={22} />
    </ButtonBase>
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
