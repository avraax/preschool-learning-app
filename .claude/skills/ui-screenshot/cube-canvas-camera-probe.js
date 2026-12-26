// Min egen terning with a CANVAS as the camera, so it runs in WebKit too (rung 2). Shows six drawn sides, takes
// "Løs den", then follows the route in Kamera mode by drawing the back after each turn. On /math/terning/egen?nogate=1.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s), btn = (n) => $(`[data-cube-control=${n}] button`)
  const until = async (f, ms) => { for (let i = 0; i < ms / 50; i++) { const v = f(); if (v) return v; await wait(50) } return null }
  const m = await import('/src/components/math/cube/cubeModel.ts'), a = await import('/src/components/math/cube/scan/assemble.ts'), w = await import('/src/components/math/cube/scan/watchTurn.ts')
  const cv = document.createElement('canvas'); cv.width = 640; cv.height = 480
  const g = cv.getContext('2d'), INK = { U: '#f0f0ee', R: '#c4202c', F: '#0f9040', D: '#f2c814', L: '#f07c12', B: '#1450c8' }, S = 640 / 2
  // `window.__stop = { sides, glint }`: stop with so many sides in and one held up, a lamp in that sticker (for a picture).
  let face = null, glint = null
  const paint = () => {
    g.fillStyle = '#a09080'; g.fillRect(0, 0, 640, 480)
    if (!face) return
    // Held a little beside the square, and a little too far away.
    const size = 270, x0 = S - size / 2 + 20, y0 = 240 - size / 2 - 12, c = size / 3
    g.fillStyle = '#0a0a0a'; g.fillRect(x0, y0, size, size)
    face.forEach((f, i) => { g.fillStyle = INK[f]; g.fillRect(x0 + (i % 3) * c + c * 0.08, y0 + Math.floor(i / 3) * c + c * 0.08, c * 0.84, c * 0.84) })
    if (glint !== null) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x0 + ((glint % 3) + 0.45) * c, y0 + (Math.floor(glint / 3) + 0.45) * c, c * 0.24, c * 0.2, 0, 0, 7); g.fill() }
  }
  setInterval(paint, 60); paint()
  const out = { capture: typeof cv.captureStream }
  if (!cv.captureStream) {
    // WebKit on Windows has no streams at all: stand in at the video element instead (opening is then not tested).
    out.stub = true
    const V = HTMLVideoElement.prototype, D = CanvasRenderingContext2D.prototype, draw = D.drawImage
    Object.defineProperty(V, 'srcObject', { configurable: true, get() { return this.__s ?? null }, set(v) { this.__s = v } })
    Object.defineProperty(V, 'videoWidth', { configurable: true, get() { return this.__s ? 640 : 0 } })
    Object.defineProperty(V, 'videoHeight', { configurable: true, get() { return this.__s ? 480 : 0 } })
    V.play = async () => {}
    D.drawImage = function (img, ...r) { return draw.call(this, img instanceof HTMLVideoElement ? cv : img, ...r) }
    cv.captureStream = () => { const t = { readyState: 'live', stop() { this.readyState = 'ended' } }; return { getTracks: () => [t] } }
  }
  if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: {} })
  const streams = []
  navigator.mediaDevices.getUserMedia = async () => { const s = cv.captureStream(15); streams.push(s); return s }
  localStorage.setItem('bl-cube-camera', '1')
  await until(() => btn('show'), 5000); await wait(400); btn('show').click()
  await until(() => $('[data-cube-camera] video')?.videoWidth, 8000); await wait(500)
  const cube = m.turnAll(m.SOLVED, ['R', 'U', "F'", 'L2', 'D', 'B', "R'", 'U2', 'F', "L'", 'D2', 'B'])
  for (const [i, f] of ['F', 'U', 'L', 'D', 'R', 'B'].entries()) {
    // `keep`: go on holding the side that was just taken, for so many ms.
    if (window.__stop?.keep && window.__stop.sides === i) { const had = i; face = [...cube.slice('URFDLB'.indexOf(f) * 9, 'URFDLB'.indexOf(f) * 9 + 9)]; await until(() => +$('[data-cube-taken]').dataset.cubeTaken > had, 8000); await wait(window.__stop.keep); return 'kept' }
    if (window.__stop?.sides === i) { if (window.__stop.glint === undefined) return 'stopped'; glint = window.__stop.glint; face = [...cube.slice('URFDLB'.indexOf(f) * 9, 'URFDLB'.indexOf(f) * 9 + 9)]; await wait(1800); return JSON.stringify({ lit: document.querySelectorAll('[data-cube-lit]').length }) }
    face = [...cube.slice('URFDLB'.indexOf(f) * 9, 'URFDLB'.indexOf(f) * 9 + 9)]; await until(() => +($('[data-cube-taken]')?.dataset.cubeTaken ?? 9) > i, 8000); face = null; await wait(350) }
  await until(() => btn('solve') && !btn('solve').disabled, 20000)
  out.right = $('[data-cube-stage]')?.dataset.cubeState === cube
  btn('solve').click(); await until(() => btn('next'), 4000); await wait(500)
  $('[data-cube-ui=mode-kamera]').click(); await until(() => $('[data-cube-camera] video')?.videoWidth, 8000)
  const s = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /cubeSession/.test(n)), own = (await import(s)).cubeSession.own()
  const hold = { up: own.hold[0], front: own.hold[1] }, turns = own.turns.split(' ')
  let now = cube, seen = 0, tapped = 0; const t0 = performance.now()
  for (const turn of turns) {
    if (performance.now() - t0 > (window.__max || 45000)) break
    const target = w.sideToWatch({ cube: now, turn, hold }), before = $('[data-cube-count]')?.textContent
    now = m.turnCube(now, turn)
    const moved = () => btn('new') || $('[data-cube-count]')?.textContent !== before || $('[data-cube-stage]').dataset.cubeState === now
    if (target) { face = a.sideWithUp(now, target.side, hold.up); if (await until(moved, 6000)) seen++; else break } else { btn('next').click(); await until(moved, 3000); tapped++ }
    await until(() => !$('[data-cube-stage]').dataset.cubeBusy, 3000); await wait(120)
  }
  Object.assign(out, { turns: turns.length, seen, tapped, inStep: $('[data-cube-stage]')?.dataset.cubeState === now, live: streams.flatMap((x) => x.getTracks()).filter((t) => t.readyState === 'live').length })
  return JSON.stringify(out)
})()
