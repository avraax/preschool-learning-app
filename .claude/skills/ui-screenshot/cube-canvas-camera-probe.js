// Min egen terning with a DRAWN picture as the camera, so it runs in WebKit too (rung 2). Turns a cube round until the
// scan knows it, takes "Løs den", then makes each turn of the route in Kamera mode, held tilted, never straight.
// On /math/terning/egen?nogate=1. `window.__max` ms for the route (45000), `window.__sides` stops the scan with so many.
// `window.__halves`: stops half way in each half turn; the first time it goes back again and starts over.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s), btn = (n) => $(`[data-cube-control=${n}] button`)
  const until = async (f, ms) => { const t = performance.now(); while (performance.now() - t < ms) { const v = f(); if (v) return v; await wait(40) } return null }
  const at = '/src/components/math/cube/', m = await import(`${at}cubeModel.ts`), k = await import(`${at}scan/fakeCube.ts`), l = await import(`${at}scan/cubePose.ts`)
  const upright = innerHeight > innerWidth, W = upright ? 240 : 320, H = upright ? 320 : 240, lens = l.lensOf(W, H)
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const g = cv.getContext('2d')
  const draw = (cube, pose) => { const px = k.fakeCube(cube, pose, lens, W, H, { random: Math.random, mark: true }); for (let i = 3; i < px.data.length; i += 4) px.data[i] = 255; g.putImageData(new ImageData(px.data, W, H), 0, 0) }
  const out = { stub: !cv.captureStream }
  if (!cv.captureStream) {
    // WebKit on Windows has no streams at all: stand in at the video element instead (opening is then not tested).
    const V = HTMLVideoElement.prototype, D = CanvasRenderingContext2D.prototype, image = D.drawImage
    Object.defineProperty(V, 'srcObject', { configurable: true, get() { return this.__s ?? null }, set(v) { this.__s = v } })
    Object.defineProperty(V, 'videoWidth', { configurable: true, get() { return this.__s ? W : 0 } })
    Object.defineProperty(V, 'videoHeight', { configurable: true, get() { return this.__s ? H : 0 } })
    V.play = async () => {}
    D.drawImage = function (img, ...r) { return image.call(this, img instanceof HTMLVideoElement ? cv : img, ...r) }
    cv.captureStream = () => { const t = { readyState: 'live', stop() { this.readyState = 'ended' } }; return { getTracks: () => [t] } }
  }
  if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: {} })
  const streams = []
  navigator.mediaDevices.getUserMedia = async () => { const s = cv.captureStream(15); streams.push(s); return s }
  localStorage.setItem('bl-cube-camera', '1')
  const cube = m.turnAll(m.SOLVED, ['R', 'U', "F'", 'L2', 'D', 'B', "R'", 'U2', 'F', "L'", 'D2', 'B'])
  draw(cube, k.poseAt(0, 0, 0, [0, 0, 10]))
  // The screen may have been drawn before there was a camera to find.
  const go = async (p) => { history.pushState({}, '', p); dispatchEvent(new PopStateEvent('popstate')); await wait(1800) }
  if (!btn('show')) { await go('/math/terning'); await go('/math/terning/egen?nogate=1') }
  if (!(await until(() => btn('show'), 8000))) return `no way to the camera: ${[...document.querySelectorAll('[data-cube-control]')].map((e) => e.dataset.cubeControl)}`
  await wait(300); btn('show').click()
  await until(() => $('[data-cube-camera] video')?.videoWidth, 8000)
  let i = 0
  const came = [], begun = performance.now()
  for (const [ax, ay] of [[0, 0], [90, 0], [0, 90], [0, 180], [0, -90], [-90, 0]]) {
    if (window.__sides === i) return JSON.stringify({ taken: $('[data-cube-taken]')?.dataset.cubeTaken })
    i++
    await until(() => { draw(cube, k.poseAt(ax + Math.random() * 10 - 5, ay + Math.random() * 10 - 5, 8, [0.3, 0, 10])); return btn('solve') || +($('[data-cube-taken]')?.dataset.cubeTaken ?? 9) >= i }, 9000)
    came.push(`${((performance.now() - begun) / 1000).toFixed(1)}:${$('[data-cube-taken]')?.dataset.cubeTaken ?? '-'}`)
  }
  out.sides = came.join(' ')
  if (!(await until(() => btn('solve') && !btn('solve').disabled, 15000))) return JSON.stringify({ ...out, stuck: 'scan', wanted: $('[data-cube-wanted]')?.dataset.cubeWanted, grid: !!$('[data-cube-grid]'), video: $('[data-cube-camera] video')?.videoWidth })
  out.right = $('[data-cube-stage]')?.dataset.cubeState === cube
  btn('solve').click(); await until(() => btn('next'), 5000); await wait(400)
  $('[data-cube-ui=mode-kamera]').click(); await until(() => $('[data-cube-camera] video')?.videoWidth, 8000)
  const s = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /cubeSession/.test(n)), turns = (await import(s)).cubeSession.own().turns.split(' ')
  let now = cube, seen = 0, arrows = 0, n = 0
  const halves = []
  const slow = [], t0 = performance.now(), hold = () => { n++; draw(now, k.poseAt(24 + 10 * Math.sin(n / 9), 35 + n * 5, 6, [Math.sin(n / 8), 0.3 * Math.cos(n / 5), 10.5])) }
  for (const turn of turns) {
    if (performance.now() - t0 > (window.__max || 45000)) break
    if (await until(() => { hold(); return $('[data-cube-real-arrow]') }, 5000)) arrows++
    const before = $('[data-cube-count]')?.textContent, t = performance.now()
    if (window.__halves && turn.endsWith('2')) {
      const hint = () => $('[data-cube-stage]')?.dataset.cubeHint, whole = now, q = turn[0], make = async (to, want) => { now = to; const ok = await until(() => { hold(); return hint() === want }, 9000); halves.push(`${turn}:${want}${ok ? '' : ` not seen, but ${hint()}`}`) }
      if (!halves.length) { await make(m.turnCube(whole, `${q}'`), `${q}'`); await make(whole, turn) }
      await make(m.turnCube(whole, q), q)
      now = whole
    }
    now = m.turnCube(now, turn)
    if (!(await until(() => { hold(); return btn('new') || $('[data-cube-count]')?.textContent !== before }, 14000))) break
    seen++; slow.push(((performance.now() - t) / 1000).toFixed(1))
  }
  if (!window.__stay) await until(() => btn('new') || seen < turns.length, 9000)
  await wait(600)
  Object.assign(out, { turns: turns.length, seen, over: !!btn('new'), arrows, seconds: slow.join(' '), halves: halves.join(' ') || undefined, live: streams.flatMap((x) => x.getTracks()).filter((t) => t.readyState === 'live').length })
  return JSON.stringify(out)
})()
