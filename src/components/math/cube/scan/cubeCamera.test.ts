import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { openCubeCamera } from './cubeCamera.ts'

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
