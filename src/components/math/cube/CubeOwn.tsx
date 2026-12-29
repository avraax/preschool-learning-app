import React, { useEffect, useRef, useState } from 'react'
import { Camera, RotateCw, Settings } from 'lucide-react'
import { Typography } from '@mui/material'
import { CUBE_MISSING, CUBE_SOLVED } from '../../../assets/games/cube'
import { useCelebration } from '../../common/CelebrationEffect'
import type { GuideReaction } from '../../common/ThemeMascot'
import { CAMERA_CONSENT } from '../../../config/cube/cameraConsent'
import { ALONE_LINE, LEARNT_LINE, NO_CAMERA_LINE, OWN_SOLVED_LINE } from '../../../config/cube/cubePhrases'
import { CUBE_TASKS } from '../../../config/cube/cubeXp'
import { isNativeShell } from '../../../config/runtimeTarget'
import { useProfiles } from '../../../hooks/useProfiles'
import { useSimplifiedAudioHook } from '../../../hooks/useSimplifiedAudio'
import { useTaskRun } from '../../../hooks/useTaskRun'
import { cameraAllowed, cubeSession } from '../../../services/cubeSession'
import { mascotBus } from '../../../services/mascotBus'
import { sfx } from '../../../services/sfxClient'
import CameraConsent from './CameraConsent'
import CubeLive from './CubeLive'
import { CubeButton, CubeScreen } from './CubeScreen'
import type { CubeMode } from './ModeSwitch'
import StepCard from './StepCard'
import { closeSolver, warmSolver } from './shortSolveClient'
import { useCameraGate } from './useCameraGate'
import { useCubeLines, type CubeAudio } from './useCubeLines'

// Professorterning: the child's own cube before the camera, from the first look to a whole cube. The tile leads straight
// here (PRD 02 D1, owner 2026-12-29: this REVERSES the menu, "Lær terningen" and "Fri terning" of PRD 01 D1, D4, D5).
// Only two other screens: what is needed, when the camera may not or cannot be used, and the whole cube. The cube is
// looked at again each time, because it may be another one by then.

/** One solved cube is about as many turns as a round elsewhere. */
const TASKS_IN_ROUND = 1
/** Lær is not whole yet (PRD 02 W3): only seen while it is made. */
const LEARN = import.meta.env.DEV

/** Another child on the same screen starts with their own. */
const CubeOwn: React.FC = () => <OwnCube key={useProfiles().activeProfileId} />

const OwnCube: React.FC = () => {
  const audio = useSimplifiedAudioHook({ componentId: 'CubeOwn', autoInitialize: false })
  const lines = useCubeLines(audio)
  const task = useTaskRun({ tasksInRound: TASKS_IN_ROUND, gameId: 'math.cube' })
  /** In Lær each piece that comes into place is one task (PRD 02 D16). */
  const pieces = useTaskRun({ tasksInRound: CUBE_TASKS, gameId: 'math.cube' })
  /** Lær every time it is begun (PRD 02 D2); what was chosen stays for the next cube. */
  const [mode, setMode] = useState<CubeMode>(LEARN ? 'learn' : 'solve')
  const [words, setWords] = useState<string>(OWN_SOLVED_LINE)
  const fx = useCelebration()
  const [reaction, setReaction] = useState<GuideReaction>(null)
  const [at, setAt] = useState<'gate' | 'stopped' | 'live' | 'whole'>(() => (cameraAllowed() ? 'live' : 'gate'))
  const [refused, setRefused] = useState(false)
  /** The last word is said, and a sticker given. */
  const [rest, setRest] = useState(false)
  useEffect(() => {
    warmSolver()
    return closeSolver
  }, [])

  const home = ({ learnt, alone }: { learnt: boolean; alone: boolean }) => {
    // In Lær every piece is paid already.
    const pays = cubeSession.mixed() && !learnt, said = learnt ? [LEARNT_LINE, ...(alone ? [ALONE_LINE] : [])] : [OWN_SOLVED_LINE], run = learnt ? pieces : task
    cubeSession.setMixed(false)
    setRest(false)
    setAt('whole')
    setWords(said.join(' '))
    const crossed = learnt || pays && task.completeTask(true).crossedLevel
    setReaction('cheer')
    fx.celebrateTier(learnt ? 'levelup' : 'page')
    mascotBus.emit('round')
    lines.sayAll(cubeSession.quiet() ? [] : said, () => {
      // The seam: a sticker is given when the last word is said, before anything new begins.
      if (crossed) fx.stopCelebration()
      run.thenContinue(() => { setReaction(null); setRest(true) })
    })
  }
  /** A step is done: a small celebration, its line, and a sticker if one is due. */
  const cheer = () => { mascotBus.emit('round'); fx.celebrateTier('streak') }
  const step = (then: () => void) => { fx.stopCelebration(); pieces.thenContinue(then) }
  const placed = (n: number) => { for (let i = 0; i < n; i++) pieces.completeTask(true) }
  const celebration = { show: fx.showCelebration, intensity: fx.celebrationIntensity, duration: fx.celebrationDuration, onComplete: fx.stopCelebration }
  const anew = () => {
    audio.updateUserInteraction()
    sfx.play('tap')
    fx.stopCelebration()
    setAt('live')
  }

  if (at === 'live') return <CubeLive audio={audio} mode={mode} onMode={LEARN ? setMode : undefined} celebration={celebration} onHome={home} onPieces={placed} onCheer={cheer} onStep={step} onProblem={(no) => { setRefused(no); setAt('stopped') }} />
  if (at !== 'whole') return <NoCamera audio={audio} first={at === 'gate'} refused={refused} onCamera={() => setAt('live')} />
  return (
    <CubeScreen
      celebration={celebration}
      guideReaction={reaction}
    >
      <StepCard dataId="whole" art={CUBE_SOLVED} words={words} buttons={1}>
        {rest && <CubeButton dataId="new" label="En til" icon={<RotateCw size={24} />} onPress={anew} strong />}
      </StepCard>
    </CubeScreen>
  )
}

