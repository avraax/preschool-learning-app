import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { WHOLE } from './closeLook.ts'
import { StillPicture, openAgainIn, openCubeCamera } from './cubeCamera.ts'

/** A camera and a video element that do only what is asked here. `plays`: the first picture comes. */
function fake(t: TestContext, plays: boolean) {
  const track = { stopped: false, stop() { this.stopped = true }, onended: null, onmute: null as (() => void) | null, onunmute: null as (() => void) | null }
  const swap = (name: string, value: unknown) => {
    const was = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { configurable: true, value })
    t.after(() => { if (was) Object.defineProperty(globalThis, name, was); else Reflect.deleteProperty(globalThis, name) })
  }
  swap('navigator', { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [track] }) } })
  swap('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ({}) }) })
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const video = { srcObject: null, videoWidth: 0, play: () => (plays ? Promise.resolve() : new Promise<void>(() => {})) }
  let ended = 0
  void openCubeCamera(video as unknown as HTMLVideoElement, () => { ended++ })
  return { track, video, ended: () => ended, settle: async () => { for (let i = 0; i < 6; i++) await Promise.resolve() } }
}

test('a camera that opens and never shows anything is given up, once, and let go', async (t) => {
  const c = fake(t, false)
  await c.settle()
  t.mock.timers.tick(6000)
  assert.equal(c.ended(), 0, 'given up too early')
  t.mock.timers.tick(6000)
  assert.equal(c.ended(), 1)
  assert.equal(c.track.stopped, true)
  assert.equal(c.video.srcObject, null)
  t.mock.timers.tick(60000)
  assert.equal(c.ended(), 1)
})

test('cut short it is opened again by itself, a few times; refused or missing it is not', () => {
  const err = (name: string) => Object.assign(new Error(), { name })
  const waits = [0, 1, 2, 3].map((n) => openAgainIn(err('AbortError'), n))
  assert.ok(waits.slice(0, 3).every((w) => w! >= 200 && w! <= 2000), String(waits))
  assert.equal(waits[3], null, 'it has to end, or nobody is told')
  assert.ok(openAgainIn(err('NotReadableError'), 0))
  for (const name of ['NotAllowedError', 'NotFoundError', 'OverconstrainedError']) assert.equal(openAgainIn(err(name), 0), null, name)
  assert.equal(openAgainIn(undefined, 0), null)
})

const picture = (seed: number) => ({ data: Uint8ClampedArray.from({ length: 320 * 240 * 4 }, (_, i) => (i * 7 + ((i * seed) % 5)) & 255), width: 320, height: 240 })
const left = { x: 0, y: 60, scale: 2 } as const

test('a picture that stands still is noticed: the video is told to go on, and then the camera is opened again', () => {
  const still = new StillPicture(), same = picture(3), did: string[] = []
  still.begin(0)
  for (let t = 0; t <= 1000; t += 33) assert.equal(still.look(picture(t + 1), WHOLE, t), 'ok')
  // Through the loupe every other look is somewhere else: it stands still all the same.
  for (let t = 1033, i = 0; t <= 9000; t += 33, i++) { const s = still.look(same, i % 2 ? WHOLE : left, t); if (s !== 'ok') did.push(`${s} ${Math.round(t / 100) / 10}`) }
  assert.match(did[0], /^wake 1\.[34]$/)
  assert.equal(did.filter((d) => d.startsWith('open')).length, 1, `opened over and over: ${did}`)
  assert.match(did.find((d) => d.startsWith('open'))!, /^open 4\./)
})

test('the loupe follows a cube that moves, so no part of the picture is looked at twice: that is a living picture (forty times wrong in one game, 2026-12-29)', () => {
  const still = new StillPicture()
  still.begin(0)
  for (let t = 0; t <= 20_000; t += 33) assert.equal(still.look(picture(t + 1), { x: Math.round(80 + 60 * Math.sin(t / 900)), y: Math.round(60 + (t / 33) % 57), scale: 2 }, t), 'ok', `${t}`)
})

test('a living picture is never taken for one that stands still, and a new opening starts afresh', () => {
  const still = new StillPicture()
  still.begin(0)
  // The same picture two or three times is an ordinary slow camera.
  for (let t = 0; t <= 20_000; t += 33) assert.equal(still.look(picture(1 + Math.floor(t / 100)), t % 2 ? WHOLE : left, t), 'ok')
  for (let t = 20_000; t < 22_500; t += 33) still.look(picture(3), WHOLE, t)
  still.begin(22_500)
  assert.equal(still.look(picture(3), WHOLE, 22_600), 'ok')
  assert.ok(still.since < 200)
})

test('one that shows a picture stays; held by a call for a while it is given up', async (t) => {
  const c = fake(t, true)
  await c.settle()
  t.mock.timers.tick(60000)
  assert.equal(c.ended(), 0)
  c.track.onmute!()
  t.mock.timers.tick(2000)
  c.track.onunmute!()
  t.mock.timers.tick(60000)
  assert.equal(c.ended(), 0)
  c.track.onmute!()
  t.mock.timers.tick(6000)
  assert.equal(c.ended(), 1)
})
