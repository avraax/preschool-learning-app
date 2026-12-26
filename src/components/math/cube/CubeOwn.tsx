import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { Camera, GraduationCap, Hand, Sparkles } from 'lucide-react'
import type { Face } from '../../../config/cube/cubeColors'
import { ALREADY_LINE, CHECK_LINE, CUBE_PARTS, FOUND_LINE, OWN_WELCOME, RESUME_LINE } from '../../../config/cube/cubePhrases'
import { useProfiles } from '../../../hooks/useProfiles'
import { useSimplifiedAudioHook } from '../../../hooks/useSimplifiedAudio'
import { cameraAllowed, cubeSession } from '../../../services/cubeSession'
import { sfx } from '../../../services/sfxClient'
import CameraConsent from './CameraConsent'
import CubeFill from './CubeFill'
import CubeOwnRun from './CubeOwnRun'
import CubeScan from './CubeScan'
import { CubeButton, CubeScreen } from './CubeScreen'
import CubeStage from './CubeStage'
import { isSolved, type CubeState, type Hold } from './cubeModel'
import { BLANK, inColors, isMixed, learnRun, resumeRun, solveRun, type OwnRun, type Painted } from './ownCube'
import { STANDARD, isStandard, type Layout } from './scan/assemble'
import { cameraPossible } from './scan/cubeCamera'
import type { Light } from './scan/facelets'
import type { ShortRoute } from './shortSolve'
import { closeSolver, solveShort, warmSolver } from './shortSolveClient'
import { MEND, SHOW_AGAIN } from './putRight'
import { useCameraGate } from './useCameraGate'
import { useCubeLines, type CubeAudio } from './useCubeLines'

// Min egen terning: show the real cube, choose the short way or the method, and take it home (cube PRD D7).
// What is under way is kept on the device per child, so a cube can wait half solved until tomorrow.

/** `pays`: already earned its place as a mixed cube, however near the end it is now. */
interface Known { cube: CubeState; layout: Layout; pays?: boolean; palette?: Palette }
type Palette = Readonly<Record<Face, Light>>
/** `back`: where the back arrow goes; without it, to the screen with "Vis den". */
type Screen = { back?: Screen } & (
  /** Show it, or tap it in. */
  | { at: 'start' }
  /** `expected`: how the cube ought to look, for the child who would rather tap. */
  | { at: 'scan'; intro?: string; expected?: Painted; pays?: boolean }
  | { at: 'fill'; start: Painted; intro?: string; pays?: boolean }
  | { at: 'found'; known: Known }
  | { at: 'run'; run: OwnRun; from: number; intro?: string; palette?: Palette })

/** DEV: `?sporing=1` tries the tracker on the cube that was just scanned. The scan is kept for the next reload. */
const TRACK_TEST = import.meta.env.DEV && new URLSearchParams(window.location.search).has('sporing')
const CubeTrackTest = import.meta.env.DEV ? lazy(() => import('./CubeTrackTest')) : null
const TRY_KEY = 'cube-track-test'
const keptTry = (): Known | null => { try { return TRACK_TEST ? JSON.parse(sessionStorage.getItem(TRY_KEY) ?? 'null') : null } catch { return null } }

/** A cube belongs to one child: another child on the same screen starts with their own. */
const CubeOwn: React.FC = () => <OwnCube key={useProfiles().activeProfileId} />

const OwnCube: React.FC = () => {
  const audio = useSimplifiedAudioHook({ componentId: 'CubeOwn', autoInitialize: false })
  const [screen, setScreen] = useState<Screen>(() => {
    const kept = resumeRun(cubeSession.own())
    return kept ? { at: 'run', run: kept.run, from: kept.at, intro: RESUME_LINE } : cameraPossible() ? { at: 'start' } : { at: 'fill', start: BLANK, intro: OWN_WELCOME }
  })
  const [tried, setTried] = useState(keptTry)
  /** Each screen begins afresh, also when the same kind follows itself. */
  const [turn, setTurn] = useState(0)
  const go = (s: Screen) => { setScreen(s); setTurn((n) => n + 1) }
  useEffect(() => {
    warmSolver()
    return closeSolver
  }, [])

  const blank = () => go(cameraPossible() ? { at: 'start' } : { at: 'fill', start: BLANK })
  const found = (known: Known) => {
    if (TRACK_TEST) { sessionStorage.setItem(TRY_KEY, JSON.stringify(known)); setTried(known) }
    go({ at: 'found', known })
  }
  // No camera, no such screen: then the arrow leaves the part.
  const before: Screen | undefined = screen.back ?? (cameraPossible() ? { at: 'start' } : undefined)
  const back = before && (() => { audio.cancelCurrentAudio(); go(before) })
  /** The run as it was saved at its last step. */
  const running = (palette?: Palette): Screen | undefined => {
    const kept = resumeRun(cubeSession.own())
    return kept ? { at: 'run', run: kept.run, from: kept.at, palette } : undefined
  }

  if (TRACK_TEST && CubeTrackTest && tried && cameraAllowed()) {
    return <Suspense fallback={null}><CubeTrackTest cube={inColors(tried.cube, tried.layout)} palette={tried.palette} onBack={() => { sessionStorage.removeItem(TRY_KEY); setTried(null); go({ at: 'start' }) }} /></Suspense>
  }
  if (screen.at === 'start') return <StartScreen key={turn} audio={audio} onShow={() => go({ at: 'scan' })} onTap={() => go({ at: 'fill', start: BLANK })} />
  if (screen.at === 'scan') {
    const { expected, pays, intro } = screen
    return (
      <CubeScan
        key={turn}
        audio={audio}
        intro={intro}
        onKnown={(cube, layout, palette) => {
          if (isSolved(cube)) go({ at: 'scan', intro: ALREADY_LINE, back: screen.back })
          else found({ cube, layout, palette, pays })
        }}
        onTap={(line) => go({ at: 'fill', start: expected ?? BLANK, intro: line, pays, back: screen.back })}
        onBack={back ?? blank}
      />
    )
  }
  if (screen.at === 'fill') {
    const { pays } = screen
    return (
      <CubeFill
        key={turn}
        audio={audio}
        start={screen.start}
        intro={screen.intro}
        onRead={({ cube, layout }) => found({ cube, layout, pays })}
        onBack={back}
      />
    )
  }
  if (screen.at === 'found') {
    return (
      <FoundScreen
        key={turn}
        audio={audio}
        known={screen.known}
        // Shown to the camera: show it again. Tapped in: tap the one that is wrong.
        onAgain={() => go(screen.known.palette ? { at: 'scan', pays: screen.known.pays, back: screen } : { at: 'fill', start: inColors(screen.known.cube, screen.known.layout), pays: screen.known.pays, back: screen })}
        onBack={back}
        onRun={(run) => go({ at: 'run', run, from: 0, palette: screen.known.palette })}
      />
    )
  }
  const { layout, pays } = screen.run
  return (
    <CubeOwnRun
      key={turn}
      run={screen.run}
      at={screen.from}
      intro={screen.intro}
      palette={screen.palette}
      audio={audio}
      onBack={(cube) => found({ cube, layout, pays, palette: screen.palette })}
      onCheck={(cube) => {
        const expected = inColors(cube, layout), way = running(screen.palette)
        go(cameraPossible() && cameraAllowed() ? { at: 'scan', expected, intro: CHECK_LINE, pays, back: way } : { at: 'fill', start: expected, intro: CHECK_LINE, pays, back: way })
      }}
      onNew={blank}
      onSolve={(cube) => found({ cube, layout, pays, palette: screen.palette })}
    />
  )
}

