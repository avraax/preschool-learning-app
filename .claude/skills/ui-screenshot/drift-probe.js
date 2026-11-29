// Byggeklodser FLOATERS sweep (owner 2026-11-29: "be thorough in testing this in all its variations and
// combinations"). Rung 1 `cdp.mjs --webgl`; rung 2 `webkit.mjs`, also with `--reduced-motion` (the still
// path: every floater must then stay put, and everything else still works).
//
//   node .claude/skills/ui-screenshot/cdp.mjs --webgl --url "http://localhost:5173/krea/klodser?nogate=1" \
//     --w 1366 --h 1024 --wait-for "canvas[data-blocks-frames]" --timeout 180000 --settle 800 \
//     --eval "$(cat .claude/skills/ui-screenshot/drift-probe.js)"
//
// Builds a pond with every floater in every situation - open water, a one-tile pond, two side by side, at the
// bank, beside the bridge, beside a cow - samples where each is DRAWN (`__blocks.drift`) for seconds, then
// taps, turns, moves (water→water, water→land), erases, undoes and redoes them, aiming like a child at each
// piece's VISIBLE body as drawn now (`__blocks.aim`: the point nearest its middle that really hits it). Every piece has its own column, so none stands in
// front of another from the camera. `FAILED: []` when all holds.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const o = {}, fail = []
  const check = (name, ok, detail) => { o[name] = ok ? 'ok' : `FAIL ${detail ?? ''}`; if (!ok) fail.push(name) }
  const t0 = Date.now()
  while (!window.__blocks && Date.now() - t0 < 15000) await sleep(100)
  const host = () => document.querySelector('[data-blocks-stage]')
  const st = () => document.querySelector('[data-krea-stage]')
  const kinds = () => st()?.dataset.blocksKinds ?? ''
  const cells = () => st()?.dataset.blocksCells ?? ''
  const press = (sel) => { const el = document.querySelector(sel); el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', button: 0, pointerId: 9 })); el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse', button: 0, pointerId: 9 })); el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })) }
  const ev = (t, x, y, id = 5) => host().dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id === 5, button: 0, clientX: x, clientY: y }))
  const tap = async (q) => { ev('pointerdown', q.x, q.y); ev('pointerup', q.x, q.y); await sleep(160) }
  const O = window.__blocks.size > 20 ? Math.floor(window.__blocks.size / 2) - 8 : 0
  const at = (x, y, z, fy = 0) => window.__blocks.project(x + O, y, z + O, fy)
  const aimMiss = []
  const aim = (x, z) => { const q = window.__blocks.aim(x + O, 0, z + O); if (!q) aimMiss.push(`${x},${z}`); return q ?? at(x, 0, z, 0.2) }
  const drift = (x, z) => window.__blocks.drift(x + O, 0, z + O)
  const K = (x, z) => kinds().split(' ').find((k) => k.startsWith(`${x + O},0,${z + O}:`)) ?? ''
  const hasTile = (x, z) => cells().split(' ').some((k) => k.startsWith(`${x + O},-1,${z + O}:`))
  const tabTo = async (t) => { press(`[data-blocks-tab-button=${t}]`); await sleep(120) }
  const stroke = async (pts) => { const a = at(...pts[0]); ev('pointerdown', a.x, a.y); await sleep(600); for (let i = 1; i < pts.length; i++) { const p0 = at(...pts[i - 1]), p1 = at(...pts[i]); for (let k = 1; k <= 10; k++) { ev('pointermove', p0.x + (p1.x - p0.x) * k / 10, p0.y + (p1.y - p0.y) * k / 10); await sleep(20) } } const e = at(...pts[pts.length - 1]); ev('pointerup', e.x, e.y); await sleep(300) }
  const holdMove = async (a, to) => { ev('pointerdown', a.x, a.y); await sleep(650); const b = at(...to); for (let k = 1; k <= 12; k++) { ev('pointermove', a.x + (b.x - a.x) * k / 12, a.y + (b.y - a.y) * k / 12); await sleep(30) } ev('pointerup', b.x, b.y); await sleep(400) }
  const put = async (tab, kind, x, z) => { await tabTo(tab); press(`[data-blocks-special=${kind}]`); await sleep(70); await tap(at(x, 0, z)) }
  const NEAR = 0.05 + 1e-6
  // Roaming off for the fixed-cell checks; its own section turns it on near the end.
  window.__blocks.roam(false)

  // ---- the pond: x 2..12, z 2..6; a one-tile pond at (15,4); a bridge over (8,2) and (8,3)
  await tabTo('underlag'); press('[data-blocks-special=water]'); await sleep(80)
  for (let z = 2; z <= 6; z++) await stroke([[2, 0, z], [12, 0, z]])
  await tap(at(15, 0, 4))
  await tabTo('trafik'); press('[data-blocks-special=bridge]'); await sleep(80)
  await tap(at(8, 0, 2)); await tap(at(8, 0, 3))
  check('setup: the pond and the bridge', hasTile(2, 2) && hasTile(12, 6) && hasTile(15, 4) && kinds().includes(`${8 + O},-1,${2 + O}:bridge`), kinds().slice(0, 200))

  // ---- every floater, in every situation - one column each
  const spots = [
    ['dyr', 'duck', 3, 4, 'open water'],
    ['trafik', 'boat', 5, 3, 'open water'],
    ['dyr', 'fish', 12, 4, 'at the east bank'],
    ['dyr', 'frog', 2, 6, 'in the corner'],
    ['dyr', 'duck', 15, 4, 'a one-tile pond'],
    ['dyr', 'duck', 9, 2, 'beside the bridge'],
    ['dyr', 'duck', 10, 6, 'pair west'],
    ['dyr', 'duck', 11, 6, 'pair east'],
    ['dyr', 'cow', 7, 4, 'a cow standing in the pond'],
    ['dyr', 'duck', 6, 4, 'beside the cow'],
    ['folk', 'man', 8, 3, 'a man on the bridge'],
  ]
  for (const [tab, k, x, z] of spots) await put(tab, k, x, z)
  for (const [, k, x, z, why] of spots) check(`setup: ${k} (${why})`, K(x, z).includes(`:${k}:`), K(x, z) || kinds())
  await sleep(2600) // all settled

  // Sample the drawn positions for 8 s.
  const S = {}
  const keys = spots.map(([, k, x, z]) => [k, x, z])
  for (const [, x, z] of keys) S[`${x},${z}`] = { maxR: 0, minX: 9, maxX: -9, minZ: 9, maxZ: -9, any: false, nulls: 0, speed: 0, prev: null, prevT: 0 }
  let minPair = 9
  for (let n = 0; n < 50; n++) {
    for (const [, x, z] of keys) {
      const d = drift(x, z), s = S[`${x},${z}`]
      if (!d) { s.nulls++; continue }
      s.any = true
      s.maxR = Math.max(s.maxR, Math.hypot(d.dx, d.dz))
      s.minX = Math.min(s.minX, d.dx); s.maxX = Math.max(s.maxX, d.dx); s.minZ = Math.min(s.minZ, d.dz); s.maxZ = Math.max(s.maxZ, d.dz)
      const now = performance.now()
      if (s.prev) s.speed = Math.max(s.speed, Math.hypot(d.dx - s.prev.dx, d.dz - s.prev.dz) / ((now - s.prevT) / 1000))
      s.prev = d
      s.prevT = now
    }
    const a = drift(10, 6), b = drift(11, 6)
    if (a && b) minPair = Math.min(minPair, Math.hypot(1 + b.dx - a.dx, b.dz - a.dz))
    await sleep(160)
  }
  const s = (x, z) => S[`${x},${z}`]
  const r3 = (v) => Math.round(v * 1000) / 1000
  const showS = (x, z) => JSON.stringify({ maxR: r3(s(x, z).maxR), x: [r3(s(x, z).minX), r3(s(x, z).maxX)], z: [r3(s(x, z).minZ), r3(s(x, z).maxZ)], nulls: s(x, z).nulls })
  // Reach is per direction (0.2 / 0.18 each way): even at a corner of its patch the piece stays in its cell.
  const within = (v, r) => Math.max(-v.minX, v.maxX, -v.minZ, v.maxZ) <= r + 1e-6
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduced) {
    for (const [k, x, z] of keys) if (s(x, z).any) check(`reduced motion: the ${k} at ${x},${z} stays still`, s(x, z).maxR < 1e-6, showS(x, z))
  } else {
    check('drift: the duck in open water wanders', s(3, 4).maxR > 0.08 && within(s(3, 4), 0.2), showS(3, 4))
    check('drift: the boat wanders', s(5, 3).maxR > 0.06 && within(s(5, 3), 0.18), showS(5, 3))
    check('drift: the fish circles - never past the east bank', s(12, 4).maxR > 0.03 && s(12, 4).maxX <= NEAR, showS(12, 4))
    check('drift: the frog only bobs (stays on its spot)', s(2, 6).any && s(2, 6).maxR < 1e-6, showS(2, 6))
    check('drift: in a one-tile pond the duck stays inside it', s(15, 4).any && within(s(15, 4), NEAR), showS(15, 4))
    check('drift: beside the bridge it never reaches under it', s(9, 2).minX >= -NEAR, showS(9, 2))
    check('drift: two ducks side by side never meet', s(10, 6).maxX <= NEAR && s(11, 6).minX >= -NEAR && minPair >= 0.9, `${showS(10, 6)} ${showS(11, 6)} min ${r3(minPair)}`)
    check('drift: beside the cow it keeps off the cow', s(6, 4).maxX <= NEAR, showS(6, 4))
    check('drift: slow - never faster than 0.2 cells a second', Object.values(S).every((v) => v.speed < 0.2), JSON.stringify(Object.fromEntries(Object.entries(S).map(([k, v]) => [k, r3(v.speed)]))))
  }
  check('drift: the cow in the pond and the man on the bridge are no floaters', s(7, 4).nulls === 50 && s(8, 3).nulls === 50, `${s(7, 4).nulls} ${s(8, 3).nulls}`)

  // ---- tapping each floater where it is DRAWN: the same piece turns it
  for (const [tab, k, x, z] of [['dyr', 'duck', 3, 4], ['trafik', 'boat', 5, 3], ['dyr', 'fish', 12, 4], ['dyr', 'frog', 2, 6]]) {
    await tabTo(tab); press(`[data-blocks-special=${k}]`); await sleep(70)
    const f0 = K(x, z).split(':')[2]
    await tap(aim(x, z))
    const f1 = K(x, z).split(':')[2]
    check(`tap: the ${k} turns where it is drawn`, f0 && f1 && f0 !== f1, `${f0}→${f1}`)
  }

  // ---- moving: water → water (eases in, no jump), water → land (stops floating), undo / redo. Two cells:
  // a held piece follows the finger only past TAP_SLOP (24 px) - one cell on a phone is ~25 px.
  await tabTo('dyr'); press('[data-blocks-special=duck]'); await sleep(70)
  await holdMove(aim(3, 4), [5, 0, 5])
  check('move: the duck moves to another water cell', K(5, 5).includes(':duck:') && !K(3, 4), `${K(3, 4)} | ${K(5, 5)}`)
  const just = drift(5, 5)
  // 0.4 s after the drop it has barely started (a jump would show up to ~0.28).
  check('move: right after the drop it rests (eases in - no jump)', just && Math.hypot(just.dx, just.dz) < 0.06, JSON.stringify(just))
  await sleep(2600)
  let moved = 0
  for (let n = 0; n < 15; n++) { const d = drift(5, 5); if (d) moved = Math.max(moved, Math.hypot(d.dx, d.dz)); await sleep(150) }
  check('move: ...and then drifts again', reduced ? moved < 1e-6 : moved > 0.03, r3(moved))
  await holdMove(aim(5, 5), [5, 0, 9])
  check('move: onto land it stands (no floater)', K(5, 9).includes(':duck:') && drift(5, 9) === null, `${K(5, 9)} ${JSON.stringify(drift(5, 9))}`)
  press('[data-krea-control=undo]'); await sleep(300)
  check('undo: back in the water it is a floater again', K(5, 5).includes(':duck:') && drift(5, 5) !== null, K(5, 5))
  press('[data-krea-control=redo]'); await sleep(300)
  check('redo: on land again', K(5, 9).includes(':duck:') && drift(5, 9) === null, K(5, 9))
  press('[data-krea-control=undo]'); await sleep(2700)

  // ---- the eraser takes each floater where it is drawn (the water stays), undo brings it back
  press('[data-krea-control=eraser]'); await sleep(80)
  for (const [k, x, z] of [['duck', 5, 5], ['boat', 5, 3], ['fish', 12, 4], ['frog', 2, 6], ['duck', 15, 4]]) {
    await tap(aim(x, z))
    check(`erase: the ${k} at ${x},${z} goes, its water stays`, !K(x, z) && hasTile(x, z), `${K(x, z)} tile ${hasTile(x, z)}`)
  }
  press('[data-krea-control=undo]'); await sleep(300)
  check('undo: the erased duck comes back, floating', K(15, 4).includes(':duck:') && drift(15, 4) !== null, K(15, 4))

  // ---- the water goes from under a floater (the eraser on its bare corner): it then stands on the ground
  await sleep(2600)
  await tap(window.__blocks.project(15 + O + 0.44, 0, 4 + O + 0.44, 0))
  const gone = !hasTile(15, 4)
  check('erase: the water under a duck can go - the duck then stands, no floater', gone && K(15, 4).includes(':duck:') && drift(15, 4) === null, `tile gone ${gone} ${K(15, 4)} ${JSON.stringify(drift(15, 4))}`)
  press('[data-krea-control=eraser]'); await sleep(80)

  // ---- ROAMING (owner 2026-11-29: "float in the entire floatable area"): the ducks left in the pond swim
  // from cell to cell - their homes follow - smoothly, only over free open water; then the WHOLE history
  // undoes to an empty plate and redoes back exactly (the rewritten history stays true).
  const ducks = () => kinds().split(' ').filter((k) => k.includes(':duck:')).map((k) => k.split(':')[0])
  const water = new Set(kinds().split(' ').filter((k) => k.includes(':water:')).map((k) => k.split(':')[0].replace(',-1,', ',')))
  const bridges = new Set(kinds().split(' ').filter((k) => k.includes(':bridge:')).map((k) => k.split(':')[0].replace(',-1,', ',')))
  const onWater = () => ducks().filter((c) => c.split(',')[1] === '0')
  const before0 = ducks()
  const start = onWater().filter((c) => water.has(c.replace(',0,', ',')))
  // Follow the first duck on screen while it swims: its drawn point must never jump.
  const [fx, , fz] = start[0].split(',').map(Number)
  let prev = window.__blocks.aim(fx, 0, fz), jump = 0
  window.__blocks.roam(true, true)
  for (let n = 0; n < 60; n++) {
    await sleep(100)
    const pts = ducks().map((c) => { const [x, y, z] = c.split(',').map(Number); return window.__blocks.aim(x, y, z) }).filter(Boolean)
    if (!prev || !pts.length) continue
    const near = pts.reduce((b, q) => (Math.hypot(q.x - prev.x, q.y - prev.y) < Math.hypot(b.x - prev.x, b.y - prev.y) ? q : b))
    jump = Math.max(jump, Math.hypot(near.x - prev.x, near.y - prev.y))
    prev = near
  }
  window.__blocks.roam(false)
  await sleep(4000) // let swims under way land
  const end = ducks()
  const movedN = start.filter((c) => !end.includes(c)).length
  // Reduced motion: nobody swims (and nobody drifts).
  check(reduced ? 'roam: with reduced motion nobody swims' : 'roam: the ducks swim to other cells (their homes follow)', reduced ? movedN === 0 : movedN >= Math.min(2, start.length), `${start.join(' ')} -> ${end.join(' ')}`)
  const arrived = end.filter((c) => !start.includes(c) && !before0.includes(c))
  check('roam: only ever onto open water - never land or the bridge', arrived.every((c) => water.has(c.replace(',0,', ',')) && !bridges.has(c.replace(',0,', ','))), arrived.join(' '))
  check('roam: never two in one cell', new Set(end).size === end.length, end.join(' '))
  check('roam: smooth - the drawn duck never jumps (px per 0.1 s)', jump < 25, Math.round(jump))
  // While the child HOLDS a piece (moving it), nobody swims: the world holds still under the finger.
  if (!reduced) {
    const held = ducks().filter((c) => c.split(',')[1] === '0' && water.has(c.replace(',0,', ',')))[0]
    const [hx, hy, hz] = held.split(',').map(Number)
    const hp = window.__blocks.aim(hx, hy, hz)
    ev('pointerdown', hp.x, hp.y); await sleep(700) // the hold has taken: the duck is lifted
    const snapshot = ducks().join(' ')
    window.__blocks.roam(true, true)
    await sleep(3000)
    const during = ducks().join(' ')
    ev('pointerup', hp.x, hp.y); await sleep(300)
    window.__blocks.roam(false)
    await sleep(4000)
    check('roam: nobody swims while a piece is held', during === snapshot, `${snapshot} -> ${during}`)
  }
  // Undo everything: an empty plate. Redo everything: exactly back.
  const before = kinds()
  let guard = 0
  while (!document.querySelector('[data-krea-control=undo]')?.disabled && guard++ < 400) { press('[data-krea-control=undo]'); await sleep(25) }
  await sleep(300)
  check('roam: the whole history undoes to an empty plate', kinds() === '' , kinds().slice(0, 200))
  guard = 0
  while (!document.querySelector('[data-krea-control=redo]')?.disabled && guard++ < 400) { press('[data-krea-control=redo]'); await sleep(25) }
  await sleep(300)
  check('roam: ...and redoes back exactly', kinds() === before, `${kinds().length} vs ${before.length}`)

  // ---- frames: the pond with floaters keeps drawing (software GL here is slow; 20 fps is only the cap)
  const cv = host().querySelector('canvas'); const f0 = +cv.dataset.blocksFrames; await sleep(1500)
  check('frames: the pond with floaters keeps drawing', +cv.dataset.blocksFrames - f0 >= 5, +cv.dataset.blocksFrames - f0)
  check('aim: every piece aimed at was a drawn model', !aimMiss.length, aimMiss.join(' '))
  return { reduced, FAILED: fail, ...o }
})().catch((e) => ({ FAILED: ['probe threw'], error: String(e), stack: String(e.stack).slice(0, 400) }))
