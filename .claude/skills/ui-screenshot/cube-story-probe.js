// Plays Lær as somebody who has never seen it, in the page: the cube stays as it was held last, and only what is said, written or
// drawn is followed, after a moment. Everything that is said or written is noted with what is in sight just then (`window.__story`).
// Run by cube-story.mjs. __kind: 'follows' | 'idle' (never turns anything) | 'wrong' (every fifth turn another one) | 'finds' (does what is asked before the arrow comes).
// __seed, __from (step), __until (step: stops when it begins), __times (has done every step so often), __max ms.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s), btn = (n) => $(`[data-cube-control=${n}] button`)
  const until = async (f, ms) => { const t = performance.now(); while (performance.now() - t < ms) { const v = f(); if (v) return v; await wait(40) } return null }
  const at = '/src/components/math/cube/', kind = window.__kind ?? 'follows'
  const [m, hd, lg, k, l, dc, ar, sr] = await Promise.all(['cubeModel', 'cubeHold', 'learnGuide', 'scan/fakeCube', 'scan/cubePose', 'drawnChild', 'cubeArrow', 'seededRng'].map((f) => import(`${at}${f}.ts`)))
  const upright = innerHeight > innerWidth, W = upright ? 360 : 480, H = upright ? 480 : 360, lens = l.lensOf(W, H), rnd = sr.seededRng((window.__seed ?? 1) * 17 + 5)
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const g = cv.getContext('2d')
  const V = HTMLVideoElement.prototype
  let waiting = 0
  const draw = (cube, pose, room = {}) => {
    const v = $('[data-cube-camera] video'), t = performance.now()
    if (waiting && t - waiting < 1500) return
    waiting = 0
    if (v?.srcObject?.getVideoTracks && v.requestVideoFrameCallback) { waiting = t; v.requestVideoFrameCallback(() => { waiting = 0 }) }
    const back = sr.seededRng(7)
    let n = 0
    const px = k.fakeCube(cube, pose, lens, W, H, { random: () => (n++ < 63 ? back() : Math.random()), mark: true, ...room })
    for (let i = 3; i < px.data.length; i += 4) px.data[i] = 255
    g.putImageData(new ImageData(px.data, W, H), 0, 0)
  }
  navigator.mediaDevices.getUserMedia = async () => cv.captureStream(15)
  const go = async (p, ms) => { history.pushState({}, '', p); dispatchEvent(new PopStateEvent('popstate')); await wait(ms) }
  localStorage.setItem('bl-cube-camera', '1')
  let cube = m.turnAll(m.SOLVED, m.scrambleTurns(25, sr.seededRng(window.__seed ?? 1)))
  if (window.__from) for (const t of lg.planOf(cube)) { if (t.stage >= window.__from) break; cube = m.turnCube(cube, t.turn) }
  await go('/math?nogate=1', 700)
  if (window.__times) { const { cubeSession } = await import(performance.getEntriesByType('resource').find((e) => e.name.includes('/services/cubeSession.ts'))?.name ?? '/src/services/cubeSession.ts'); for (const id of ['blomst', 'kors', 'hjoerner', 'midte', 'gulkors', 'gulkanter', 'plads', 'sidste']) cubeSession.setTimes(id, window.__times) }
  const { gameDiary } = await import(performance.getEntriesByType('resource').find((e) => e.name.includes('/services/gameDiary.ts'))?.name ?? '/src/services/gameDiary.ts')
  const story = (window.__story = []), t0 = performance.now(), sec = () => +((performance.now() - t0) / 1000).toFixed(1)
  let pose = k.poseAt(8, 14, 0, [0.2, 0.1, 10.5]), turning = null, read = 0, was = ''
  const COLOUR = { U: 'hvid', R: 'rød', F: 'grøn', D: 'gul', L: 'orange', B: 'blå' }
  const facts = () => {
    const c = window.__cube, seen = Object.keys(COLOUR).map((f) => [f, ar.facingOf(pose, f)]).filter(([, v]) => v > 0.12).sort((a, b) => b[1] - a[1])
    const a = c?.asks, le = a?.lesson, next = c?.lesson.teacher.next
    // The person stands behind the cube: what points at the camera points away from them. Their eyes are a little above it.
    const hand = Object.keys(COLOUR).map((f) => { const n = l.turnBy(pose.r, m.NORMAL[f]); return [f, n[2] * 0.9 - n[1] * 0.45] }).filter(([, v]) => v > 0.25).sort((a, b) => b[1] - a[1])
    return { sees: seen.map(([f, v]) => `${COLOUR[f]} ${v.toFixed(1)}`).join(', '), hand: hand.map(([f]) => COLOUR[f]).join(', '), asked: a?.tips ? `hold ${le?.want?.up}${le?.want?.front ?? ''}` : a?.bring ? `bring ${a.bring}` : le && !le.arrow ? 'find' : a?.side && c.guide.rest.length ? `arrow ${c.guide.rest[0]} on ${a.side}, heads ${Math.round(a.heading ?? NaN)}` : '-', rung: le ? c.lesson.teacher.ladder.rung : '', stage: next?.stage, task: next?.task.kind, trick: next?.trick, turn: next?.turn, undo: next?.undo, left: c?.guide.rest.length, right: c?.guide.cube === cube }
  }
  const tell = (what, text) => story.push({ t: sec(), what, text, ...facts() })
  /** What is said and written, whenever it changes. */
  const listen = () => {
    const all = gameDiary.read() ?? []
    if (all.length < read) read = 0
    for (; read < all.length; read++) if (all[read].kind === 'says') tell('says', all[read].text); else if (all[read].kind === 'cube') tell('game', all[read].text.slice(0, 90))
    const card = $('[data-cube-card]')?.dataset.cubeCard, words = card ? `[${card}] ${$('[data-cube-card]').innerText.replace(/\s+/g, ' ')}` : $('[data-cube-camera] ~ [data-cube-words]')?.textContent ?? ''
    if (words !== was) { was = words; tell(card ? 'card' : 'writes', words) }
  }
  const beat = async () => { const s = [Math.sin(sec() * 1.7) * 1.5, Math.cos(sec() * 1.3) * 1.5]; draw(cube, dc.turnedAbout(dc.turnedAbout(pose, [1, 0, 0], s[0]), [0, 1, 0], s[1]), turning ? { turning } : {}); listen(); await wait(50) }
  const rest = async (ms) => { const till = performance.now() + ms; while (performance.now() < till) await beat() }
  await go('/math/terning?nogate=1', 900)
  if (!(await until(() => { draw(cube, pose); return $('[data-cube-camera] video')?.videoWidth }, 20000))) return 'no camera'
  // The sides, one after another, at a child's pace.
  const known = () => window.__cube?.guide.phase === 'turn' || $('[data-cube-card]')
  for (let i = 0; i < 24 && !known(); i++) { const [ax, ay] = [[0, 0], [0, 90], [0, 180], [0, -90], [90, 0], [-90, 0], [30, 40], [-30, 200]][i % 8]; pose = k.poseAt(ax + rnd() * 10 - 5, ay + rnd() * 10 - 5, 4, [0.2, 0, 10]); for (let n = 0; n < 34 && !known(); n++) await beat() }
  if (!known()) return 'never known'
  pose = k.poseAt(12, 20, 0, [0.2, 0.1, 10.5])
  let since = 0, last = '', turns = 0
  const make = async (turn) => {
    const q = m.turnQuarters(turn), degrees = q === 3 ? -90 : q * 90
    for (let i = 1; i <= 7; i++) { turning = { turn, degrees: (degrees * i) / 8 }; await beat() }
    turning = null
    cube = m.turnCube(cube, turn)
    turns++
    tell('child', `turns ${turn}`)
    // The hands settle anew now and then: a little lower, a little round.
    if (rnd() < 0.3) { pose = dc.turnedAbout(dc.turnedAbout(pose, [1, 0, 0], -8 - rnd() * 14), [0, 1, 0], rnd() * 40 - 20) }
  }
  while (performance.now() - t0 < (window.__max ?? 900000)) {
    await beat()
    if (btn('new') || m.isSolved(cube) && !window.__cube) break
    const c = window.__cube
    if (window.__until && (c?.lesson.teacher.learn.stage ?? 0) >= window.__until) break
    if ($('[data-cube-card]')) { if (btn('go')) { await rest(1500); tell('child', 'presses Videre'); btn('go')?.click(); await rest(200) } continue }
    if (!c || c.guide.phase !== 'turn') { if (c?.guide.phase === 'look') { const i = Math.floor(sec() / 1.8) % 6, [ax, ay] = [[0, 0], [0, 90], [0, 180], [0, -90], [90, 0], [-90, 0]][i]; pose = k.poseAt(ax + 4, ay + 4, 4, [0.2, 0, 10]) } continue }
    const a = c.asks, ring = !!$('[data-cube-ask=bring] [data-cube-real-arrow]') && a.bring, arrow = !!$('[data-cube-ask=row] [data-cube-real-arrow]') && !a.bring && (!a.lesson || a.lesson.arrow)
    const now = ring ? `ring ${a.bring}` : arrow ? `arrow ${c.guide.rest.length}` : `find ${c.guide.rest.length}`
    if (now !== last) { last = now; since = performance.now() }
    const for_ = performance.now() - since
    if (kind === 'idle') { if (ring && window.__holds) { /* below */ } else continue }
    if (ring && for_ > 900) {
      const axis = a.about ?? (() => { const n = l.turnBy(pose.r, m.NORMAL[a.bring]); return m.cross(n, [0, 0, -1]) })()
      pose = dc.turnedAbout(pose, axis, 3.6)
    } else if (arrow && for_ > 1300) { last = ''; const t = c.guide.rest[0]; await make(kind === 'wrong' && turns % 5 === 4 ? ({ D: 'R', R: 'D', L: 'U', U: 'L', F: 'D', B: 'D' })[t[0]] : t); await rest(500) }
    else if (kind === 'finds' && now.startsWith('find') && for_ > 3500 && !c.busy()) { last = ''; await make(c.guide.rest[0]); await rest(500) }
  }
  await rest(2500)
  tell('end', `${turns} turns, whole ${m.isSolved(cube)}`)
  return `${turns} turns in ${sec()} s, whole ${m.isSolved(cube)}`
})()
