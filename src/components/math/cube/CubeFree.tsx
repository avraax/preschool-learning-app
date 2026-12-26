import React, { useEffect, useRef, useState } from 'react'
import { Shuffle, Sparkles, Undo2 } from 'lucide-react'
import { CUBE_PARTS, FREE_MIX_LINE, FREE_SOLVE_LINE } from '../../../config/cube/cubePhrases'
import { useSimplifiedAudioHook } from '../../../hooks/useSimplifiedAudio'
import CubeStage, { type CubeStageHandle } from './CubeStage'
import { CubeButton, CubeScreen } from './CubeScreen'
import { isSolved, invertTurn, scrambleTurns, simplifyTurns, undoPath, type Hold, type Turn } from './cubeModel'
import { useCubePlayer } from './useCubePlayer'

// Fri terning: turn it, mix it, watch it solve itself. Like Fri tegning it EARNS NOTHING and has no
// finish — an expected reward makes free play smaller (`games-krea.md`).

/** Enough to look thoroughly mixed, few enough to watch. */
const MIX_TURNS = 12
const MIX = { ms: 170, gap: 25 }
const SOLVE = { ms: 420, gap: 130 }

const CubeFree: React.FC = () => {
  const audio = useSimplifiedAudioHook({ componentId: 'CubeFree', autoInitialize: false })
  const stage = useRef<CubeStageHandle>(null)
  const player = useCubePlayer(stage)
  const [hold, setHold] = useState<Hold>({ up: 'U', front: 'F' })
  /** Every turn since the cube was whole: the way back is this, undone. */
  const [history, setHistory] = useState<Turn[]>([])
  const undoing = useRef(false)
  const welcomed = useRef(false)

  useEffect(() => {
    if (!audio.isAudioReady || welcomed.current) return
    welcomed.current = true
    void audio.playGameWelcome('cubefree').catch(() => {})
  }, [audio, audio.isAudioReady])

  const say = (text: string) => {
    welcomed.current = true
    audio.updateUserInteraction()
    void audio.speak(text).catch(() => {})
  }

  const onTurn = (turn: Turn, after: string) => {
    setHistory((h) => (isSolved(after) ? [] : simplifyTurns([...h, turn])))
  }

  const mix = () => {
    say(FREE_MIX_LINE)
    player.play(scrambleTurns(MIX_TURNS), MIX)
  }
  const solve = () => {
    say(FREE_SOLVE_LINE)
    player.play(undoPath(history), { ...SOLVE, lead: 500 })
  }
  const undo = () => {
    const last = history[history.length - 1]
    if (!last || undoing.current) return
    undoing.current = true
    stage.current?.play(invertTurn(last), 240, () => { undoing.current = false })
  }

  const mixed = history.length > 0
  return (
    <CubeScreen
      title={CUBE_PARTS.fri.title}
      controls={
        <>
          <CubeButton dataId="mix" label="Bland" icon={<Shuffle size={24} />} onPress={mix} disabled={player.playing} strong={!mixed} />
          <CubeButton dataId="undo" label="Fortryd" icon={<Undo2 size={24} />} onPress={undo} disabled={player.playing || !mixed} />
          <CubeButton dataId="solve" label="Løs den" icon={<Sparkles size={24} />} onPress={solve} disabled={player.playing || !mixed} strong={mixed} />
        </>
      }
    >
      <CubeStage ref={stage} hold={hold} freeView onHold={setHold} enabled={!player.playing} onTurn={onTurn} onTouch={() => { welcomed.current = true }} />
    </CubeScreen>
  )
}

export default CubeFree
