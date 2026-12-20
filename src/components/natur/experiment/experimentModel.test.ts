// Natur PRD-03 §7 guard 1 — the experiment model: the guess, the test, the miss rule, first-try, and
// Svær's free comparing. (The per-component "tap and drag reach the one resolve" source-read guard lands
// with each game component, W2/W3.)
import { test as t } from 'node:test'
import assert from 'node:assert/strict'
import { compare, firstTry, guess, place, placeInOrder, slotOf, startExperiment, startOrder, test } from './experimentModel.ts'

t('Let skips the guess: it starts at the test, and a guess there is ignored', () => {
  const s = startExperiment('flyder', false)
  assert.equal(s.phase, 'test')
  assert.equal(guess(s, 'flyder').verdict, 'ignored')
  const r = test(s)
  assert.equal(r.verdict, 'revealed')
  assert.equal(r.state.phase, 'place')
  assert.equal(r.state.misses, 0, 'a Let test is not a miss')
})

t('Normal/Svær require the guess: no test and no place before it', () => {
  const s = startExperiment('synker', true)
  assert.equal(s.phase, 'guess')
  assert.equal(test(s).verdict, 'ignored', 'testing first would give the answer away (§4.2)')
  assert.equal(place(s, 'synker').verdict, 'ignored')
  assert.equal(test(s).state.revealed, false)
})

t('the guess may change until the test runs — a change of mind is no miss; after the test it is ignored', () => {
  const g = guess(startExperiment('flyder', true), 'synker')
  const g2 = guess(g.state, 'flyder')
  assert.equal(g2.verdict, 'guessed')
  assert.equal(g2.state.guess, 'flyder')
  assert.equal(g2.state.misses, 0)
  const r = test(g2.state)
  assert.equal(r.verdict, 'correct')
  assert.equal(guess(r.state, 'synker').verdict, 'ignored')
  assert.equal(guess(startExperiment('flyder', false), 'flyder').verdict, 'ignored', 'Let never guesses')
})

t('a correct guess, confirmed by the test, is a first-try task', () => {
  const g = guess(startExperiment('flyder', true), 'flyder')
  assert.equal(g.verdict, 'guessed')
  const r = test(g.state)
  assert.equal(r.verdict, 'correct')
  assert.equal(r.state.phase, 'done')
  assert.ok(firstTry(r.state))
})

t('a wrong guess = attempt 1 (surprise, no hint); the next wrong place = attempt 2 with hintNow', () => {
  const g = guess(startExperiment('synker', true), 'flyder')
  const r = test(g.state)
  assert.equal(r.verdict, 'surprise')
  assert.equal(r.hintNow, false, 'the reveal speaks no why line')
  assert.equal(r.state.misses, 1)
  assert.equal(r.state.phase, 'place')
  const w = place(r.state, 'flyder')
  assert.equal(w.verdict, 'wrong')
  assert.equal(w.hintNow, true, 'attempt 2 → the why line + glow')
  const w3 = place(w.state, 'flyder')
  assert.equal(w3.hintNow, false, 'the hint fires exactly once')
  const ok = place(w3.state, 'synker')
  assert.equal(ok.verdict, 'correct')
  assert.equal(firstTry(ok.state), false)
})

t('a wrong guess then the right place is a task, but not first-try', () => {
  const r = test(guess(startExperiment('synker', true), 'flyder').state)
  const ok = place(r.state, 'synker')
  assert.equal(ok.verdict, 'correct')
  assert.equal(ok.state.phase, 'done')
  assert.equal(firstTry(ok.state), false)
})

t('Let: the first wrong place is attempt 1 (no hint), the second attempt 2', () => {
  const r = test(startExperiment('flyder', false))
  const w1 = place(r.state, 'synker')
  assert.equal(w1.verdict, 'wrong')
  assert.equal(w1.hintNow, false)
  assert.equal(place(w1.state, 'synker').hintNow, true)
  assert.ok(firstTry(place(r.state, 'flyder').state), 'a right place after a Let test is first-try')
})

t('nothing is tested twice, and a finished object takes no more moves', () => {
  const r = test(guess(startExperiment('flyder', true), 'flyder').state)
  assert.equal(test(r.state).verdict, 'ignored')
  assert.equal(place(r.state, 'synker').verdict, 'ignored', 'a late drop must not fail a perfect task')
  assert.equal(guess(r.state, 'synker').verdict, 'ignored')
  assert.ok(firstTry(r.state))
})

t('Svær order: each right plinth is a task; a wrong plinth is a miss for THAT object; hint at its 2nd', () => {
  let s = startOrder(['fjer', 'bog', 'mursten'])
  const w = placeInOrder(s, 'bog', 0)
  assert.equal(w.verdict, 'wrong')
  assert.equal(w.hintNow, false)
  s = w.state
  const w2 = placeInOrder(s, 'bog', 2)
  assert.equal(w2.hintNow, true)
  assert.equal(slotOf(s, 'bog'), 1, 'the hint lights the computed plinth')
  s = w2.state
  const a = placeInOrder(s, 'fjer', 0)
  assert.equal(a.verdict, 'correct')
  assert.equal(a.firstTry, true, "another object's misses never cost this one first-try")
  const b = placeInOrder(a.state, 'bog', 1)
  assert.equal(b.firstTry, false)
  assert.equal(b.done, false)
  assert.equal(placeInOrder(b.state, 'fjer', 2).verdict, 'ignored', 'a placed object cannot move again')
  assert.equal(placeInOrder(b.state, 'mursten', 0).verdict, 'ignored', 'a filled plinth takes nothing')
  const c = placeInOrder(b.state, 'mursten', 2)
  assert.equal(c.done, true)
})

t('Svær comparing is free: any number of compares never changes a miss or first-try', () => {
  let s = startOrder(['ballon', 'lillesten', 'mursten'])
  for (let i = 0; i < 7; i++) s = compare(s)
  assert.equal(s.compares, 7)
  assert.deepEqual(s.misses, {})
  const r = placeInOrder(s, 'ballon', 0)
  assert.equal(r.firstTry, true)
})
