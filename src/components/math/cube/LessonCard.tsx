import React from 'react'
import { ArrowRight } from 'lucide-react'
import { CUBE_LAYER_ART, CUBE_STEP_ART } from '../../../assets/games/cube'
import { CubeButton } from './CubeScreen'
import { lineOf, stepOf } from './learnWords'
import type { Stage } from './methodSolver'
import StepCard from './StepCard'

export interface Card {
  stage: Stage
  /** It is done; otherwise it begins, and the card goes by itself. */
  done: boolean
  /** Before the first step: the three layers, one after the other. */
  plan?: boolean
  /** What it says, where that depends on the cube. */
  line?: string
  /** Everything about it is said, and a sticker given: now it can go on. */
  rest?: boolean
}

/**
 * One of the eight steps over the camera's picture: what we are about to do and why, or what was done (PRD 02 D14). Only the way on:
 * Løs is in the switch above all the time (owner, 2026-12-30).
 */
const LessonCard: React.FC<Card & { onGo: () => void }> = ({ stage, done, plan, line, rest, onGo }) => (
  <StepCard dataId={plan ? 'plan' : `${done ? 'done' : 'begin'}-${stepOf(stage)}`} art={plan ? CUBE_LAYER_ART : CUBE_STEP_ART[stepOf(stage)]} words={lineOf({ stage, done, plan, line })} buttons={done ? 1 : 0}>
    {done && rest && <CubeButton dataId="go" label="Videre" icon={<ArrowRight size={24} />} onPress={onGo} strong />}
  </StepCard>
)

export default LessonCard
