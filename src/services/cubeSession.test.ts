import { beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CubeSession, cubeKeyFor } from './cubeSession.ts'

const store = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v) },
    removeItem: (k: string) => { store.delete(k) },
  },
})
beforeEach(() => store.clear())

test('per child, remembered, and inert until a child is attached', () => {
  const s = new CubeSession()
  s.markLesson('et')
  assert.equal(store.size, 0)
  s.attach('a')
  s.markLesson('et')
  s.markLesson('et')
  assert.deepEqual(s.lessons(), ['et'])
  s.attach('b')
  assert.deepEqual(s.lessons(), [])
  const again = new CubeSession()
  again.attach('a')
  assert.deepEqual(again.lessons(), ['et'])
})

test('clear forgets one child; adopt moves the guest and never overwrites', () => {
  const s = new CubeSession()
  s.attach('guest')
  s.markLesson('kend')
  s.adopt('guest', 'child')
  assert.equal(store.has(cubeKeyFor('guest')), false)
  store.set(cubeKeyFor('guest'), JSON.stringify({ lessons: ['tre'] }))
  s.adopt('guest', 'child')
  s.attach('child')
  assert.deepEqual(s.lessons(), ['kend'])
  s.clear('child')
  assert.deepEqual(s.lessons(), [])
  assert.equal(store.has(cubeKeyFor('child')), false)
})

test('a mixed cube on its way home and a voice that is off are kept beside the lessons, per child', () => {
  const s = new CubeSession()
  s.attach('a')
  s.markLesson('et')
  assert.deepEqual([s.mixed(), s.quiet()], [false, false])
  s.setMixed(true)
  s.setQuiet(true)
  const again = new CubeSession()
  again.attach('a')
  assert.deepEqual([again.mixed(), again.quiet(), again.lessons()], [true, true, ['et']])
  again.setMixed(false)
  const third = new CubeSession()
  third.attach('a')
  assert.deepEqual([third.mixed(), third.quiet(), third.lessons()], [false, true, ['et']])
  third.attach('b')
  assert.deepEqual([third.mixed(), third.quiet()], [false, false])
  // As written by a build that still kept the cube itself: it is left out, and gone with the next thing kept.
  store.set(cubeKeyFor('c'), JSON.stringify({ lessons: ['et'], own: { kind: 'solve', start: 'x' }, mode: 'kamera' }))
  third.attach('c')
  assert.deepEqual([third.mixed(), third.lessons()], [false, ['et']])
  third.markLesson('to')
  assert.deepEqual(JSON.parse(store.get(cubeKeyFor('c'))!), { lessons: ['et', 'to'] })
})

test('a broken record is an empty one', () => {
  store.set(cubeKeyFor('a'), '{"lessons":"x"')
  const s = new CubeSession()
  s.attach('a')
  assert.deepEqual(s.lessons(), [])
})

test('it follows the child everywhere the Krea drawings do', () => {
  for (const file of ['profileStore.ts', 'progressStore.ts', '../components/auth/ProfileGate.tsx']) {
    const code = readFileSync(new URL(file, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '')
    const calls = (name: string) => [...code.matchAll(new RegExp(`${name}\\.(attach|detach|clear|adopt)\\(`, 'g'))].map((m) => m[1])
    assert.ok(calls('kreaSession').length > 0)
    assert.deepEqual(calls('cubeSession'), calls('kreaSession'), file)
  }
})
