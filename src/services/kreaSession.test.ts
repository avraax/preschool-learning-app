import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { kreaSession, kreaKey, KREA_BUDGET_CHARS, SAVE_SOON_MS, type KeyValueStore } from './kreaSession.ts'

class MemStore implements KeyValueStore {
  m = new Map<string, string>()
  quota = Infinity
  getItem(k: string) { return this.m.get(k) ?? null }
  setItem(k: string, v: string) {
    if (v.length > this.quota) throw new Error('QuotaExceededError')
    this.m.set(k, v)
  }
  removeItem(k: string) { this.m.delete(k) }
  key(i: number) { return [...this.m.keys()][i] ?? null }
  get length() { return this.m.size }
}

let store: MemStore
let legacy: MemStore
let clock: number
beforeEach(() => {
  kreaSession.detach()
  store = new MemStore()
  legacy = new MemStore()
  clock = 1_000_000
  kreaSession.useStore(store, legacy, () => clock++)
})

const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

test('saves and resumes per child × game × item', () => {
  kreaSession.attach('kid-a')
  assert.ok(kreaSession.save('krea.draw', 'paper', 'A1'))
  assert.equal(kreaSession.load('krea.draw', 'paper'), 'A1')
  assert.equal(kreaSession.load('krea.guide', 'kat'), null)
  assert.ok(store.m.has(kreaKey('kid-a', 'krea.draw', 'paper')))
})

test('a piece survives the app being closed: detach + a fresh attach resumes it', () => {
  kreaSession.attach('kid-a')
  kreaSession.save('krea.beads', 'hjerte', 'beads')
  kreaSession.detach()
  kreaSession.attach('kid-a')
  assert.equal(kreaSession.load('krea.beads', 'hjerte'), 'beads')
})

test("a sibling never opens another child's piece, and switching keeps both", () => {
  kreaSession.attach('kid-a')
  kreaSession.save('krea.draw', 'paper', 'A1')
  kreaSession.attach('kid-b')
  assert.equal(kreaSession.load('krea.draw', 'paper'), null)
  kreaSession.save('krea.draw', 'paper', 'B1')
  kreaSession.detach()
  kreaSession.attach('kid-a')
  assert.equal(kreaSession.load('krea.draw', 'paper'), 'A1')
})

test('detached, nothing is read or written', () => {
  assert.equal(kreaSession.save('krea.draw', 'paper', 'x'), false)
  kreaSession.saveSoon('krea.draw', 'paper', () => 'x')
  kreaSession.flush()
  assert.equal(kreaSession.load('krea.draw', 'paper'), null)
  assert.equal(store.length, 0)
})

test('saveSoon is debounced, readable before it lands, and lands on its timer', async () => {
  kreaSession.attach('kid-a')
  kreaSession.saveSoon('krea.draw', 'paper', () => 'v1')
  kreaSession.saveSoon('krea.draw', 'paper', () => 'v2')
  assert.equal(store.length, 0, 'nothing written yet')
  assert.equal(kreaSession.load('krea.draw', 'paper'), 'v2', 'a pending write is the newest copy')
  await wait(SAVE_SOON_MS + 50)
  assert.equal(store.length, 1)
  kreaSession.detach()
  kreaSession.attach('kid-a')
  assert.equal(kreaSession.load('krea.draw', 'paper'), 'v2')
})

test('detach (sign-out / switch) lands a pending write on disk at once', () => {
  kreaSession.attach('kid-a')
  kreaSession.saveSoon('krea.draw', 'paper', () => 'last')
  kreaSession.detach()
  assert.equal(store.length, 1, 'on disk now, not when a timer gets round to it')
})

test('a pending write is flushed on a switch and is bound to the child it was scheduled for', () => {
  kreaSession.attach('kid-a')
  kreaSession.saveSoon('krea.draw', 'paper', () => 'A-last-stroke')
  kreaSession.attach('kid-b') // a switch with no detach in between
  assert.equal(kreaSession.load('krea.draw', 'paper'), null)
  kreaSession.detach()
  kreaSession.attach('kid-a')
  assert.equal(kreaSession.load('krea.draw', 'paper'), 'A-last-stroke')
})

