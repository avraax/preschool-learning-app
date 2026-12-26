// Min egen terning, headless (rung 1/2): fills in a mixed cube by TAPPING every sticker, then takes it home.
//   --eval "window.__cubeOwn='solve';$(cat …/cube-own-probe.js)" on /math/terning/egen?nogate=1 ('solve' | 'learn' | 'fill').
// Reports how each phase ended; `stopAt` leaves it on a screen for the picture.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const want = window.__cubeOwn || 'solve'
  const CUBE = window.__cubeState || 'LDFFUFBLFUDUURFDLDRURRFBDBRRDFUDBUBLFLUDLUBFBLLDRBRBRL'
  const $ = (s) => document.querySelector(s)
  const stage = () => $('[data-cube-stage]')
  const btn = (n) => $(`[data-cube-control=${n}] button`) || $(`[data-cube-control=${n}]`)
  const settle = async () => { for (let i = 0, last = ''; i < 60; i++) { await wait(60); const f = stage().querySelector('canvas')?.dataset.cubeFrames; if (f === last && !stage().dataset.cubeBusy) return; last = f } }
  const out = { want }
  const tapAt = (x, y) => { for (const type of ['pointerdown', 'pointerup']) stage().dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 5, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y })) }
  if (want !== 'resume') {
    for (const side of ['U', 'F', 'R', 'B', 'L', 'D']) {
      $(`[data-cube-side=${side}]`).click(); await wait(80); await settle()
      const r = stage().getBoundingClientRect()
      // Straight on: a side is 64 % of the stage's shorter edge.
      const cell = Math.min(r.width, r.height) * 0.213
      out.cell = Math.round(cell)
      const at = ['U', 'R', 'F', 'D', 'L', 'B'].indexOf(side) * 9
      // The white side is shown green up: turned half round from how the string reads it.
      for (let i = 0; i < 9; i++) {
        const k = side === 'U' ? 8 - i : i
        if (i === 4) continue
        $(`[data-cube-color=${CUBE[at + k]}]`).click(); await wait(12)
        tapAt(r.left + r.width / 2 + ((i % 3) - 1) * cell, r.top + r.height / 2 + (Math.floor(i / 3) - 1) * cell)
        await wait(12)
      }
    }
    await wait(600)
    out.filled = stage().dataset.cubeState === CUBE
    if (!out.filled) out.got = stage().dataset.cubeState
    if (want === 'fill') return JSON.stringify(out)
    btn('ready').click(); await wait(300)
    const go = want === 'learn' ? 'learn' : 'solve'
    for (let i = 0; i < 200 && (!btn(go) || btn(go).disabled); i++) await wait(50)
    out.found = !!btn(go) && !btn(go).disabled
    if (want === 'found') return JSON.stringify(out)
    if (!out.found) return JSON.stringify({ ...out, buttons: [...document.querySelectorAll('[data-cube-controls] button')].map((b) => b.textContent + (b.disabled ? '-' : '')) })
    btn(go).click(); await wait(900)
  }
  out.count = $('[data-cube-count]')?.textContent
  if (window.__stopAt === 'run') return JSON.stringify(out)
  const step = async () => { for (let i = 0; i < 100 && btn('next')?.disabled; i++) await wait(30); btn('next')?.click(); await wait(60) }
  // Next, back, next, and the arrow itself: all end in the same cube.
  await step(); await wait(1500); const one = stage().dataset.cubeState
  btn('back').click(); await wait(1600); $('[data-cube-arrow]')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 6 })); await wait(1500)
  out.backAndForth = stage().dataset.cubeState === one
  const t = performance.now()
  while (btn('next') && performance.now() - t < 45000) await step()
  for (let i = 0; i < 160 && !btn('new') && !btn('on'); i++) await wait(50)
  out.end = [...document.querySelectorAll('[data-cube-controls] button')].map((b) => b.textContent)
  out.whole = /^U{9}R{9}F{9}D{9}L{9}B{9}$/.test(stage().dataset.cubeState)
  return JSON.stringify(out)
})()
