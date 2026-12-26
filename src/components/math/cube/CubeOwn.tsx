import React, { useEffect, useRef, useState } from 'react'
import { GraduationCap, Pencil, Sparkles } from 'lucide-react'
import { CHECK_LINE, CUBE_PARTS, FOUND_LINE, OWN_WELCOME, RESUME_LINE } from '../../../config/cube/cubePhrases'
import { useSimplifiedAudioHook } from '../../../hooks/useSimplifiedAudio'
import { cubeSession } from '../../../services/cubeSession'
import { sfx } from '../../../services/sfxClient'
import CubeFill from './CubeFill'
import CubeOwnRun from './CubeOwnRun'
import { CubeButton, CubeScreen } from './CubeScreen'
import CubeStage from './CubeStage'
import type { CubeState, Hold } from './cubeModel'
import { BLANK, MIN_PAID_TURNS, inColors, learnRun, resumeRun, solveRun, type OwnRun, type Painted } from './ownCube'
import { STANDARD, isStandard, type Layout } from './scan/assemble'
import type { ShortRoute } from './shortSolve'
import { closeSolver, solveShort, warmSolver } from './shortSolveClient'
import { useCubeLines, type CubeAudio } from './useCubeLines'

// Min egen terning: show the real cube, choose the short way or the method, and take it home (cube PRD D7).
// What is under way is kept on the device per child, so a cube can wait half solved until tomorrow.

/** `pays`: already earned its place as a mixed cube, however near the end it is now. */
interface Known { cube: CubeState; layout: Layout; pays?: boolean }
type Screen =
  | { at: 'fill'; start: Painted; intro?: string; pays?: boolean }
  | { at: 'found'; known: Known }
  | { at: 'run'; run: OwnRun; from: number; intro?: string }

const CubeOwn: React.FC = () => {
  const audio = useSimplifiedAudioHook({ componentId: 'CubeOwn', autoInitialize: false })
  const [screen, setScreen] = useState<Screen>(() => {
    const kept = resumeRun(cubeSession.own())
    return kept ? { at: 'run', run: kept.run, from: kept.at, intro: RESUME_LINE } : { at: 'fill', start: BLANK, intro: OWN_WELCOME }
  })
  /** Each screen begins afresh, also when the same kind follows itself. */
  const [turn, setTurn] = useState(0)
  const go = (s: Screen) => { setScreen(s); setTurn((n) => n + 1) }
  useEffect(() => {
    warmSolver()
    return closeSolver
  }, [])

  const blank = () => go({ at: 'fill', start: BLANK })
  const found = (known: Known) => go({ at: 'found', known })

  if (screen.at === 'fill') return <CubeFill key={turn} audio={audio} start={screen.start} intro={screen.intro} onRead={({ cube, layout }) => found({ cube, layout, pays: screen.pays })} />
  if (screen.at === 'found') {
    return (
      <FoundScreen
        key={turn}
        audio={audio}
        known={screen.known}
        onFix={() => go({ at: 'fill', start: inColors(screen.known.cube, screen.known.layout), pays: screen.known.pays })}
        onRun={(run) => go({ at: 'run', run, from: 0 })}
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
      audio={audio}
      onBack={(cube) => found({ cube, layout, pays })}
      onCheck={(cube) => go({ at: 'fill', start: inColors(cube, layout), intro: CHECK_LINE, pays })}
      onNew={blank}
      onSolve={(cube) => found({ cube, layout, pays })}
    />
  )
}

const FoundScreen: React.FC<{ audio: CubeAudio; known: Known; onFix: () => void; onRun: (run: OwnRun) => void }> = ({ audio, known, onFix, onRun }) => {
  const { say, later } = useCubeLines(audio)
  const [route, setRoute] = useState<ShortRoute | null>(null)
  const [hold, setHold] = useState<Hold>({ up: 'U', front: 'F' })
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    void solveShort(known.cube).then((r) => { if (alive.current) setRoute(r) }, (err) => console.warn('[Professorterning] no short route', err))
    const t = later(() => say(FOUND_LINE), 150)
    return () => { alive.current = false; clearTimeout(t) }
  }, [known, say, later])

  const press = (fn: () => void) => () => { audio.updateUserInteraction(); sfx.play('tap'); fn() }
  const pays = known.pays || !!route && route.turns.length >= MIN_PAID_TURNS
  // The method speaks of a white and a yellow side: it needs the usual colours.
  const learn = isStandard(known.layout) ? learnRun(known.cube, pays) : null
  return (
    <CubeScreen
      title={CUBE_PARTS.egen.title}
      controls={
        <>
          <CubeButton dataId="solve" label="Løs den" icon={<Sparkles size={24} />} onPress={press(() => { if (route) onRun(solveRun(known.cube, route, known.layout, pays)) })} disabled={!route} strong />
          <CubeButton dataId="learn" label="Lær den" icon={<GraduationCap size={24} />} onPress={press(() => { if (learn) onRun(learn) })} disabled={!route || !learn} strong />
          <CubeButton dataId="fix" label="Ret den" icon={<Pencil size={24} />} onPress={press(onFix)} />
        </>
      }
    >
      <CubeStage initial={known.cube} layout={known.layout ?? STANDARD} hold={hold} freeView onHold={setHold} enabled={false} onTouch={audio.updateUserInteraction} />
    </CubeScreen>
  )
}

export default CubeOwn