test('saveSoon: null removes the piece, undefined leaves it', () => {
  kreaSession.attach('kid-a')
  kreaSession.save('krea.draw', 'paper', 'kept')
  kreaSession.saveSoon('krea.draw', 'paper', () => undefined)
  kreaSession.flush()
  assert.equal(kreaSession.load('krea.draw', 'paper'), 'kept')
  kreaSession.saveSoon('krea.draw', 'paper', () => null)
  kreaSession.flush()
  assert.equal(kreaSession.load('krea.draw', 'paper'), null)
  assert.equal(store.length, 0)
})

test('clearItem cancels a pending write ("Nyt papir" must not be undone by a late debounce)', () => {
  kreaSession.attach('kid-a')
  kreaSession.saveSoon('krea.draw', 'paper', () => 'old')
  kreaSession.clearItem('krea.draw', 'paper')
  kreaSession.flush()
  assert.equal(kreaSession.load('krea.draw', 'paper'), null)
  assert.equal(store.length, 0)
})

test('the budget evicts the OLDEST other pieces, never the book, and refuses a piece too big to fit', () => {
  store.setItem('bornelaering-progress:kid-a', 'BOOK')
  kreaSession.attach('kid-a')
  const third = 'x'.repeat(Math.floor(KREA_BUDGET_CHARS / 3))
  kreaSession.save('krea.draw', 'paper', third) // oldest
  kreaSession.save('krea.beads', 'a', third)
  kreaSession.save('krea.beads', 'b', third) // would overflow → evicts the oldest
  assert.equal(kreaSession.load('krea.draw', 'paper'), null)
  assert.equal(kreaSession.load('krea.beads', 'a'), third)
  assert.equal(kreaSession.load('krea.beads', 'b'), third)
  assert.equal(store.getItem('bornelaering-progress:kid-a'), 'BOOK')
  let total = 0
  for (const [k, v] of store.m) if (k.startsWith('bl-krea:')) total += k.length + v.length
  assert.ok(total <= KREA_BUDGET_CHARS)
  assert.equal(kreaSession.save('krea.blocks', 'world', 'y'.repeat(KREA_BUDGET_CHARS + 1)), false)
  assert.equal(kreaSession.load('krea.beads', 'b'), third, 'an impossible piece evicts nothing')
})

test('re-saving a piece does not count its own old copy against the budget', () => {
  kreaSession.attach('kid-a')
  const big = 'x'.repeat(Math.floor(KREA_BUDGET_CHARS * 0.6))
  kreaSession.save('krea.blocks', 'world', big)
  kreaSession.save('krea.blocks', 'world', big + 'more')
  assert.equal(kreaSession.load('krea.blocks', 'world'), big + 'more')
})

test('pieces left in sessionStorage by the old build are adopted on attach', () => {
  legacy.setItem(kreaKey('kid-a', 'krea.blocks', 'world'), '{"v":2}')
  legacy.setItem(kreaKey('kid-b', 'krea.blocks', 'world'), 'B')
  kreaSession.attach('kid-a')
  assert.equal(kreaSession.load('krea.blocks', 'world'), '{"v":2}')
  assert.equal(legacy.getItem(kreaKey('kid-a', 'krea.blocks', 'world')), null)
  assert.equal(legacy.getItem(kreaKey('kid-b', 'krea.blocks', 'world')), 'B', "another child's stays put")
})

test('clear(id) removes every piece of that child only', () => {
  kreaSession.attach('kid-a')
  kreaSession.save('krea.draw', 'paper', 'A')
  kreaSession.attach('kid-b')
  kreaSession.save('krea.draw', 'paper', 'B')
  kreaSession.clear('kid-a')
  assert.equal(kreaSession.load('krea.draw', 'paper'), 'B')
  kreaSession.attach('kid-a')
  assert.equal(kreaSession.load('krea.draw', 'paper'), null)
})

