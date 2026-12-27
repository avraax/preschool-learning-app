import { test } from 'node:test'
import assert from 'node:assert/strict'
import { StayAwake } from './stayAwake.ts'

const MINUTE = 60_000
const settled = () => new Promise((r) => setImmediate(r))

/** A browser that gives a wake lock, or not, and takes it back when the page is hidden. */
function browser() {
  const on = new Map<string, Set<(e: Event) => void>>(), held = new Set<object>()
  const b = {
    asked: 0, allowed: true, hidden: false,
    get held() { return held.size },
    doc: {
      get hidden() { return b.hidden },
      addEventListener: (t: string, f: (e: Event) => void) => { if (!on.has(t)) on.set(t, new Set()); on.get(t)!.add(f) },
      removeEventListener: (t: string, f: (e: Event) => void) => { on.get(t)?.delete(f) },
    } as unknown as Document,
    fire: (type: string, timeStamp = 0) => on.get(type)?.forEach((f) => f({ timeStamp } as Event)),
    listeners: () => [...on.values()].reduce((n, s) => n + s.size, 0),
    giver: {
      request: () => {
        b.asked++
        if (!b.allowed) return Promise.reject(new Error('NotAllowedError'))
        let gone = () => {}
        const lock = { release: () => { held.delete(lock); gone(); return Promise.resolve() }, addEventListener: (_: 'release', then: () => void) => { gone = then } }
        held.add(lock)
        return Promise.resolve(lock)
      },
    },
    hide: () => { b.hidden = true; for (const l of [...held]) void (l as { release: () => void }).release(); b.fire('visibilitychange') },
    show: () => { b.hidden = false; b.fire('visibilitychange') },
  }
  return b
}

test('the screen stays on from the start, comes back on after the app was away, and may sleep when the game is left', async () => {
  const b = browser(), s = new StayAwake(0, b.giver, b.doc)
  await settled()
  assert.equal(b.held, 1)
  b.hide()
  assert.equal(b.held, 0)
  b.show()
  await settled()
  assert.equal(b.held, 1)
  s.close()
  assert.equal(b.held, 0)
  assert.equal(b.listeners(), 0)
})

test('no tap just before, so it is refused: the next tap gets it, and only one is ever held', async () => {
  const b = browser()
  b.allowed = false
  const s = new StayAwake(0, b.giver, b.doc)
  await settled()
  assert.equal(b.held, 0)
  b.allowed = true
  b.fire('pointerup')
  b.fire('pointerup')
  await settled()
  b.fire('pointerup')
  await settled()
  assert.equal(b.held, 1)
  assert.equal(b.asked, 2)
  s.close()
})

test('a cube is played with for half an hour and nothing is touched: it stays on. Then nobody is there, and it is let go', async () => {
  const b = browser(), s = new StayAwake(0, b.giver, b.doc)
  await settled()
  for (let t = 0; t < 30 * MINUTE; t += MINUTE) { s.tick(t, true); assert.equal(b.held, 1) }
  s.tick(31 * MINUTE, false)
  assert.equal(b.held, 1, 'a short while away')
  s.tick(33 * MINUTE, false)
  assert.equal(b.held, 0)
  s.tick(40 * MINUTE, true)
  await settled()
  assert.equal(b.held, 1, 'back again')
  s.close()
})

test('left before it was given: it is handed back. A browser without it: nothing happens', async () => {
  const b = browser(), s = new StayAwake(0, b.giver, b.doc)
  s.close()
  await settled()
  assert.equal(b.held, 0)
  const none = new StayAwake(0, undefined, b.doc)
  none.tick(1, true)
  none.close()
})
