// Professorterning with a DRAWN picture as the camera, so it runs in WebKit too (rung 2). Turns a cube round until the
// game knows it, then does what the game asks, quarter by quarter, held tilted, until the cube is whole.
//   window.__press = 1: presses the switch, "Hør igen" and the voice at random all the way.
// On /math?nogate=1. `window.__max` ms for the way home (45000).
//   window.__wrong: first makes two turns nobody asked for. window.__mess: then five more while the camera sees nothing.
//   window.__leave | __flip | __break = n: after three turns another app for a while | the iPad turned | n pictures that throw. window.__far = n: held n times as far away as usual (20 cm), and it does not come nearer. window.__cut = n: the first n openings are cut short. window.__freeze = 'soft' | 'hard': see below. window.__cover: something lies over it for two seconds.
//   window.__stop: 'gate' (before an adult said yes) | a number of sides | 'row' | 'front' (held straight, the turn in front: another side is asked for) | 'bring' (the turn on the child's side)
//     | 'look' (`__mess`: at the second look) | 'empty' (nobody there) | 'gone' (nobody there any more) | 'tick' (a turn is
//     seen)
//   Without window.__learn it changes to Løs first. window.__learn: Lær, held as it is asked to be; every step's card, "Videre", until the cube is whole.
//   window.__times = n: a child who has done every step so often. __stop = 'help': presses "Hør igen" under the card and three times after.
//   window.__seed = n: another mixed cube (3: all eight steps). window.__from = 1-8: with a cube that has come so far. window.__change = n: after n turns to Løs, and six turns later back.
//   window.__stop, in Lær: 'begin' (the step's card) | 'hold' (another side in front: how it is to be held) | 'find' | 'dot' | 'rhyme' | 'arrow' | 'broke' | 'done' (the step's card with its buttons): stands still there for a picture | 'said' (the words after a wrong turn, `__quiet`: with the voice off).
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s), btn = (n) => $(`[data-cube-control=${n}] button`)
  const until = async (f, ms) => { const t = performance.now(); while (performance.now() - t < ms) { const v = f(); if (v) return v; await wait(40) } return null }
  const at = '/src/components/math/cube/', m = await import(`${at}cubeModel.ts`), hd = await import(`${at}cubeHold.ts`), lg = await import(`${at}learnGuide.ts`), k = await import(`${at}scan/fakeCube.ts`), l = await import(`${at}scan/cubePose.ts`)
  const far = window.__far ?? 1, fine = far > 1 ? 2 : 1
  let upright = innerHeight > innerWidth, W = (upright ? 240 : 320) * fine, H = (upright ? 320 : 240) * fine, lens = l.lensOf(W, H)
  // `__flip`: the iPad is turned after three turns (the picture's shape changes; the page's own does not).
  const flips = new Set(), media = window.matchMedia.bind(window)
  if (window.__flip) window.matchMedia = (q) => (/^\(orientation: portrait\)$/.test(q) ? { media: q, get matches() { return upright }, addEventListener: (_, f) => flips.add(f), removeEventListener: (_, f) => flips.delete(f), addListener: (f) => flips.add(f), removeListener: (f) => flips.delete(f) } : media(q))
  const stop = window.__stop
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const g = cv.getContext('2d')
  const draw = (cube, pose, empty = false) => { if (!shown()) return; const px = k.fakeCube(cube, { r: pose.r, t: pose.t.map((v) => v * far) }, lens, W, H, { random: Math.random, mark: true, empty }); for (let i = 3; i < px.data.length; i += 4) px.data[i] = 255; g.putImageData(new ImageData(px.data, W, H), 0, 0) }
  // A big page in headless Chrome shows a stream slower than it is drawn, and the pictures queue up (14 s once): the next
  // one is drawn when the last one has been shown.
  let waiting = 0
  // `__freeze`: 'soft' | 'hard': after three turns the picture stands still, until the video is told to go on | the camera is opened again.
  let frozen = false
  const shown = () => {
    if (frozen) return false
    const v = $('[data-cube-camera] video'), t = performance.now()
    if (waiting && t - waiting < 1500) return false
    waiting = 0
    if (v?.srcObject?.getVideoTracks && v.requestVideoFrameCallback) { waiting = t; v.requestVideoFrameCallback(() => { waiting = 0 }) }
    return true
  }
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
    // Nothing plays in the video itself: the drawing stands behind it, so a picture shows what a child sees.
    setInterval(() => { const v = $('[data-cube-camera] video'); if (v && cv.parentElement !== v.parentElement) { Object.assign(cv.style, { position: 'absolute', inset: 0, width: '100%', height: '100%' }); v.after(cv) } }, 200)
  }
  if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: {} })
  const V0 = HTMLVideoElement.prototype, play0 = V0.play
  V0.play = function () { if (window.__freeze !== 'hard') frozen = false; return frozen ? Promise.resolve() : play0.call(this) }
  const streams = []
  navigator.mediaDevices.getUserMedia = async () => { frozen = false; if (window.__cut > 0) { window.__cut--; throw new DOMException('cut short', 'AbortError') } const s = cv.captureStream(15); streams.push(s); return s }
  const go = async (p, ms) => { history.pushState({}, '', p); dispatchEvent(new PopStateEvent('popstate')); await wait(ms) }
  const enter = async () => { await go('/math?nogate=1', 700); await go('/math/terning?nogate=1', 900) }
  if (stop === 'gate') { localStorage.removeItem('bl-cube-camera'); await enter(); await until(() => btn('camera'), 6000); await wait(1200); return JSON.stringify({ asks: !!$('[data-cube-consent=yes]'), video: !!$('[data-cube-camera] video') }) }
  localStorage.setItem('bl-cube-camera', '1')
  let cube = m.turnAll(m.SOLVED, ['R', 'U', "F'", 'L2', 'D', 'B', "R'", 'U2', 'F', "L'", 'D2', 'B', ...(window.__learn ? ['R2', "U'", 'F', 'L', "D'"] : [])])
  if (window.__seed) cube = m.turnAll(m.SOLVED, m.scrambleTurns(25, (await import(`${at}seededRng.ts`)).seededRng(window.__seed)))
  if (window.__from) for (const t of lg.planOf(cube)) { if (t.stage >= window.__from) break; cube = m.turnCube(cube, t.turn) }
  draw(cube, k.poseAt(0, 0, 0, [0, 0, 10]))
  if (window.__times) { /* The very copy the app has: after an edit Vite adds a stamp, and another copy knows no child. */ const { cubeSession } = await import(performance.getEntriesByType('resource').find((e) => e.name.includes('/services/cubeSession.ts'))?.name ?? '/src/services/cubeSession.ts'); if (!cubeSession.profileId) return JSON.stringify({ stuck: 'no child' }); for (const id of ['blomst', 'kors', 'hjoerner', 'midte', 'gulkors', 'gulkanter', 'plads', 'sidste']) cubeSession.setTimes(id, window.__times) }
  await enter()
  // A stream that is opened again gives its first picture when something is drawn.
  if (!(await until(() => { draw(cube, k.poseAt(0, 0, 0, [0, 0, 10])); return $('[data-cube-camera] video')?.videoWidth }, 20000))) return JSON.stringify({ stuck: 'no camera', path: location.pathname, seen: document.body.innerText.slice(0, 80), controls: [...document.querySelectorAll('[data-cube-control]')].map((e) => e.dataset.cubeControl) })
  if (!window.__learn) { const other = $('[data-cube-to=solve]'); if (other) { other.click(); await wait(300) } }
  const live = () => $('[data-cube-live]')?.dataset, next = () => (live()?.cubeLive === 'turn' ? live().cubeNext : null)
  const count = () => +($('[data-cube-count]')?.dataset.cubeCount ?? -1)
  let now = cube, n = 0
  const show = async (done) => {
    // Twice round: a picture that comes late makes it go on too soon, and then the game asks for that side.
    const round = [[0, 0], [90, 0], [0, 90], [0, 180], [0, -90], [-90, 0], [30, 40]], from = performance.now(), log = []
    out.shown = log
    for (const [ax, ay] of [...round, ...round]) {
      const t = performance.now()
      const had = +($('[data-cube-taken]')?.dataset.cubeTaken ?? 9)
      if (await until(() => { draw(now, k.poseAt(ax + Math.random() * 10 - 5, ay + Math.random() * 10 - 5, 8, [0.3, 0, 10])); return done() || +($('[data-cube-taken]')?.dataset.cubeTaken ?? 9) > had }, 9000) && done()) return true
      log.push(`${ax},${ay} ${((t - from) / 1000).toFixed(1)}+${((performance.now() - t) / 1000).toFixed(1)} ${had}>${$('[data-cube-taken]')?.dataset.cubeTaken}`)
      if (had + 1 === stop) return false
    }
    return !!(await until(done, 9000))
  }
  const nobody = async () => { const till = performance.now() + (window.__gone ?? 3600); while (performance.now() < till) { draw(now, k.poseAt(0, 0, 0, [0, 0, 10]), true); await wait(60) } setInterval(() => draw(now, k.poseAt(0, 0, 0, [0, 0, 10]), true), 90); return JSON.stringify({ ...out, here: !!$('[data-cube-here]'), words: $('[data-cube-words]')?.textContent }) }
  if (stop === 'empty') return nobody()
  const begun = performance.now()
  if (!(await show(next))) return JSON.stringify({ ...out, taken: $('[data-cube-taken]')?.dataset.cubeTaken, grid: !!$('[data-cube-grid]') })
  out.scan = ((performance.now() - begun) / 1000).toFixed(1); out.right = live().cubeState === cube; out.turns = count()
  const straight = { F: [0, 0], R: [0, 90], B: [0, 180], L: [0, -90], U: [90, 0], D: [-90, 0] }
  // As people hold one up: a side straight to the camera. Any front will do: the one of the ring, and that stays the one.
  let front = 'F'
  const asWanted = (want, i, loose = 1) => { const { bring } = window.__cube?.asks ?? {}; front = want[1] ?? ('FRBL'.includes(bring ?? '-') ? bring : front); const p = hd.poseOf({ up: want[0], front, aside: want[2] }, 10 + 6 * loose * Math.sin(i / 9)); return { r: p.r, t: [0.6 * Math.sin(i / 8), 0.3 * Math.cos(i / 5), 10.5] } }
  const hold = () => { n++; const w = window.__learn && live()?.cubeWant; if (w) { draw(now, asWanted(w, n)); return } draw(now, k.poseAt(24 + 10 * Math.sin(n / 9), 35 + n * 5, 6, [Math.sin(n / 8), 0.3 * Math.cos(n / 5), 10.5])) }
  const hold2 = () => draw(now, k.poseAt(20, window.__ay ?? 40, 4, [window.__x ?? 1, window.__y ?? 0.4, 10]))
  if (stop === 'gone') return nobody()
  const card = () => $('[data-cube-card]')?.dataset.cubeCard
  /** Stands still for a picture. */
  const still = async (pose, more = {}) => { const till = performance.now() + (window.__stand ?? 900); while (performance.now() < till) { draw(now, pose()); await wait(60) } setInterval(() => draw(now, pose()), 90); return JSON.stringify({ ...out, card: card(), words: $('[data-cube-camera] ~ [data-cube-words]')?.textContent, want: live()?.cubeWant, stage: live()?.cubeStage, next: next(), ask: $('[data-cube-ask]')?.dataset.cubeAsk, dots: $('[data-cube-dots]')?.dataset.cubeDots, left: count(), ...more }) }
  if (window.__learn && stop) {
    const usual = () => asWanted(live()?.cubeWant ?? 'DF', 0)
    if (stop === 'help') {
      const said = () => ({ rung: live()?.cubeRung, words: $('[data-cube-camera] ~ [data-cube-words]')?.textContent, ask: $('[data-cube-ask]')?.dataset.cubeAsk, dots: $('[data-cube-dots]')?.dataset.cubeDots, card: card() }), log = []
      const look = async (ms) => { const till = performance.now() + ms; while (performance.now() < till) { hold(); await wait(60) } log.push(said()) }
      await until(() => { hold(); return card() }, 4000); btn('repeat').click(); await look(300)
      await until(() => { hold(); return !card() && next() }, 15000); await look(3500)
      for (let i = 0; i < 3; i++) { btn('repeat').click(); await look(1500) }
      return still(usual, { log })
    }
    // Before the first step of the first cube comes the whole way ('plan'), and then the step's own card.
    if (stop === 'plan') { out.begins = await until(() => { hold(); return card() === 'plan' }, 4000); return still(usual) }
    if (stop === 'begin') { out.begins = await until(() => { hold(); return card()?.startsWith('begin') }, 30000); return still(usual) }
    if (stop === 'hold') { const w = live().cubeWant, other = () => asWanted(w[1] ? w[0] + { F: 'R', R: 'B', B: 'L', L: 'F' }[w[1]] : 'UF', 0); await until(() => { draw(now, other()); return !card() && $('[data-cube-ask=bring]') }, 20000); return still(other) }
    if (stop === 'find' || stop === 'dot' || stop === 'arrow') { const ok = await until(() => { hold(); return !card() && (stop === 'find' ? next() : $(stop === 'dot' ? '[data-cube-dots]' : '[data-cube-real-arrow]')) }, 45000); return still(usual, { ok: !!ok }) }
    if (stop === 'rhyme') { for (let i = 0; i < 9 && next() && !live().cubeTrick; i++) { const was = live().cubeState; now = m.turnCube(now, next()); await until(() => { hold(); return live().cubeState !== was }, 9000) } const ok = await until(() => { hold(); return !card() && /^(Elevatoren|Luk|Fisken|Karrusellen|Kanten kører|Døren)(?! flytter)/.test($('[data-cube-camera] ~ [data-cube-words]')?.textContent ?? '') }, 60000); return still(usual, { ok: !!ok }) }
  }
  if (stop === 'tick') {
    await until(() => { hold(); return $('[data-cube-real-arrow]') }, 6000)
    now = m.turnCube(now, next())
    const seen = await until(() => { hold(); return $('[data-cube-turn-seen]') }, 12000), at = performance.now() + 120
    if (seen) performance.now = () => at
    await wait(400)
    return JSON.stringify({ ...out, tick: !!seen })
  }
  // `far`: held far away until the picture has come nearer (or `__stand` ms), then still.
  if (stop === 'far') {
    // `__asks`: until it asks for it to be held nearer, and a second more.
    const till = performance.now() + (window.__stand ?? (window.__asks ? 40000 : 5000))
    while (performance.now() < till && !(window.__asks && $('[data-cube-nearer]'))) { hold2(); await wait(40) }
    if (window.__asks) { const on = performance.now() + (window.__more ?? 900); while (performance.now() < on) { hold2(); await wait(40) } const at = performance.now(); performance.now = () => at }
    setInterval(hold2, 90)
    return JSON.stringify({ ...out, zoom: $('[data-cube-zoom]')?.style.transform, asks: !!$('[data-cube-nearer]'), words: $('[data-cube-words]')?.textContent })
  }
  if (stop === 'bring' || stop === 'row' || stop === 'front') {
    const f = next()[0], [ax, ay] = straight[stop === 'bring' ? { F: 'B', B: 'F', R: 'L', L: 'R', U: 'D', D: 'U' }[f] : f], z = window.__z ?? 10.5
    const pose = stop !== 'row' ? k.poseAt(ax + (window.__lean ?? 0), ay + (window.__lean ?? 0), 3, [0.2, 0, z]) : k.poseAt(16, 'RL'.includes(f) ? 20 : ay + 40, 3, [0.2, 0, z])
    await until(() => { draw(now, pose); return $(`[data-cube-ask=${stop}]`) }, 6000)
    const till = performance.now() + (window.__stand ?? 2500)
    while (performance.now() < till) { draw(now, pose); await wait(60) }
    if (window.__stay) setInterval(() => draw(now, pose), 90)
    return JSON.stringify({ ...out, next: next(), ask: $('[data-cube-ask]')?.dataset.cubeAsk })
  }
  const events = [], t0 = performance.now(), note = (s) => events.push(`${((performance.now() - t0) / 1000).toFixed(1)} ${s}`)
  const make = async (turn, more) => {
    const was = live().cubeState
    now = m.turnCube(now, turn)
    const ok = await until(() => { hold(); return btn('new') || !live() || live().cubeState !== was }, more ?? 14000)
    const seen = card()
    if (seen?.startsWith('done')) {
      ;(out.cards ??= []).push(seen.slice(5))
      if (stop === 'done') return false
      if (await until(() => { hold(); return btn('go') }, 20000)) btn('go').click()
      else note('NO BUTTONS')
    }
    note(`${turn}${ok ? '' : ' NOT SEEN'} -> ${count()}`)
    return ok
  }
  if (stop === 'said') {
    // The words after a wrong turn, and how long each stood: `__quiet` with the voice off.
    if (window.__quiet) $('[data-cube-ui=voice]').click()
    const stood = []
    await until(() => { hold() }, 3000)
    now = m.turnCube(now, "U'")
    await until(() => { hold(); const w = $('[data-cube-words]')?.textContent, l = stood[stood.length - 1]; if (l?.w === w) l.to = performance.now(); else stood.push({ w, from: performance.now(), to: performance.now() }) }, 12000)
    return JSON.stringify({ ...out, stood: stood.map((x) => `${x.w} ${((x.to - x.from) / 1000).toFixed(1)}`) })
  }
  if (window.__learn && stop === 'broke') { await until(() => { hold(); return !card() && next() }, 9000); await make({ D: 'U', U: 'F' }[live().cubeWant[0]]); return still(() => asWanted(live()?.cubeWant ?? 'DF', 0)) }
  if (window.__wrong) for (const t of ["U'", 'L']) await make(t)
  if (window.__mess) {
    // It has to have seen for a moment how well this cube fits, to know a worse one.
    await until(() => { hold() }, 4000)
    for (let i = 0; i < 12; i++) { draw(now, k.poseAt(0, 0, 0, [0, 0, 10]), true); await wait(60) }
    now = m.turnAll(now, ['F', 'U', "L'", 'B2', 'D'])
    const again = await until(() => { hold(); return live()?.cubeLive === 'look' ? 'looks again' : live()?.cubeState === now && 'found it by itself' }, 20000)
    note(again ?? 'DID NOT NOTICE')
    if (stop === 'look') { await wait(800); return JSON.stringify({ ...out, events }) }
    if (again === 'looks again' && !(await show(next))) return JSON.stringify({ ...out, events, stuck: 'second look' })
    note(`knows it: ${live().cubeState === now}, ${count()} left`)
  }
  let arrows = 0, asked = 0
  // `__leave`: after three turns another app for four seconds, and a turn made meanwhile. `__break`: a picture that throws.
  const middle = async () => {
    if (window.__leave) {
      let hidden = true
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
      document.dispatchEvent(new Event('visibilitychange')); await wait(300)
      note(`left, ${streams.flatMap((x) => x.getTracks()).filter((t) => t.readyState === 'live').length} live`)
      now = m.turnCube(now, 'R'); await wait(3700)
      hidden = false; document.dispatchEvent(new Event('visibilitychange')); note('back')
    }
    if (window.__cover) {
      // Something over the game, as the feedback form is: nothing is read meanwhile, and it goes on after.
      const D = CanvasRenderingContext2D.prototype, real = D.getImageData; let n = 0; D.getImageData = function (...a) { n++; return real.apply(this, a) }
      const over = document.createElement('div'); over.setAttribute('role', 'dialog'); document.body.append(over); await wait(300); n = 0; await until(() => { hold(); return false }, 2000); const under = n; over.remove(); await wait(300); n = 0; await until(() => { hold(); return false }, 2000)
      note(`read ${under} pictures while covered, ${n} after`)
    }
    if (window.__freeze) { frozen = true; $('[data-cube-camera] video').pause(); const t = performance.now(), n = streams.length; await until(() => { hold(); return !frozen }, 9000); note(`${frozen ? 'STILL FROZEN' : 'moves again'} after ${Math.round(performance.now() - t)} ms, ${streams.length - n} openings`) }
    if (window.__flip) { upright = !upright; [W, H] = [H, W]; cv.width = W; cv.height = H; lens = l.lensOf(W, H); for (const f of flips) f(); note(`turned ${W}x${H}, ${flips.size}`) }
    if (window.__break) { const D = CanvasRenderingContext2D.prototype, real = D.getImageData; let n = 0; D.getImageData = function (...a) { if (n++ < window.__break) throw new Error('drawn trouble'); return real.apply(this, a) }; note('trouble') }
  }
  while (!btn('new') && live() && performance.now() - t0 < (window.__max || 45000)) {
    if (asked === 3 && !out.middle) { out.middle = true; await middle(); await until(() => { hold(); return false }, 2500) }
    const t = next(); if (!t) { await until(() => { hold(); return next() || btn('new') || !live() }, 4000); if (!next()) break; continue }
    asked++
    if (window.__change && (asked === window.__change || asked === window.__change + 6)) {
      const to = asked === window.__change ? 'solve' : 'learn', was = count()
      $(`[data-cube-to=${to}]`).click()
      await wait(200)
      await until(() => { hold(); return next() }, 6000)
      note(`to ${to}: ${was} -> ${count()}, looks again: ${live()?.cubeLive === 'look'}`)
      if (!next()) break
      continue
    }
    if (!window.__hurry && await until(() => { hold(); return $('[data-cube-real-arrow]') }, window.__learn ? 20000 : 4000)) arrows++
    if (window.__press) {
      // A child who also presses whatever there is, now and then twice; what is asked is looked at anew after it.
      out.presses ??= {}
      for (let k = Math.floor(Math.random() * 3); k > 0; k--) {
        const all = [...document.querySelectorAll('[data-cube-control] button,[data-cube-ui],[data-cube-to]')].filter((b) => !b.closest('[data-cube-control=new]')), b = all[Math.floor(Math.random() * all.length)], name = b?.dataset.cubeTo ?? b?.dataset.cubeUi ?? b?.closest('[data-cube-control]')?.dataset.cubeControl
        if (!b) continue
        b.click(); if (Math.random() < 0.3) b.click()
        out.presses[name] = (out.presses[name] ?? 0) + 1
        const till = performance.now() + Math.random() * 900; while (performance.now() < till) { hold(); await wait(60) }
      }
      if (!(await until(() => { hold(); return next() || btn('new') }, 9000)) || btn('new')) { if (btn('go')) btn('go').click(); continue }
      if (!(await make(next().endsWith('2') ? next()[0] : next(), 9000))) { note('again'); if (live()?.cubeState !== now) out.unseen = (out.unseen ?? 0) + 1 }
      continue
    }
    if (!(await make(t.endsWith('2') ? t[0] : t))) break
  }
  if (stop === 'done') { await until(() => { hold(); return btn('go') }, 20000); return still(() => asWanted('DF', 0)) }
  await until(() => btn('new'), 9000); await wait(400)
  Object.assign(out, { asked, arrows, whole: m.isSolved(now), over: !!btn('new'), seconds: ((performance.now() - t0) / 1000).toFixed(0), events: events.join(' | ').slice(0, 700), live: streams.flatMap((x) => x.getTracks()).filter((t) => t.readyState === 'live').length })
  return JSON.stringify(out)
})()