test('adopt moves the guest pieces onto the new child and never overwrites', () => {
  kreaSession.attach('local-guest')
  kreaSession.save('krea.beads', 'hjerte', 'G1')
  kreaSession.save('krea.draw', 'paper', 'G2')
  kreaSession.saveSoon('krea.blocks', 'world', () => 'G3') // still pending at sign-in
  kreaSession.detach()
  store.setItem(kreaKey('kid-new', 'krea.draw', 'paper'), store.getItem(kreaKey('local-guest', 'krea.draw', 'paper'))!.replace('G2', 'MINE'))
  kreaSession.adopt('local-guest', 'kid-new')
  kreaSession.attach('kid-new')
  assert.equal(kreaSession.load('krea.beads', 'hjerte'), 'G1')
  assert.equal(kreaSession.load('krea.blocks', 'world'), 'G3')
  assert.equal(kreaSession.load('krea.draw', 'paper'), 'MINE')
  kreaSession.attach('local-guest')
  assert.equal(kreaSession.load('krea.beads', 'hjerte'), null, 'moved, not copied')
})

test('count(id) sees stored and still-pending pieces of that child only (the adoption offer asks it)', () => {
  kreaSession.attach('local-guest')
  kreaSession.save('krea.beads', 'hjerte', 'G1')
  kreaSession.saveSoon('krea.blocks', 'world', () => 'G3') // pending: a piece the child just started
  kreaSession.saveSoon('krea.beads', 'hjerte', () => 'G1b') // pending AND stored: counted once
  kreaSession.attach('kid-x')
  kreaSession.save('krea.draw', 'paper', 'X')
  assert.equal(kreaSession.count('local-guest'), 2)
  assert.equal(kreaSession.count('kid-x'), 1)
  assert.equal(kreaSession.count('nobody'), 0)
})

test('a quota failure or a throwing store degrades to "no resume", never a throw', () => {
  kreaSession.attach('kid-a')
  kreaSession.save('krea.draw', 'paper', 'old')
  store.quota = 3
  assert.equal(kreaSession.save('krea.draw', 'paper', 'way too long'), false)
  assert.equal(kreaSession.load('krea.draw', 'paper'), null, 'a stale copy must not resume an older picture')
  const fail = () => { throw new Error('SecurityError') }
  const boom: KeyValueStore = { getItem: fail, setItem: fail, removeItem: fail, key: fail, get length(): number { return fail() } }
  kreaSession.useStore(boom, boom)
  assert.doesNotThrow(() => {
    kreaSession.detach()
    kreaSession.attach('kid-x')
    kreaSession.save('a', 'b', 'c')
    kreaSession.saveSoon('a', 'b', () => 'c')
    kreaSession.flush()
    kreaSession.load('a', 'b')
    kreaSession.clear()
    kreaSession.clearItem('a', 'b')
    kreaSession.adopt('kid-x', 'kid-y')
  })
})

test('profileStore, resetAll and the guest adoption drive the lifecycle', () => {
  const profile = strip(readFileSync(new URL('./profileStore.ts', import.meta.url), 'utf8'))
  assert.equal((profile.match(/kreaSession\.attach\(id\)/g) ?? []).length, 1)
  assert.equal((profile.match(/kreaSession\.detach\(\)/g) ?? []).length, 2, 'clearSelection + signOut')
  assert.match(profile, /kreaSession\.clear\(id\)/)
  assert.match(strip(readFileSync(new URL('./progressStore.ts', import.meta.url), 'utf8')), /kreaSession\.clear\(prev\.profileId\)/)
  assert.match(
    strip(readFileSync(new URL('../components/auth/ProfileGate.tsx', import.meta.url), 'utf8')),
    /kreaSession\.adopt\(GUEST_PROFILE_ID, profile\.id\)[\s\S]*profileStore\.selectProfile\(profile\.id\)/,
    'adopt before the child attaches',
  )
  // Owner 2026-12-12: pieces survive a swipe-kill. sessionStorage is only the legacy source.
  const src = strip(readFileSync(new URL('./kreaSession.ts', import.meta.url), 'utf8'))
  assert.match(src, /typeof localStorage === 'undefined' \? null : localStorage/)
})

test('every Krea game saves through the flushing debounce, not a local timer', () => {
  for (const g of ['FriTegningGame', 'PerlepladeGame', 'FarvelaegGame', 'TegnMedMigGame', 'ByggeklodserGame']) {
    const src = strip(readFileSync(new URL(`../components/krea/${g}.tsx`, import.meta.url), 'utf8'))
    assert.match(src, /kreaSession\.saveSoon\(GAME_ID,/, g)
    assert.doesNotMatch(src, /later\('save'/, g)
  }
})