/**
 * What is needed: a cube, and an adult's yes to the camera (PRD 02 D5). `first`: nobody has been asked yet. The adult gate
 * comes with the button, not by itself: the tile leads here now, and a child who is only curious met a code. `refused`:
 * the system said no.
 */
const NoCamera: React.FC<{ audio: CubeAudio; first: boolean; refused: boolean; onCamera: () => void }> = ({ audio, first, refused, onCamera }) => {
  const { say, later } = useCubeLines(audio)
  const gate = useCameraGate(), ask = useRef(gate.withCamera)
  ask.current = gate.withCamera
  const go = useRef(onCamera)
  go.current = onCamera
  useEffect(() => {
    const t = later(() => say(NO_CAMERA_LINE), 200)
    return () => clearTimeout(t)
  }, [say, later])
  // Back from the settings, or allowed in the browser: it starts by itself, nobody has to find a button again.
  useEffect(() => {
    if (first) return
    let gone = false, asked: PermissionStatus | null = null
    const again = () => { if (!gone) void ask.current(() => go.current()) }
    const onVisible = () => { if (!document.hidden) again() }
    const onChange = () => { if (asked?.state === 'granted') again() }
    document.addEventListener('visibilitychange', onVisible)
    navigator.permissions?.query({ name: 'camera' as PermissionName }).then((p) => {
      if (gone) return
      asked = p
      p.addEventListener('change', onChange)
    }, () => { /* A browser that cannot tell: coming back to the page is enough. */ })
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', onVisible)
      asked?.removeEventListener('change', onChange)
    }
  }, [first])
  const shut = refused && isNativeShell()
  const press = (then: () => Promise<void>) => () => { audio.updateUserInteraction(); sfx.play('tap'); void then() }
  return (
    <CubeScreen>
      <StepCard
        dataId="needs"
        art={CUBE_MISSING}
        words={NO_CAMERA_LINE}
        note={!first && <Typography data-cube-failed sx={{ fontSize: 'clamp(0.85rem, 2.6cqmin, 1rem)', lineHeight: 1.35, textAlign: 'center' }}>{shut ? CAMERA_CONSENT.refusedInApp : refused ? CAMERA_CONSENT.refused : CAMERA_CONSENT.failed}</Typography>}
      >
        {/* Refused once, iOS never asks again: then only the way to its settings is shown, not a button that does nothing. */}
        {shut
          ? <CubeButton dataId="settings" label={CAMERA_CONSENT.settings} icon={<Settings size={24} />} onPress={press(gate.toSettings)} strong />
          : <CubeButton dataId="camera" label="Brug kameraet" icon={<Camera size={24} />} onPress={press(() => gate.withCamera(onCamera))} strong />}
      </StepCard>
      <CameraConsent open={gate.asking} onYes={gate.yes} onNo={gate.no} />
    </CubeScreen>
  )
}

export default CubeOwn
