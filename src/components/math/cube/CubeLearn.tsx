import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowRight, Eye, RotateCw } from 'lucide-react'
import { Box, ButtonBase } from '@mui/material'
import { useCelebration } from '../../common/CelebrationEffect'
import { MathRepeatButton } from '../../common/RepeatButton'
import type { GuideReaction } from '../../common/ThemeMascot'
import {
  ALONE_LINE, CUBE_PARTS, LESSON_WORDS, TOGETHER_LINE, WATCH_LINE, type LessonWords,
} from '../../../config/cube/cubePhrases'
import { CUBE_TASKS } from '../../../config/cube/cubeXp'
import { getCategoryTheme } from '../../../config/categoryThemes'
import { MATH_CUBE } from '../../../config/difficulty'
import { useDifficulty } from '../../../hooks/useDifficulty'
import { useProfiles } from '../../../hooks/useProfiles'
import { useSimplifiedAudioHook } from '../../../hooks/useSimplifiedAudio'
import { useTaskRun } from '../../../hooks/useTaskRun'
import { cubeSession } from '../../../services/cubeSession'
import { mascotBus } from '../../../services/mascotBus'
import { sfx } from '../../../services/sfxClient'
import CubePath from './CubePath'
import { CubeButton, CubeScreen } from './CubeScreen'
import CubeStage, { type CubeStageHandle } from './CubeStage'
import { LESSONS, LESSON_STEPS, deal, lessonById, type Lesson, type LessonStep } from './lessons'
import { useCubeCoach } from './useCubeCoach'

// Lær terningen: the path, and one lesson at a time — Se, Sammen, Selv (cube PRD D4). ENDLESS: after Selv
// the child chooses the same again or the next one. Nothing is locked and nothing is graded.

/** The lessons that are out. */
const SHOWN: readonly Lesson[] = LESSONS
const STEP_NAMES: Record<LessonStep, string> = { se: 'Se', sammen: 'Sammen', selv: 'Selv' }

/** Which lesson is next is one child's own: another child on the same screen gets theirs. */
const CubeLearn: React.FC = () => <Lessons key={useProfiles().activeProfileId} />

const Lessons: React.FC = () => {
  const [params, setParams] = useSearchParams()
  const lesson = SHOWN.find((l) => l.id === lessonById(params.get('lektion'))?.id)
  const open = useCallback((id: string | null) => {
    setParams((prev) => {
      const n = new URLSearchParams(prev)
      if (id) n.set('lektion', id)
      else n.delete('lektion')
      return n
    }, { replace: true })
  }, [setParams])

  if (lesson) {
    const after = SHOWN[SHOWN.indexOf(lesson) + 1]
    return <CubeLesson key={lesson.id} lesson={lesson} onBack={() => open(null)} onNext={after ? () => open(after.id) : undefined} />
  }
  return <PathScreen onOpen={(l) => open(l.id)} />
}

const PathScreen: React.FC<{ onOpen: (l: Lesson) => void }> = ({ onOpen }) => {
  const audio = useSimplifiedAudioHook({ componentId: 'CubeLearn', autoInitialize: false })
  const welcomed = useRef(false)
  useEffect(() => {
    if (!audio.isAudioReady || welcomed.current) return
    welcomed.current = true
    void audio.playGameWelcome('cubelearn').catch(() => {})
  }, [audio, audio.isAudioReady])
  const been = cubeSession.lessons()
  const next = SHOWN.find((l) => !been.includes(l.id))?.id ?? null
  return (
    <CubeScreen title={CUBE_PARTS.laer.title} whole>
      <CubePath lessons={SHOWN} next={next} onOpen={(l) => { welcomed.current = true; audio.updateUserInteraction(); sfx.play('tap'); onOpen(l) }} />
    </CubeScreen>
  )
}

