import { test } from 'node:test'
import assert from 'node:assert/strict'
import { StepMemory } from './stepMemory.ts'

function kept(start: Record<string, number> = {}) {
  const steps = { ...start }
  return { steps, times: (id: string) => steps[id] ?? 0, setTimes: (id: string, n: number) => { steps[id] = n } }
}

test('a step is counted once for each cube, and the help stands still until the next one', () => {
  const k = kept({ blomst: 1 }), m = new StepMemory(k)
  assert.equal(m.times(1), 1)
  m.done(1)
  m.done(1)
  assert.equal(k.steps.blomst, 2)
  assert.equal(m.times(1), 1, 'not in the middle of a cube')
  m.anew()
  assert.equal(m.times(1), 2)
  m.done(1)
  assert.equal(k.steps.blomst, 3)
})

test('one it was too hard for gets more help next time, and does not count it as done', () => {
  const k = kept({ kors: 4, midte: 3 }), m = new StepMemory(k)
  m.tooHard(2)
  m.done(2)
  assert.equal(k.steps.kors, 3)
  // The third hard thing was the last of its step: noticed when it is counted already.
  m.done(4)
  m.tooHard(4)
  m.tooHard(4)
  assert.equal(k.steps.midte, 2)
  const none = kept(), n = new StepMemory(none)
  n.tooHard(3)
  assert.equal(none.steps.hjoerner, 0, 'never below nothing')
})
