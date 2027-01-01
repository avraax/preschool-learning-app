// Plays Lær as somebody who has never seen it, in the page: the cube stays as it was held last, and only what is said, written or
// drawn is followed, after a moment. Everything that is said or written is noted with what is in sight just then (`window.__story`).
// It holds the cube as the owner does: one side to the camera, never quite still, a little lower or a little round after a while.
// Every line is held against the cube in the hands as well (`window.__untrue`): what it names has to be on the screen, "op" has to go up.
// Run by cube-story.mjs. __kind: 'follows' | 'idle' (never turns anything) | 'wrong' (every fifth turn another one) | 'finds' (does what is asked before the arrow comes)
// | 'searches' (told of something to find, it turns the whole cube over, round and on its side to look for it, and only then follows).
// __seed, __from (step; __left: only so many turns of it), __until (step: stops when it begins), __times (has done every step so often), __max ms.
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
  if (window.__from) { const plan = lg.planOf(cube), left = window.__left ? plan.filter((t) => t.stage === window.__from).length - window.__left : 0; let n = 0; for (const t of plan) { if (t.stage > window.__from || t.stage === window.__from && n++ >= left) break; cube = m.turnCube(cube, t.turn) } }
  await go('/math?nogate=1', 700)
  if (window.__times) { const { cubeSession } = await import(performance.getEntriesByType('resource').find((e) => e.name.includes('/services/cubeSession.ts'))?.name ?? '/src/services/cubeSession.ts'); for (const id of ['blomst', 'kors', 'hjoerner', 'midte', 'gulkors', 'gulkanter', 'plads', 'sidste']) cubeSession.setTimes(id, window.__times) }
  const { gameDiary } = await import(performance.getEntriesByType('resource').find((e) => e.name.includes('/services/gameDiary.ts'))?.name ?? '/src/services/gameDiary.ts')
  const story = (window.__story = []), t0 = performance.now(), sec = () => +((performance.now() - t0) / 1000).toFixed(1)
  let pose = k.poseAt(8, 14, 0, [0.2, 0.1, 10.5]), turning = null, read = 0, was = '', other = 0
  const COLOUR = { U: 'hvid', R: 'rød', F: 'grøn', D: 'gul', L: 'orange', B: 'blå' }
  const facts = () => {
    const c = window.__cube, seen = Object.keys(COLOUR).map((f) => [f, ar.facingOf(pose, f)]).filter(([, v]) => v > 0.12).sort((a, b) => b[1] - a[1])
    const a = c?.asks, le = a?.lesson, next = c?.lesson.teacher.next
    // The person stands behind the cube: what points at the camera points away from them. Their eyes are a little above it.
    const hand = Object.keys(COLOUR).map((f) => { const n = l.turnBy(pose.r, m.NORMAL[f]); return [f, n[2] * 0.9 - n[1] * 0.45] }).filter(([, v]) => v > 0.25).sort((a, b) => b[1] - a[1])
    return { sees: seen.map(([f, v]) => `${COLOUR[f]} ${v.toFixed(1)}`).join(', '), hand: hand.map(([f]) => COLOUR[f]).join(', '), asked: a?.tips ? `hold ${le?.want?.up}${le?.want?.front ?? ''}` : a?.bring ? `bring ${a.bring}` : le && !le.arrow ? 'find' : a?.side && c.guide.rest.length ? `arrow ${c.guide.rest[0]} on ${a.side}, heads ${Math.round(a.heading ?? NaN)}` : '-', rung: le ? c.lesson.teacher.ladder.rung : '', stage: next?.stage, task: next?.task.kind, trick: next?.trick, turn: next?.turn, undo: next?.undo, left: c?.guide.rest.length, right: c?.guide.cube === cube }
  }
  const tell = (what, text) => story.push({ t: sec(), what, text, ...facts() })
  // ── Is it true? ──
  const untrue = (window.__untrue = []), wrong = (why, text) => { untrue.push({ t: sec(), why, text, ...facts() }); tell('UNTRUE', `${why}: ${text}`) }
  const NAMED = { hvide: 'U', røde: 'R', grønne: 'F', gule: 'D', orange: 'L', blå: 'B' }, isUp = (f) => l.turnBy(pose.r, m.NORMAL[f])[1] < -0.5
  const inFront = () => Object.keys(COLOUR).reduce((a, b) => (ar.facingOf(pose, b) > ar.facingOf(pose, a) ? b : a))
  /** Which way the part that turns goes on the screen, where it is nearest to the camera: worked out here, not asked of the game. */
  const goes = (turn) => { const n = l.turnBy(pose.r, m.NORMAL[turn[0]]).map((v) => (turn.endsWith("'") ? -v : v)), c = [0, 0, -1], v = m.cross(n, c).map((x) => -x); return Math.abs(v[1]) > Math.abs(v[0]) ? (v[1] < 0 ? 'op' : 'ned') : 'aside' }
  /** What a line names has so long to come into sight. The top is seen by whoever holds it. */
  let owed = null, said = ''
  const check = (text) => {
    const c = window.__cube, next = c?.lesson.teacher.next, up = next?.want.up, asks = c?.asks
    owed = null
    said = text
    if (!next || c.guide.phase !== 'turn' || $('[data-cube-card]')) { if (/fire hvide blade\./.test(text) && [28, 30, 32, 34].some((i) => cube[i] !== 'U')) wrong('not four petals', text); if (/^Løft/.test(text) && [1, 3, 4, 5, 7].some((i) => cube[i] !== 'U')) wrong('no cross underneath', text); return }
    const word = text.toLowerCase()
    if (['op', 'ned', 'hen', 'hjem'].includes(word)) { const way = goes(next.turn); if (word === 'op' || word === 'ned' ? way !== word : way !== 'aside') wrong(`it goes ${way}`, text); return }
    if (/^(Vis mig|Vend hele)/.test(text)) { if (!asks.tips && !asks.bring) wrong('nothing is shown for it', text); const f = NAMED[text.match(/den (\S+) midte, og hold/)?.[1]]; if (f && f === inFront() && isUp(up)) wrong('it is so already', text); return }
    const names = [...text.matchAll(/den (\S+)(?: og den (\S+))? midte/g)].flatMap((x) => [NAMED[x[1]], NAMED[x[2]]]).filter(Boolean)
    if (/øverst|toppen/i.test(text) && !isUp(up)) wrong(`${COLOUR[up]} is not on top`, text)
    if (/^Nu er der/.test(text)) { const f = names[0], s = { F: 25, R: 16, B: 52, L: 43 }[f]; if (cube[s] !== f || !['28', '32', '34', '30'].some((i) => cube[+i] === 'U')) wrong('it is not over it', text) }
    // What is pointed at is there: the white of an edge on the side in front, or under the cube and told so; or it is on the other side, and told so.
    const side = 'URFDLB'.indexOf(inFront()) * 9, edges = [1, 3, 5, 7]
    if (/^Her er en hvid kant/.test(text) && !edges.some((i) => cube[side + i] === 'U')) wrong('no white edge in front', text)
    if (/^Her i bunden sidder en hvid kant/.test(text) && !edges.some((i) => cube[i] === 'U')) wrong('no white edge at the bottom', text)
    if (/på den anden side/.test(text) && next.task.piece && m.findPiece(cube, next.task.piece).includes(inFront()) && next.task.kind !== 'corner') wrong('it is in front', text)
    if (names.length) owed = { text, names: new Set(names), till: performance.now() + 3500 }
  }
  const watch = () => {
    if (!owed) return
    for (const f of owed.names) if (ar.facingOf(pose, f) > 0.17 || isUp(f)) owed.names.delete(f)
    if (!owed.names.size) owed = null
    else if (performance.now() > owed.till) { const o = owed; owed = null; if ($('[data-cube-camera] ~ [data-cube-words]')?.textContent === o.text) wrong(`${[...o.names].map((f) => COLOUR[f])} is not to be seen`, o.text) }
  }
  /** Arrow, ring, arrow for one and the same turn; and nothing asked at all. */
  let drew = [], drewWhen = [], drewAt = null, bare = 0
  const flicker = () => {
    const c = window.__cube, a = c?.asks
    if (!c || c.guide.phase !== 'turn' || $('[data-cube-card]') || turning) { bare = 0; return }
    if (drewAt !== c.guide.rest) { drewAt = c.guide.rest; drew = []; drewWhen = [] }
    // Empty: it is there and draws nothing yet.
    const el = $('[data-cube-ask]:not([data-cube-ask=""])'), is = el ? (a.bring ? `ring to ${a.bring}` : `arrow on ${a.side}`) : $('[data-cube-dots], [data-cube-tick]') || $('[data-cube-layer]')?.innerHTML ? 'other' : ''
    if (is && is !== 'other' && is !== drew.at(-1)) { drew.push(is); drewWhen.push(sec()); if (drew.at(-3) === is) wrong('it went away and came back', drew.slice(-3).map((d, k) => `${d} ${drewWhen.slice(-3)[k]}`).join(', ')) }
  }
  /** What is said and written, whenever it changes. */
  const listen = () => {
    const all = gameDiary.read() ?? []
    if (all.length < read) read = 0
    for (; read < all.length; read++) if (all[read].kind === 'says') { tell('says', all[read].text); check(all[read].text) } else if (all[read].kind === 'cube') tell('game', all[read].text.slice(0, 90))
    const card = $('[data-cube-card]')?.dataset.cubeCard, words = card ? `[${card}] ${$('[data-cube-card]').innerText.replace(/\s+/g, ' ')}` : $('[data-cube-camera] ~ [data-cube-words]')?.textContent ?? ''
    if (words !== was) { was = words; tell(card ? 'card' : 'writes', words) }
    watch(); flicker()
    // The game believes in another cube than the one in the hands.
    const off = window.__cube?.guide.phase === 'turn' && !turning && window.__cube.guide.cube !== cube
    if (!off) other = 0
    else if (!other) other = performance.now()
    else if (performance.now() - other > 4000) { other = Infinity; wrong('a turn was not seen for 4 s', '') }
  }
  // Nobody holds still: between the turns it sinks slowly to another way of holding it, the same side in front.
  let sinks = null, still = false
  const sink = () => {
    const up = window.__cube?.guide.phase === 'turn' && window.__cube.lesson.teacher.next?.want.up
    if (!up || still || turning || !isUp(up)) return
    if (!sinks || performance.now() > sinks.until) sinks = { yaw: rnd() * 36 - 18, tip: 4 + rnd() * 28 - 14, until: performance.now() + 2500 + rnd() * 4500 }
    const s = hd.standOf(pose, { up, front: inFront() }), by = (from, to) => Math.max(-1, Math.min(1, (to - from) / 8)) * 0.7
    if (Math.abs(s.roll) > 60 || Math.abs(s.tip) > 60) return
    pose = dc.turnedAbout(dc.turnedAbout(pose, l.turnBy(pose.r, m.NORMAL[up]), -by(s.round, sinks.yaw)), [1, 0, 0], by(s.tip, sinks.tip))
  }
  const beat = async () => { sink(); const s = [Math.sin(sec() * 1.7) * 1.5, Math.cos(sec() * 1.3) * 1.5]; draw(cube, dc.turnedAbout(dc.turnedAbout(pose, [1, 0, 0], s[0]), [0, 1, 0], s[1]), turning ? { turning } : {}); listen(); await wait(50) }
  const rest = async (ms) => { const till = performance.now() + ms; while (performance.now() < till) await beat() }
  await go('/math/terning?nogate=1', 900)
  if (!(await until(() => { draw(cube, pose); return $('[data-cube-camera] video')?.videoWidth }, 20000))) return 'no camera'
  // The sides, one after another, at a child's pace.
  const known = () => window.__cube?.guide.phase === 'turn' || $('[data-cube-card]'), taken = () => window.__cube?.guide.scan.names.length ?? 0
  for (let i = 0; i < 24 && !known(); i++) { const [ax, ay] = [[0, 0], [0, 90], [0, 180], [0, -90], [90, 0], [-90, 0], [30, 40], [-30, 200]][i % 8]; pose = k.poseAt(ax + rnd() * 10 - 5, ay + rnd() * 10 - 5, 4, [0.2, 0, 10]); for (let n = 0, had = taken(); n < 34 && !known() && taken() === had; n++) await beat() }
  if (!known()) return 'never known'
  // Any side to the camera, any side on top: that is how a scan ends.
  pose = k.poseAt([0, 0, 88, -88][Math.floor(rnd() * 4)] + rnd() * 16 - 4, Math.floor(rnd() * 4) * 90 + rnd() * 24 - 12, 0, [0.2, 0.1, 10.5])
  let since = 0, last = '', turns = 0, looked = ''
  const make = async (turn) => {
    const q = m.turnQuarters(turn), degrees = q === 3 ? -90 : q * 90
    for (let i = 1; i <= 7; i++) { turning = { turn, degrees: (degrees * i) / 8 }; await beat() }
    turning = null
    cube = m.turnCube(cube, turn)
    turns++
    tell('child', `turns ${turn}`)
  }
  let sought = null
  const search = async () => {
    tell('child', 'looks for it, over and under')
    still = true
    for (let n = 3 + Math.floor(rnd() * 3); n > 0; n--) {
      const axis = [[1, 0, 0], [0, 1, 0], [0, 0, 1]][Math.floor(rnd() * 3)].map((v) => v + rnd() * 0.3 - 0.15), by = rnd() < 0.5 ? 6 : -6
      for (let i = 0; i < 15; i++) { pose = dc.turnedAbout(pose, axis, by); await beat() }
      await rest(400 + rnd() * 1200)
    }
    still = false
    drew = [] // the ring goes with the cube, and that was all over the place
    drewWhen = []
    tell('child', 'has looked')
  }
  while (performance.now() - t0 < (window.__max ?? 900000)) {
    await beat()
    if (btn('new') || m.isSolved(cube) && !window.__cube) break
    const c = window.__cube
    if (window.__until && (c?.lesson.teacher.learn.stage ?? 0) >= window.__until) break
    if ($('[data-cube-card]')) {
      // "Løft terningen op, og kig under den.": and so it does, for two seconds, and turns it back.
      const under = $('[data-cube-card]').dataset.cubeCard
      if (under !== looked && /kig under/.test($('[data-cube-card]').innerText)) {
        looked = under
        await rest(1500)
        tell('child', 'looks under it')
        const x = [1, 0, 0]
        for (let i = 0; i < 24; i++) { pose = dc.turnedAbout(pose, x, 5); await beat() }
        await rest(2000)
        for (let i = 0; i < 24; i++) { pose = dc.turnedAbout(pose, x, -5); await beat() }
      }
      if (btn('go')) { await rest(1500); tell('child', 'presses Videre'); btn('go')?.click(); await rest(200) } continue }
    if (!c || c.guide.phase !== 'turn') { if (c?.guide.phase === 'look') { const i = Math.floor(sec() / 1.8) % 6, [ax, ay] = [[0, 0], [0, 90], [0, 180], [0, -90], [90, 0], [-90, 0]][i]; pose = k.poseAt(ax + 4, ay + 4, 4, [0.2, 0, 10]) } continue }
    const a = c.asks, ring = !!$('[data-cube-ask=bring] [data-cube-real-arrow]') && a.bring, arrow = !!$('[data-cube-ask=row] [data-cube-real-arrow], [data-cube-ask=round] [data-cube-real-arrow]') && !a.bring && (!a.lesson || a.lesson.arrow)
    const now = ring ? `ring ${a.bring}` : arrow ? `arrow ${c.guide.rest.length}` : `find ${c.guide.rest.length}`
    still = ring
    if (now !== last) { last = now; since = performance.now() }
    const for_ = performance.now() - since
    if (kind === 'searches' && !ring && c.lesson.teacher.next.task !== sought && /^(Find|Her|Kig|Der|Et|En|Hj|Ne|Se)/.test(said)) { sought = c.lesson.teacher.next.task; await rest(700); await search(); last = ''; continue }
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
