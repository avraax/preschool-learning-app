import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, GraduationCap, Hand, Pencil, Sparkles } from 'lucide-react'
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
import { BLANK, inColors, isMixed, learnRun, paintSticker, resumeRun, solveRun, type OwnRun, type Painted } from './ownCube'
import { STANDARD, isStandard, type Layout } from './scan/assemble'
import { cameraPossible } from './scan/cubeCamera'
import { UNSURE, type Light, type SideSample } from './scan/facelets'
import { judgeSides, paletteOf, readSideAgain } from './scan/scanSession'
import type { ShortRoute } from './shortSolve'
import { closeSolver, solveShort, warmSolver } from './shortSolveClient'
import { useCameraGate } from './useCameraGate'
import { useCubeLines, type CubeAudio } from './useCubeLines'

// Min egen terning: show the real cube, choose the short way or the method, and take it home (cube PRD D7).
// What is under way is kept on the device per child, so a cube can wait half solved until tomorrow.

/** `pays`: already earned its place as a mixed cube, however near the end it is now. */
interface Known { cube: CubeState; layout: Layout; pays?: boolean; palette?: Palette }
type Palette = Readonly<Record<Face, Light>>
type Screen =
  /** Show it, or tap it in. */
  | { at: 'start' }
  /** `expected`: how the cube ought to look, for the child who would rather tap. */
  | { at: 'scan'; intro?: string; expected?: Painted; pays?: boolean }
  | { at: 'side'; side: Face; painted: Painted; sides: readonly SideSample[]; pays?: boolean }
  | { at: 'fill'; start: Painted; unsure?: ReadonlySet<number>; from?: Face; sides?: readonly SideSample[]; intro?: string; pays?: boolean }
  | { at: 'found'; known: Known }
  | { at: 'run'; run: OwnRun; from: number; intro?: string; palette?: Palette }

/** A cube belongs to one child: another child on the same screen starts with their own. */
const CubeOwn: React.FC = () => <OwnCube key={useProfiles().activeProfileId} />

const OwnCube: React.FC = () => {
  const audio = useSimplifiedAudioHook({ componentId: 'CubeOwn', autoInitialize: false })
  const [screen, setScreen] = useState<Screen>(() => {
    const kept = resumeRun(cubeSession.own())
    return kept ? { at: 'run', run: kept.run, from: kept.at, intro: RESUME_LINE } : cameraPossible() ? { at: 'start' } : { at: 'fill', start: BLANK, intro: OWN_WELCOME }
  })
  /** Each screen begins afresh, also when the same kind follows itself. */
  const [turn, setTurn] = useState(0)
  const go = (s: Screen) => { setScreen(s); setTurn((n) => n + 1) }
  useEffect(() => {
    warmSolver()
    return closeSolver
  }, [])

  const blank = () => go(cameraPossible() ? { at: 'start' } : { at: 'fill', start: BLANK })
  const found = (known: Known) => go({ at: 'found', known })

  if (screen.at === 'start') return <StartScreen key={turn} audio={audio} onShow={() => go({ at: 'scan' })} onTap={() => go({ at: 'fill', start: BLANK })} />
  if (screen.at === 'scan') {
    const { expected, pays, intro } = screen
    return (
      <CubeScan
        key={turn}
        audio={audio}
        intro={intro}
        onKnown={(cube, layout, palette) => {
          if (isSolved(cube)) go({ at: 'scan', intro: ALREADY_LINE })
          else found({ cube, layout, palette, pays })
        }}
        onTap={(guess, line) => go({ at: 'fill', start: guess?.painted ?? expected ?? BLANK, unsure: guess?.unsure, sides: guess?.sides, intro: line, pays })}
      />
    )
  }
  if (screen.at === 'side') {
    const { side, painted, sides, pays } = screen
    const back = (over: Partial<Extract<Screen, { at: 'fill' }>>) => go({ at: 'fill', start: painted, sides, from: side, pays, ...over })
    return (
      <CubeScan
        key={turn}
        audio={audio}
        onKnown={() => {}}
        onTap={(_, line) => back({ intro: line })}
        only={{
          side,
          onSide: (sample) => {
            const read = readSideAgain(sides, side, sample)
            if (!read) return false
            // The new look may be all that was missing.
            const { cubes, layout } = judgeSides(read.sides)
            if (cubes.length === 1 && !isSolved(cubes[0])) { found({ cube: cubes[0], layout, pays, palette: paletteOf(read.sides) }); return true }
            const start = read.places.reduce((p, place, i) => paintSticker(p, place, read.colors[i]), painted)
            back({ start, sides: read.sides, unsure: new Set(read.places.filter((_, i) => read.doubt[i] > UNSURE)) })
            return true
          },
        }}
      />
    )
  }
  if (screen.at === 'fill') {
    const { sides, pays } = screen
    return (
      <CubeFill
        key={turn}
        audio={audio}
        start={screen.start}
        unsure={screen.unsure}
        from={screen.from}
        intro={screen.intro}
        onShowSide={sides ? (side, painted) => go({ at: 'side', side, painted, sides, pays }) : undefined}
        onRead={({ cube, layout }) => found({ cube, layout, pays })}
      />
    )
  }
  if (screen.at === 'found') {
    return (
      <FoundScreen
        key={turn}
        audio={audio}
        known={screen.known}
        onFix={() => go({ at: 'fill', start: inColors(screen.known.cube, screen.known.layout), pays: screen.known.pays })}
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
        const expected = inColors(cube, layout)
        go(cameraPossible() && cameraAllowed() ? { at: 'scan', expected, intro: CHECK_LINE, pays } : { at: 'fill', start: expected, intro: CHECK_LINE, pays })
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

const FoundScreen: React.FC<{ audio: CubeAudio; known: Known; onFix: () => void; onRun: (run: OwnRun) => void }> = ({ audio, known, onFix, onRun }) => {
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
      controls={
        <>
          <CubeButton dataId="solve" label="Løs den" icon={<Sparkles size={24} />} onPress={press(() => { if (route) onRun(solveRun(known.cube, route, known.layout, pays)) })} disabled={!route} strong />
          <CubeButton dataId="learn" label="Lær den" icon={<GraduationCap size={24} />} onPress={press(() => { if (learn) onRun(learn) })} disabled={!learn} strong />
          <CubeButton dataId="fix" label="Ret den" icon={<Pencil size={24} />} onPress={press(onFix)} />
        </>
      }
    >
      <CubeStage initial={known.cube} layout={known.layout ?? STANDARD} hold={hold} freeView onHold={setHold} enabled={false} onTouch={audio.updateUserInteraction} />
    </CubeScreen>
  )
}

export default CubeOwn
