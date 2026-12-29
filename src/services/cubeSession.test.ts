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

test('per child, on this device, and inert until a child is attached', () => {
  const s = new CubeSession()
  s.setTimes('blomst', 1)
  assert.equal(store.size, 0)
  s.attach('a')
  s.setTimes('blomst', s.times('blomst') + 1)
  s.setTimes('kors', 3)
  assert.deepEqual([s.times('blomst'), s.times('kors'), s.times('midte')], [1, 3, 0])
  s.setTimes('blomst', -1)
  assert.equal(s.times('blomst'), 0, 'never below nothing')
  s.attach('b')
  assert.equal(s.times('kors'), 0)
  const again = new CubeSession()
  again.attach('a')
  assert.equal(again.times('kors'), 3)
})

test('clear forgets one child; adopt moves the guest and never overwrites', () => {
  const s = new CubeSession()
  s.attach('guest')
  s.setTimes('blomst', 2)
  s.adopt('guest', 'child')
  assert.equal(store.has(cubeKeyFor('guest')), false)
  store.set(cubeKeyFor('guest'), JSON.stringify({ steps: { blomst: 9 } }))
  s.adopt('guest', 'child')
  s.attach('child')
  assert.equal(s.times('blomst'), 2)
  s.clear('child')
  assert.equal(s.times('blomst'), 0)
  assert.equal(store.has(cubeKeyFor('child')), false)
})

test('a mixed cube on its way home and a voice that is off are kept beside the steps, per child; an old save opens', () => {
  const s = new CubeSession()
  s.attach('a')
  s.setTimes('blomst', 1)
  assert.deepEqual([s.mixed(), s.quiet()], [false, false])
  s.setMixed(true)
  s.setQuiet(true)
  const again = new CubeSession()
  again.attach('a')
  assert.deepEqual([again.mixed(), again.quiet(), again.times('blomst')], [true, true, 1])
  again.setMixed(false)
  const third = new CubeSession()
  third.attach('a')
  assert.deepEqual([third.mixed(), third.quiet(), third.times('blomst')], [false, true, 1])
  // With lessons, and with a whole cube in it, as older builds wrote it: opened without them, and rid of them with the next thing kept.
  store.set(cubeKeyFor('c'), JSON.stringify({ lessons: ['et', 'blomst'], own: { kind: 'solve', start: 'x' }, mode: 'kamera', quiet: true }))
  third.attach('c')
  assert.deepEqual([third.mixed(), third.quiet(), third.times('blomst')], [false, true, 0])
  third.setTimes('kors', 1)
  assert.deepEqual(JSON.parse(store.get(cubeKeyFor('c'))!), { steps: { kors: 1 }, quiet: true })
  for (const steps of [5, 'x', null, [1, 2], { blomst: 'x', kors: -2, midte: 1.5, plads: 4 }]) {
    store.set(cubeKeyFor('d'), JSON.stringify({ steps }))
    const d = new CubeSession()
    d.attach('d')
    assert.deepEqual(['blomst', 'kors', 'midte'].map((id) => d.times(id)), [0, 0, 0])
  }
})

test('a broken record is an empty one', () => {
  store.set(cubeKeyFor('a'), '{"steps":"x"')
  const s = new CubeSession()
  s.attach('a')
  assert.equal(s.times('blomst'), 0)
})

test('it follows the child everywhere the Krea drawings do', () => {
  for (const file of ['profileStore.ts', 'progressStore.ts', '../components/auth/ProfileGate.tsx']) {
    const code = readFileSync(new URL(file, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '')
    const calls = (name: string) => [...code.matchAll(new RegExp(`${name}\\.(attach|detach|clear|adopt)\\(`, 'g'))].map((m) => m[1])
    assert.ok(calls('kreaSession').length > 0)
    assert.deepEqual(calls('cubeSession'), calls('kreaSession'), file)
  }
})