const CubeLesson: React.FC<{ lesson: Lesson; onBack: () => void; onNext?: () => void }> = ({ lesson, onBack, onNext }) => {
  const audio = useSimplifiedAudioHook({ componentId: 'CubeLesson', autoInitialize: false })
  const level = useDifficulty('math')
  const tuning = MATH_CUBE[level]
  const stage = useRef<CubeStageHandle>(null)
  const run = useTaskRun({ tasksInRound: CUBE_TASKS, gameId: 'math.cube' })
  const fx = useCelebration()
  const [step, setStep] = useState<LessonStep>('se')
  const [rest, setRest] = useState(false)
  const [reaction, setReaction] = useState<GuideReaction>(null)
  const words: LessonWords = LESSON_WORDS[lesson.id]
  const started = useRef(false)

  const begin = (to: LessonStep, intro: (string | undefined)[]) => {
    setStep(to)
    setRest(false)
    setReaction(null)
    fx.stopCelebration()
    coach.start({ guide: deal(lesson, to, level), watch: to === 'se', arrowAfterMs: to === 'selv' ? tuning.arrowAfterMs : 0, intro })
  }
  const intro: Record<LessonStep, (string | undefined)[]> = {
    se: [words.goal, words.warn],
    sammen: [TOGETHER_LINE],
    selv: [ALONE_LINE, words.warn],
  }

  const coach = useCubeCoach(stage, audio, {
    onPlaced: (count, firstTry, next) => {
      sfx.play('correct')
      setReaction('cheer')
      let crossed = false, streak = 0
      for (let i = 0; i < count; i++) ({ crossedLevel: crossed, streak } = run.completeTask(firstTry))
      if (!crossed && count > 0 && streak > 0 && streak % 3 === 0) { fx.celebrateTier('streak'); mascotBus.emit('streak') }
      else mascotBus.emit('correct')
      // The seam: a sticker is given here, before the next turn is asked for.
      if (crossed) coach.pause()
      coach.later(() => run.thenContinue(() => { setReaction(null); next() }), crossed ? 900 : 0)
    },
    onDone: (watched) => {
      if (watched) {
        coach.sayAll([words.done], () => begin('sammen', intro.sammen))
        return
      }
      if (step === 'sammen') {
        fx.celebrateTier('micro')
        coach.sayAll([words.done], () => begin('selv', intro.selv))
        return
      }
      cubeSession.markLesson(lesson.id)
      fx.celebrateTier('streak')
      coach.sayAll([words.done], () => setRest(true))
    },
  })

  // The first step begins with the screen; a level change later deals the step afresh.
  const beginRef = useRef(begin)
  beginRef.current = begin
  // Sound not unlocked yet (a deep link)? The lesson shows itself anyway: an arrow needs no voice.
  useEffect(() => {
    if (started.current) return
    const t = setTimeout(() => {
      if (started.current) return
      started.current = true
      beginRef.current('se', intro.se)
    }, audio.isAudioReady ? 0 : 1200)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audio.isAudioReady])
  // StrictMode's second mount: the coach's timers are gone, so the lesson has to begin again.
  useEffect(() => () => { started.current = false }, [])
  const dealtFor = useRef(level)
  useEffect(() => {
    if (dealtFor.current === level) return
    dealtFor.current = level
    if (started.current && step === 'selv') beginRef.current('selv', intro.selv)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level])

  const press = (fn: () => void) => () => { audio.updateUserInteraction(); fn() }
  const goTo = (to: LessonStep) => press(() => {
    sfx.play('tap')
    started.current = true
    begin(to, to === 'se' ? [WATCH_LINE, words.warn] : intro[to])
  })
  const first = useMemo(() => deal(lesson, 'se', 'let').state, [lesson])

  return (
    <CubeScreen
      title={words.title}
      onBack={() => { audio.cancelCurrentAudio(); onBack() }}
      celebration={{ show: fx.showCelebration, intensity: fx.celebrationIntensity, duration: fx.celebrationDuration, onComplete: fx.stopCelebration }}
      guideReaction={reaction}
      above={<StepPills step={step} onPick={goTo} />}
      controls={
        rest ? (
          <>
            <CubeButton dataId="again" label="En til" icon={<RotateCw size={24} />} onPress={goTo('selv')} strong={!onNext} />
            {onNext && <CubeButton dataId="next" label="Næste" icon={<ArrowRight size={24} />} onPress={press(() => { sfx.play('tap'); onNext() })} strong />}
          </>
        ) : (
          <>
            <Box data-cube-control="repeat" sx={{ display: 'flex', justifyContent: 'center', '& button': { whiteSpace: 'nowrap' } }}><MathRepeatButton onClick={coach.repeat} disabled={coach.mode !== 'do'} /></Box>
            <CubeButton dataId="show" label="Vis mig" icon={<Eye size={24} />} onPress={goTo('se')} disabled={step === 'se'} />
          </>
        )
      }
    >
      <CubeStage ref={stage} initial={first} {...coach.stageProps} onTouch={audio.updateUserInteraction} />
    </CubeScreen>
  )
}

const StepPills: React.FC<{ step: LessonStep; onPick: (s: LessonStep) => () => void }> = ({ step, onPick }) => {
  const theme = getCategoryTheme('math')
  return (
    <Box sx={{ display: 'flex', gap: 1 }}>
      {LESSON_STEPS.map((s) => {
        const on = s === step
        return (
          <ButtonBase
            key={s}
            data-cube-ui={`step-${s}`}
            data-cube-step={on ? s : undefined}
            aria-pressed={on}
            onClick={onPick(s)}
            sx={{
              minHeight: 44, minWidth: 84, px: 2, borderRadius: '999px', fontFamily: 'inherit', fontWeight: 700, fontSize: '1rem',
              border: `3px solid ${on ? theme.accentColor : 'transparent'}`,
              background: `${theme.tileSurface}, #FFFFFF`, color: theme.onTileColor, opacity: on ? 1 : 0.72,
            }}
          >
            {STEP_NAMES[s]}
          </ButtonBase>
        )
      })}
    </Box>
  )
}

export default CubeLearn
