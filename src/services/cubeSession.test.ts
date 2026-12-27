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

test('the own cube and its mode are kept beside the lessons, per child', () => {
  const s = new CubeSession()
  s.attach('a')
  s.markLesson('et')
  assert.equal(s.mode(), 'knap')
  const own = { kind: 'solve' as const, start: 'x', at: 3, pays: true, layout: 'URFDLB', hold: 'UF', turns: "R U'" }
  s.saveOwn(own)
  s.setMode('kamera')
  assert.equal(s.quiet(), false)
  s.setQuiet(true)
  const again = new CubeSession()
  again.attach('a')
  assert.deepEqual([again.own(), again.mode(), again.lessons()], [own, 'kamera', ['et']])
  again.saveOwn(null)
  assert.deepEqual([again.own(), again.mode(), again.lessons(), again.quiet()], [null, 'kamera', ['et'], true])
  again.attach('b')
  assert.deepEqual([again.own(), again.mode(), again.quiet()], [null, 'knap', false])
  store.set(cubeKeyFor('c'), JSON.stringify({ lessons: ['et'], own: { kind: 'solve', start: 7 }, mode: 'x' }))
  again.attach('c')
  assert.deepEqual([again.own(), again.mode(), again.lessons()], [null, 'knap', ['et']])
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
