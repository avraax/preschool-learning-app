import React from 'react'
import { ArrowRight, Puzzle } from 'lucide-react'
import { CUBE_STEP_ART } from '../../../assets/games/cube'
import { CubeButton } from './CubeScreen'
import { stepOf, wordsOf } from './learnWords'
import type { Stage } from './methodSolver'
import StepCard from './StepCard'

export interface Card {
  stage: Stage
  /** It is done; otherwise it begins, and the card goes by itself. */
  done: boolean
  /** Everything about it is said, and a sticker given: now it can go on. */
  rest?: boolean
}

/** One of the eight steps over the camera's picture: what we are about to do, or what was done and the two ways on (PRD 02 D14). */
const LessonCard: React.FC<Card & { onGo: () => void; onSolve: () => void }> = ({ stage, done, rest, onGo, onSolve }) => {
  const { goal, done: is } = wordsOf(stage)
  return (
    <StepCard dataId={`${done ? 'done' : 'begin'}-${stepOf(stage)}`} art={CUBE_STEP_ART[stepOf(stage)]} words={done ? is : goal} buttons={done ? 2 : 0}>
      {done && rest && <>
        <CubeButton dataId="go" label="Videre" icon={<ArrowRight size={24} />} onPress={onGo} strong />
        <CubeButton dataId="solve" label="Løs den" icon={<Puzzle size={24} />} onPress={onSolve} />
      </>}
    </StepCard>
  )
}

export default LessonCard
