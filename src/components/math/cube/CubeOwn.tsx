import React, { useEffect, useRef, useState } from 'react'
import { Camera, RotateCw, Settings } from 'lucide-react'
import { Box, Typography } from '@mui/material'
import { useCelebration } from '../../common/CelebrationEffect'
import type { GuideReaction } from '../../common/ThemeMascot'
import { CAMERA_CONSENT } from '../../../config/cube/cameraConsent'
import { getCategoryTheme } from '../../../config/categoryThemes'
import { CUBE_PARTS, NO_CAMERA_LINE, OWN_SOLVED_LINE } from '../../../config/cube/cubePhrases'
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
import CubeStage from './CubeStage'
import { SOLVED, type Hold } from './cubeModel'
import { closeSolver, warmSolver } from './shortSolveClient'
import { useCameraGate } from './useCameraGate'
import { useCubeLines, type CubeAudio } from './useCubeLines'

// Min egen terning: it starts in the camera and helps from there to a whole cube (owner, 2026-12-27). Only two other
// screens: before an adult has said yes to the camera, and when the cube is whole. Nothing is kept: the cube is looked
// at again each time, because it may be another one by then.

/** One solved cube is about as many turns as a round elsewhere. */
const TASKS_IN_ROUND = 1

/** Another child on the same screen starts with their own. */
const CubeOwn: React.FC = () => <OwnCube key={useProfiles().activeProfileId} />

const OwnCube: React.FC = () => {
  const audio = useSimplifiedAudioHook({ componentId: 'CubeOwn', autoInitialize: false })
  const lines = useCubeLines(audio)
  const task = useTaskRun({ tasksInRound: TASKS_IN_ROUND, gameId: 'math.cube' })
  const fx = useCelebration()
  const [reaction, setReaction] = useState<GuideReaction>(null)
  const [at, setAt] = useState<'gate' | 'stopped' | 'live' | 'whole'>(() => (cameraAllowed() ? 'live' : 'gate'))
  const [refused, setRefused] = useState(false)
  const [hold, setHold] = useState<Hold>({ up: 'U', front: 'F' })
  /** The last word is said, and a sticker given. */
  const [rest, setRest] = useState(false)
  useEffect(() => {
    warmSolver()
    return closeSolver
  }, [])

  const home = () => {
    const pays = cubeSession.mixed()
    cubeSession.setMixed(false)
    setRest(false)
    setAt('whole')
    const crossed = pays && task.completeTask(true).crossedLevel
    setReaction('cheer')
    fx.celebrateTier('page')
    mascotBus.emit('round')
    lines.sayAll([cubeSession.quiet() ? null : OWN_SOLVED_LINE], () => {
      // The seam: a sticker is given when the last word is said, before anything new begins.
      if (crossed) fx.stopCelebration()
      task.thenContinue(() => { setReaction(null); setRest(true) })
    })
  }
  const anew = () => {
    audio.updateUserInteraction()
    sfx.play('tap')
    fx.stopCelebration()
    setAt('live')
  }

  if (at === 'live') return <CubeLive audio={audio} onHome={home} onProblem={(no) => { setRefused(no); setAt('stopped') }} />
  if (at !== 'whole') return <NoCamera audio={audio} first={at === 'gate'} refused={refused} onCamera={() => setAt('live')} />
  return (
    <CubeScreen
      title={CUBE_PARTS.egen.title}
      celebration={{ show: fx.showCelebration, intensity: fx.celebrationIntensity, duration: fx.celebrationDuration, onComplete: fx.stopCelebration }}
      guideReaction={reaction}
      controls={rest && <CubeButton dataId="new" label="En til" icon={<RotateCw size={24} />} onPress={anew} strong />}
    >
      <CubeStage initial={SOLVED} hold={hold} freeView onHold={setHold} enabled={false} onTouch={audio.updateUserInteraction} />
    </CubeScreen>
  )
}

/** The camera may not be used yet, or cannot. `first`: the adult is asked straight away. `refused`: the system said no. */
const NoCamera: React.FC<{ audio: CubeAudio; first: boolean; refused: boolean; onCamera: () => void }> = ({ audio, first, refused, onCamera }) => {
  const { say, later } = useCubeLines(audio)
  const theme = getCategoryTheme('math')
  const [hold, setHold] = useState<Hold>({ up: 'U', front: 'F' })
  const gate = useCameraGate(), ask = useRef(gate.withCamera)
  ask.current = gate.withCamera
  const go = useRef(onCamera)
  go.current = onCamera
  useEffect(() => {
    const t = later(() => { say(NO_CAMERA_LINE); if (first) void ask.current(() => go.current()) }, 200)
    return () => clearTimeout(t)
  }, [say, later, first])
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
  return (
    <CubeScreen
      title={CUBE_PARTS.egen.title}
      above={
        <Box data-cube-words sx={{ px: 2.5, py: 1, maxWidth: 640, borderRadius: '18px', background: `${theme.tileSurface}, #FFFFFF`, color: theme.onTileColor, textAlign: 'center', textWrap: 'balance' }}>
          <Typography sx={{ fontWeight: 700, fontSize: 'clamp(0.95rem, 2.1vmin, 1.25rem)', lineHeight: 1.3 }}>{NO_CAMERA_LINE}</Typography>
          {!first && <Typography data-cube-failed sx={{ mt: 0.5, fontSize: 'clamp(0.85rem, 1.8vmin, 1rem)', lineHeight: 1.35 }}>{shut ? CAMERA_CONSENT.refusedInApp : refused ? CAMERA_CONSENT.refused : CAMERA_CONSENT.failed}</Typography>}
        </Box>
      }
      // Refused once, iOS never asks again: then only the way to its settings is shown, not a button that does nothing.
      controls={shut
        ? <CubeButton dataId="settings" label={CAMERA_CONSENT.settings} icon={<Settings size={24} />} onPress={() => { audio.updateUserInteraction(); sfx.play('tap'); void gate.toSettings() }} strong />
        : <CubeButton dataId="camera" label="Brug kameraet" icon={<Camera size={24} />} onPress={() => { audio.updateUserInteraction(); sfx.play('tap'); void gate.withCamera(onCamera) }} strong />}
    >
      <CubeStage initial={UNSEEN} hold={hold} freeView onHold={setHold} enabled={false} onTouch={audio.updateUserInteraction} />
      <CameraConsent open={gate.asking} onYes={gate.yes} onNo={gate.no} />
    </CubeScreen>
  )
}
/** Not a colour anywhere: nobody has seen this cube yet. */
const UNSEEN = '?'.repeat(54)

export default CubeOwn
