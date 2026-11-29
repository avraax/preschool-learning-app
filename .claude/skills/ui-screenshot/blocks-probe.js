// Byggeklodser end-to-end probe (rung 1 `cdp.mjs --webgl`, rung 2 `webkit.mjs`). One run drives the whole
// game through its DEV hooks and returns JSON with `FAILED: []` when every check holds:
//
//   node .claude/skills/ui-screenshot/cdp.mjs --webgl --url "http://localhost:5173/krea/klodser?nogate=1" \
//     --w 1024 --h 768 --wait-for "canvas[data-blocks-frames]" --timeout 20000 --settle 800 \
//     --eval "$(cat .claude/skills/ui-screenshot/blocks-probe.js)"
//
// Aims at real squares through `window.__blocks.project` (DEV-only), switches levels through
// `window.__progress.setDifficulty`. LET = the plate; NORMAL = the open world (Svær is the same world).
// Synthetic pointers: it proves the logic and the wiring, not touch FEEL (rung 3).
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const waitFor = async (fn, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = fn(); if (v) return v; await sleep(80) } return null }
  const o = {}, fail = []
  const check = (name, ok, detail) => { o[name] = ok ? 'ok' : `FAIL ${detail ?? ''}`; if (!ok) fail.push(name) }
  const st = () => document.querySelector('[data-krea-stage]')
  const host = () => document.querySelector('[data-blocks-stage]')
  const cells = () => st()?.dataset.blocksCells ?? ''
  const kinds = () => st()?.dataset.blocksKinds ?? ''
  const count = () => +(st()?.dataset.blocksCount ?? -1)
  const press = (sel) => { const el = document.querySelector(sel); el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', button: 0, pointerId: 9 })); el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse', button: 0, pointerId: 9 })); el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })) }
  const ev = (t, x, y, id = 5) => host().dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id === 5, button: 0, clientX: x, clientY: y }))
  const tap = async (q) => { ev('pointerdown', q.x, q.y); ev('pointerup', q.x, q.y); await sleep(160) }
  const at = (x, y, z, fy = 0) => window.__blocks.project(x, y, z, fy)
  /** Hold the "Ny" confirm button long enough, then release — NO click: iOS sends none after a long press. */
  const holdFresh = async () => {
    const b = document.querySelector('[data-krea-control=confirm-fresh]')
    const pe = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0 }))
    pe('pointerdown'); await sleep(1650); pe('pointerup'); await sleep(500)
  }

  // ---------------- LET: the plate ----------------
  await waitFor(() => window.__progress)
  window.__progress.setDifficulty({ global: 'let' })
  await waitFor(() => window.__blocks && window.__blocks.size === 14 && host()?.querySelector('canvas[data-blocks-frames]'))
  await sleep(500)
  check('let: three tools, no zoom or home buttons', !!document.querySelector('[data-krea-control=undo]') && !document.querySelector('[data-krea-control=home],[data-krea-control=zoom-in],[data-krea-control=zoom-out]'))
  check('let: eight picture tabs, no theme picker', document.querySelectorAll('[data-blocks-tab-button]').length === 8 && !document.querySelector('[data-blocks-theme-pick]'))
  const tabTo = async (t) => { press(`[data-blocks-tab-button=${t}]`); await sleep(120) }
  const c = 7
  await tabTo('hus')
  press('[data-blocks-special=brick]'); await sleep(80)
  for (let x = c - 1; x <= c + 1; x++) await tap(at(x, 0, c))
  check('let: three bricks', count() === 3, count())
  press('[data-blocks-special=window]'); await sleep(80)
  await tap(at(c, 0, c, 1))
  check('let: a window ON TOP of a brick, the brick stays (QHYV8)', kinds().includes(`${c},1,${c}:window`) && kinds().includes(`${c},0,${c}:brick`), kinds())
  press('[data-blocks-special=door]'); await sleep(80)
  await tap(at(c - 4, 0, c + 3))
  check('let: a door is 2x3 = six cells, one block (6BC2N)', (kinds().match(/:door:/g) || []).length === 6, kinds())
  press('[data-krea-control=undo]'); await sleep(200)
  press('[data-krea-control=undo]'); await sleep(200)
  check('let: undo twice → three bricks', count() === 3, count())
  // Hold to move: brick (c+1) onto the top of brick (c-1)
  await tabTo('klodser')
  press('[data-blocks-chip=gul]'); await sleep(80)
  const a = at(c + 1, 0, c, 1), b = at(c - 1, 0, c, 1)
  ev('pointerdown', a.x, a.y); await sleep(600)
  for (let k = 1; k <= 12; k++) { ev('pointermove', a.x + (b.x - a.x) * k / 12, a.y + (b.y - a.y) * k / 12); await sleep(30) }
  ev('pointerup', b.x, b.y); await sleep(300)
  check('let: hold + drag moves a block onto another (T59B2)', cells().includes(`${c - 1},1,${c}:`) && !cells().includes(`${c + 1},0,${c}:`), cells())
  const n0 = cells(), q = at(c, 0, c, 1)
  ev('pointerdown', q.x, q.y); await sleep(600); ev('pointerup', q.x, q.y); await sleep(300)
  check('let: a hold that never moves leaves it', cells() === n0)
  // Ny byggeplade: a tap does nothing, a hold clears, undo brings it back
  press('[data-krea-control=new-build]'); await sleep(300)
  const btn = document.querySelector('[data-krea-control=confirm-fresh]')
  btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7, pointerType: 'touch' })); await sleep(120)
  btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7, pointerType: 'touch' })); btn.click(); await sleep(300)
  check('let: a quick tap on "Ny" clears nothing', count() > 0 && !!document.querySelector('[data-krea-confirm]'))
  const before = count()
  await holdFresh()
  check('let: holding "Ny" clears', count() === 0, count())
  press('[data-krea-control=undo]'); await sleep(300)
  check('let: Fortryd brings the cleared build back', count() === before, count())
  // ---------------- PRD-04: the pieces (HFXG8, owner 2026-11-28) ----------------
  press('[data-krea-control=new-build]'); await sleep(300); await holdFresh()
  const panel = () => { const r = document.querySelector('[data-blocks-panel]').getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}` }
  const sizes = new Set()
  for (const t of ['klodser', 'hus', 'underlag', 'natur', 'legeplads', 'dyr', 'folk', 'trafik']) { await tabTo(t); sizes.add(panel()) }
  check('pieces: a tab switch never resizes the panel (the build never jumps)', sizes.size === 1, [...sizes].join(' '))
  await tabTo('dyr'); await sleep(300)
  check('pieces: the animal chips are renders of the models', document.querySelectorAll('[data-blocks-tray] [data-blocks-thumb=render]').length === 11, document.querySelectorAll('[data-blocks-tray] [data-blocks-thumb=render]').length)
  await tabTo('folk'); await sleep(200)
  check('pieces: the people chips are renders of the models', document.querySelectorAll('[data-blocks-tray] [data-blocks-thumb=render]').length === 7, document.querySelectorAll('[data-blocks-tray] [data-blocks-thumb=render]').length)
  // The HFXG8 ring: a far wall (z=1) and two side walls (x=1, x=4) two high; the near side is a 2-wide gap
  // (x=2..3, z=4) facing the start view, so the aim sees it.
  await tabTo('klodser'); press('[data-blocks-chip=roed]'); await sleep(80)
  // Far to near (the start view looks along −z): a near block would hide a far cell from the aim.
  const ring = [[1, 1], [2, 1], [3, 1], [4, 1], [1, 2], [4, 2], [1, 3], [4, 3], [1, 4], [4, 4]]
  for (const [x, z] of ring) await tap(at(x, 0, z))
  for (const [x, z] of ring) await tap(at(x, 0, z, 1))
  check('pieces: the ring is built (20 cubes)', count() === 20, count())
  await tabTo('hus'); press('[data-blocks-special=door]'); await sleep(80)
  await tap(at(3, 0, 4))
  const doorCells = kinds().split(' ').filter((k) => k.includes(':door:'))
  check('pieces: a door tapped into the 2-wide gap fills it, facing out, centred (HFXG8)', doorCells.length === 6 && doorCells.every((k) => /^[23],[0-2],4:door:(pz|nz)/.test(k) && !k.includes(':hung')), doorCells.join(' '))
  press('[data-blocks-special=roof]'); await sleep(80)
  await tap(at(1, 1, 1, 1))
  const roofAnchor = () => kinds().split(' ').find((k) => k.includes(':roof:') && !k.includes(':part')) ?? ''
  check('pieces: one roof covers the whole ring in one tap', /:span4x4/.test(roofAnchor()) && count() === 22, roofAnchor() + ' n=' + count())
  const rf0 = roofAnchor().split(':')[2]
  // The roof rests on the 2-high walls (y 2..3); aim at its ridge.
  await tap(at(2.5, 3, 2.5, 0.3))
  check('pieces: tapping the roof again with the roof turns its ridge', roofAnchor().split(':')[2] !== rf0 && count() === 22, rf0 + '→' + roofAnchor())
  await tabTo('klodser'); press('[data-blocks-chip=blaa]'); await sleep(80)
  await tap(at(2.5, 3, 2.5, 0.3))
  check('pieces: a colour cube repaints the roof', cells().split(' ').filter((k) => /^\d+,[23],\d+:blaa$/.test(k)).length >= 16, cells())
  await tabTo('underlag'); press('[data-blocks-special=water]'); await sleep(80)
  await tap(at(9, 0, 10)); await tap(at(10, 0, 10))
  check('pieces: two water tiles lie at y = −1', cells().includes('9,-1,10:') && cells().includes('10,-1,10:'), cells())
  // Owner 2026-11-29: with a paint piece in hand a plain DRAG still turns the view (no tiles); a HOLD then drag paints.
  press('[data-blocks-special=grass]'); await sleep(80)
  {
    const n0 = count(), p0 = at(4, 0, 4), s = at(6, 0, 6)
    ev('pointerdown', s.x, s.y); for (let k = 1; k <= 8; k++) { ev('pointermove', s.x + k * 12, s.y + k * 4); await sleep(16) }
    ev('pointerup', s.x + 96, s.y + 32); await sleep(300)
    const p1 = at(4, 0, 4)
    check('paint: a plain drag with grass turns + tilts the view, paints nothing', count() === n0 && Math.abs(p1.x - p0.x) + Math.abs(p1.y - p0.y) > 10, `${n0}→${count()}`)
    const a = at(2, 0, 7), b = at(6, 0, 7)
    ev('pointerdown', a.x, a.y); await sleep(600)
    for (let k = 1; k <= 12; k++) { ev('pointermove', a.x + (b.x - a.x) * k / 12, a.y + (b.y - a.y) * k / 12); await sleep(30) }
    ev('pointerup', b.x, b.y); await sleep(300)
    check('paint: hold then drag paints a row of grass', count() - n0 >= 4, `${n0}→${count()}`)
    press('[data-krea-control=undo]'); await sleep(200)
    check('paint: one undo takes the whole stroke', count() === n0, `${n0}→${count()}`)
    // Owner 2026-11-29: one tap of asfalt lays a 3-wide road; Gentag (redo) puts an undone piece back.
    await tabTo('trafik'); press('[data-blocks-special=asphalt]'); await sleep(80)
    await tap(at(4, 0, 9))
    check('road: one tap lays three asphalt cells', count() - n0 === 3, `${n0}→${count()}`)
    press('[data-krea-control=undo]'); await sleep(200)
    press('[data-krea-control=redo]'); await sleep(200)
    check('redo: Gentag puts the undone road back', count() - n0 === 3, `${n0}→${count()}`)
    press('[data-krea-control=undo]'); await sleep(200)
    check('redo: undo again leaves it as before', count() === n0, `${n0}→${count()}`)
    // Owner 2026-11-29: hold, drag and TURN without lifting - the road (and a lawn) follow round the corner.
    const lStroke = async (pts) => { const a0 = at(...pts[0]); ev('pointerdown', a0.x, a0.y); await sleep(600); for (let i = 1; i < pts.length; i++) { const p0 = at(...pts[i - 1]), p1 = at(...pts[i]); for (let k = 1; k <= 10; k++) { ev('pointermove', p0.x + (p1.x - p0.x) * k / 10, p0.y + (p1.y - p0.y) * k / 10); await sleep(25) } } const e = at(...pts[pts.length - 1]); ev('pointerup', e.x, e.y); await sleep(300) }
    const road = (x, z) => cells().split(' ').some((k) => k.startsWith(`${x},-1,${z}:`))
    await lStroke([[2, 0, 9], [7, 0, 9], [7, 0, 12]])
    check('road: one drag turns a corner (both legs laid)', road(5, 9) && road(7, 12), cells())
    press('[data-krea-control=undo]'); await sleep(200)
    check('road: the turning stroke is ONE undo', count() === n0, `${n0}→${count()}`)
    // The eraser takes a whole road piece per cell, and a held drag erases along the road (one undo).
    await lStroke([[2, 0, 9], [8, 0, 9]])
    const laid = count()
    press('[data-krea-control=eraser]'); await sleep(80)
    await tap(at(4, 0, 10))
    check('eraser: one tap takes a whole road piece (3 cells)', laid - count() === 3, `${laid}→${count()}`)
    await lStroke([[2, 0, 9], [8, 0, 9]])
    check('eraser: a held drag erases along the road', count() === n0, `${n0}→${count()}`)
    press('[data-krea-control=undo]'); await sleep(200)
    check('eraser: one undo brings the erased stretch back', laid - count() === 3, `${laid}→${count()}`)
    press('[data-krea-control=undo]'); await sleep(200); press('[data-krea-control=undo]'); await sleep(200)
    press('[data-krea-control=eraser]'); await sleep(80)
    check('eraser: back to the start', count() === n0, `${n0}→${count()}`)
    await tabTo('underlag'); press('[data-blocks-special=grass]'); await sleep(80)
    await lStroke([[2, 0, 9], [6, 0, 9], [6, 0, 12]])
    check('paint: a lawn follows the finger round a corner', road(4, 9) && road(6, 11), cells())
    press('[data-krea-control=undo]'); await sleep(200)
  }
  window.__blocks.roam?.(false) // fixed-cell taps below (drift-probe.js covers roaming)
  // Owner 2026-11-29: a duck DRIFTS on the pond - and is still tapped (turned) and erased where it is drawn.
  await tabTo('dyr'); press('[data-blocks-special=duck]'); await sleep(80)
  await tap(at(10, 0, 10))
  const duckF = () => (kinds().split(' ').find((k) => k.startsWith('10,0,10:duck')) ?? '').split(':')[2]
  const df = duckF()
  const fDrift = +host().querySelector('canvas').dataset.blocksFrames
  await sleep(3500)
  check('drift: the pond keeps drawing while a duck floats', +host().querySelector('canvas').dataset.blocksFrames - fDrift >= 30, +host().querySelector('canvas').dataset.blocksFrames - fDrift)
  await tap(at(10, 0, 10, 0.12))
  check('drift: a drifting duck is tapped and turns', df && duckF() && duckF() !== df, df + '→' + duckF())
  press('[data-krea-control=eraser]'); await sleep(80)
  await tap(at(10, 0, 10, 0.12))
  check('drift: the eraser takes the drifting duck', !kinds().includes(':duck:') && cells().includes('10,-1,10:'), kinds())
  press('[data-krea-control=eraser]'); await sleep(80)
  press('[data-blocks-special=cow]'); await sleep(80)
  await tap(at(9, 0, 10))
  check('pieces: a cow stands on the pond tile', kinds().includes('9,0,10:cow:'), kinds())
  const cowF = () => (kinds().split(' ').find((k) => k.startsWith('9,0,10:cow')) ?? '').split(':')[2]
  const cf = cowF()
  await tap(at(9, 0, 10, 0.5))
  check('pieces: tapping the cow with the cow turns it', cowF() && cowF() !== cf && (kinds().match(/:cow:/g) || []).length === 1, cf + '→' + cowF())
  press('[data-krea-control=eraser]'); await sleep(80)
  await tap(at(9, 0, 10, 0.5))
  await tap(at(9, 0, 10))
  // The pond stays lively a while after a touch (owner 2026-11-28)…
  const cvw = host().querySelector('canvas'); const w0 = +cvw.dataset.blocksFrames; await sleep(1200)
  check('pieces: the pond ripples keep moving after a touch', +cvw.dataset.blocksFrames - w0 >= 5, +cvw.dataset.blocksFrames - w0)
  // …then the last tile goes, so the rest checks below see a build with no water.
  check('pieces: the eraser takes the cow, then the tile under it', !kinds().includes(':cow:') && !cells().includes('9,-1,10:') && cells().includes('10,-1,10:'), cells())
  await tap(at(10, 0, 10))
  press('[data-krea-control=eraser]'); await sleep(80)
  // Context loss → same build; 0 frames at rest
  const cv = host().querySelector('canvas')
  const k0 = kinds(), ext = cv.getContext('webgl2').getExtension('WEBGL_lose_context')
  ext.loseContext(); await waitFor(() => host().getAttribute('data-blocks-lost') === '1', 3000)
  ext.restoreContext(); await waitFor(() => !host().getAttribute('data-blocks-lost'), 3000); await sleep(300)
  check('let: context loss → restored with the same build', kinds() === k0)
  const f0 = +cv.dataset.blocksFrames; await sleep(1500)
  check('let: 0 frames at rest', +cv.dataset.blocksFrames === f0, +cv.dataset.blocksFrames - f0)

  // ---------------- NORMAL: the open world ----------------
  window.__progress.setDifficulty({ global: 'normal' })
  await waitFor(() => window.__blocks && window.__blocks.size === 128 && host()?.querySelector('canvas[data-blocks-frames]'))
  await sleep(800)
  const W = 64
  await tabTo('klodser')
  press('[data-blocks-chip=roed]'); await sleep(80)
  await tap(at(W, 0, W))
  const p0 = at(W, 0, W)
  // Fingers placed by the screen's size (a phone in landscape is only ~390 px tall).
  const fy = innerHeight * 0.6, fx = innerWidth * 0.4, step = Math.min(20, innerWidth / 50)
  ev('pointerdown', fx, fy, 11); ev('pointerdown', fx + 100, fy, 12)
  for (let k = 1; k <= 10; k++) { ev('pointermove', fx - k * step, fy, 11); ev('pointermove', fx + 100 - k * step, fy, 12); await sleep(16) }
  ev('pointerup', fx - 10 * step, fy, 11); ev('pointerup', fx + 100 - 10 * step, fy, 12); await sleep(300)
  const p1 = at(W, 0, W)
  // 1:1 holds for the ground UNDER the fingers; a block at another depth moves more or less (perspective).
  const dx = p1.x - p0.x, slid = 10 * step
  check('normal: two fingers slide the ground with the fingers', dx < -0.6 * slid && dx > -1.7 * slid && Math.abs(p1.y - p0.y) < 0.3 * slid, Math.round(dx))
  const cn = count()
  await tap(at(W + 6, 0, W))
  check('normal: build after a pan', count() === cn + 1, count())
  // The wheel zooms (no buttons): rolling down moves the view out, so two squares six apart draw closer
  // (measured between them, not to the screen's middle — the view centres in the area the panel leaves).
  const cx = innerWidth / 2, cy = innerHeight / 2
  const gap = () => Math.hypot(at(W, 0, W).x - at(W + 6, 0, W).x, at(W, 0, W).y - at(W + 6, 0, W).y)
  const d0 = gap()
  for (let k = 0; k < 6; k++) { host().dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 60, clientX: cx, clientY: cy })); await sleep(30) }
  await sleep(200)
  const d1 = gap()
  check('normal: the wheel zooms out', d1 < d0 * 0.8, `${Math.round(d0)}→${Math.round(d1)}`)
  const before2 = count()
  await tap(at(127 + 3, 0, W))
  check('normal: a tap outside the build area bounces', count() === before2, count())
  const cv2 = host().querySelector('canvas'); const g0 = +cv2.dataset.blocksFrames; await sleep(1500)
  check('normal: 0 frames at rest', +cv2.dataset.blocksFrames === g0, +cv2.dataset.blocksFrames - g0)
  o.FAILED = fail
  return JSON.stringify(o)
})()