const StartScreen: React.FC<{ audio: CubeAudio; onShow: () => void; onTap: () => void }> = ({ audio, onShow, onTap }) => {
  const { say, later } = useCubeLines(audio)
  const [hold, setHold] = useState<Hold>({ up: 'U', front: 'F' })
  const gate = useCameraGate()
  useEffect(() => {
    const t = later(() => say(OWN_WELCOME), 200)
    return () => clearTimeout(t)
  }, [say, later])
  const press = (fn: () => void) => () => { audio.updateUserInteraction(); sfx.play('tap'); fn() }
  return (
    <CubeScreen
      title={CUBE_PARTS.egen.title}
      controls={
        <>
          <CubeButton dataId="show" label="Vis den" icon={<Camera size={24} />} onPress={press(() => { void gate.withCamera(onShow) })} strong />
          <CubeButton dataId="tap" label="Tryk selv" icon={<Hand size={24} />} onPress={press(onTap)} />
        </>
      }
    >
      <CubeStage initial={EMPTY} hold={hold} freeView onHold={setHold} enabled={false} onTouch={audio.updateUserInteraction} />
      <CameraConsent open={gate.asking} onYes={gate.yes} onNo={gate.no} />
    </CubeScreen>
  )
}
/** Not a colour anywhere: nobody has seen this cube yet. */
const EMPTY = '?'.repeat(54)

const FoundScreen: React.FC<{ audio: CubeAudio; known: Known; onAgain: () => void; onRun: (run: OwnRun) => void; onBack?: () => void }> = ({ audio, known, onAgain, onRun, onBack }) => {
  const { say, later } = useCubeLines(audio)
  const [route, setRoute] = useState<ShortRoute | null>(null)
  const [hold, setHold] = useState<Hold>({ up: 'U', front: 'F' })
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    const ask = (again: boolean): void => {
      solveShort(known.cube).then((r) => { if (alive.current) setRoute(r) }, (err) => {
        console.warn('[Professorterning] no short route', err)
        if (again && alive.current) ask(false)
      })
    }
    ask(true)
    const t = later(() => say(FOUND_LINE), 150)
    return () => { alive.current = false; clearTimeout(t) }
  }, [known, say, later])

  const press = (fn: () => void) => () => { audio.updateUserInteraction(); sfx.play('tap'); fn() }
  const pays = useMemo(() => known.pays || isMixed(known.cube), [known])
  // The method speaks of a white and a yellow side: it needs the usual colours.
  const learn = isStandard(known.layout) ? learnRun(known.cube, pays) : null
  return (
    <CubeScreen
      title={CUBE_PARTS.egen.title}
      onBack={onBack}
      controls={
        <>
          <CubeButton dataId="solve" label="Løs den" icon={<Sparkles size={24} />} onPress={press(() => { if (route) onRun(solveRun(known.cube, route, known.layout, pays)) })} disabled={!route} strong />
          <CubeButton dataId="learn" label="Lær den" icon={<GraduationCap size={24} />} onPress={press(() => { if (learn) onRun(learn) })} disabled={!learn} strong />
          <CubeButton dataId="again" {...(known.palette ? SHOW_AGAIN : MEND)} onPress={press(onAgain)} />
        </>
      }
    >
      <CubeStage initial={known.cube} layout={known.layout ?? STANDARD} hold={hold} freeView onHold={setHold} enabled={false} onTouch={audio.updateUserInteraction} />
    </CubeScreen>
  )
}

export default CubeOwn
