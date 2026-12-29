// Professorterning under rough hands. `window.__stress =` one of:
//   { kind: 'tap', ms }            random taps and double taps; then: is there still something to press?
//   { kind: 'cycle', n }           open and leave the game n times; then: canvases, live tracks, heap (--expose-gc)
//   { kind: 'saves' }              every sort of damaged save; does each screen still open?
// Pass as --eval on /math?nogate=1.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const go = async (p, ms = 900) => { history.pushState({}, '', p); dispatchEvent(new PopStateEvent('popstate')); await wait(ms) }
  const errors = []
  addEventListener('error', (e) => errors.push(String(e.message))); addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)))
  const cfg = window.__stress, out = { kind: cfg.kind }
  const seed = { v: 7 }, rnd = () => (seed.v = (seed.v * 16807) % 2147483647) / 2147483647
  const alive = () => ({ canvases: document.querySelectorAll('canvas').length, enabled: [...document.querySelectorAll('[data-cube-control] button:not([disabled]),[data-cube-ui]')].length, crashed: /gik galt|noget gik|error/i.test(document.body.innerText.slice(0, 400)), path: location.pathname })
  if (cfg.kind === 'tap') {
    const path = '/math/terning?nogate=1'
    await go(path, 1800)
    const t0 = performance.now(); let taps = 0, left = 0
    const fire = (el, type, x, y, id) => el?.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: id, pointerType: 'touch', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1 }))
    while (performance.now() - t0 < cfg.ms) {
      if (location.pathname !== '/math/terning') { left++; await go(path, 900) }
      const buttons = [...document.querySelectorAll('[data-cube-control] button,[data-cube-ui]')]
      const r = rnd()
      if (r < 0.62 && buttons.length) { const b = buttons[Math.floor(rnd() * buttons.length)], q = b.getBoundingClientRect(); fire(b, 'pointerdown', q.x + 5, q.y + 5, 5); fire(b, 'pointerup', q.x + 5, q.y + 5, 5); b.click?.(); if (rnd() < 0.3) b.click?.() }
      taps++
      await wait(rnd() * 140)
    }
    await wait(9000) // whatever was going on is over: the child must have something to press
    Object.assign(out, { taps, left }, alive())
  }
  if (cfg.kind === 'cycle') {
    const heap = async () => { window.gc?.(); await wait(400); window.gc?.(); return Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e5) / 10 }
    const lost = []; const orig = HTMLCanvasElement.prototype.getContext; let made = 0
    HTMLCanvasElement.prototype.getContext = function (t, ...a) { const c = orig.call(this, t, ...a); if (/webgl/.test(t) && c && !this.__n) { this.__n = 1; made++; this.addEventListener('webglcontextlost', () => lost.push(1)) } return c }
    out.heap = []
    for (let i = 0; i < cfg.n; i++) {
      await go('/math/terning?nogate=1', 900); await go('/math?nogate=1', 350)
      if (i === 1 || i === cfg.n - 1) out.heap.push(await heap())
    }
    Object.assign(out, { made, released: lost.length }, alive())
  }
  if (cfg.kind === 'saves') {
    const s = (await import(performance.getEntriesByType('resource').map((e) => e.name).find((n) => /cubeSession/.test(n)))).cubeSession
    const id = s.profileId, key = `bornelaering-cube:${id}`, solved = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB'
    // `own` was the cube of older versions: nothing reads it now, and nothing may fall over it.
    const good = { kind: 'solve', start: solved, at: 0, pays: true, layout: 'URFDLB', hold: 'UF', turns: 'R U' }
    const bad = { text: '{{{', nul: 'null', list: '[]', lessons: { lessons: 5 }, oldLessons: { lessons: ['et', 'blomst'] }, steps: { steps: [1] }, wrongTimes: { steps: { blomst: 'x', kors: -3 } }, wrongStart: { own: { ...good, start: 'xyz' } }, wrongTurns: { own: { ...good, turns: 'Q9 !!' } }, tooFar: { own: { ...good, at: 99 } }, negative: { own: { ...good, at: -1 } }, layout: { own: { ...good, layout: 'UUUUUU' } }, hold: { own: { ...good, hold: 'UD' } }, solvedLearn: { own: { ...good, kind: 'learn' } }, noTurns: { own: { ...good, turns: undefined } }, impossible: { own: { ...good, kind: 'learn', start: solved.replace('UR', 'RU') } } }
    out.id = !!id; out.results = {}
    for (const [name, v] of Object.entries(bad)) {
      await go('/math?nogate=1', 500)
      localStorage.setItem(key, typeof v === 'string' ? v : JSON.stringify(v)); s.detach(); s.attach(id)
      const seen = []
      await go('/math/terning?nogate=1', 400); for (let i = 0; i < 60 && !alive().enabled; i++) await wait(100); const a = alive(); seen.push(a.crashed || !a.enabled ? `BAD ${JSON.stringify(a)}` : 'ok')
      out.results[name] = seen.join(' ')
    }
  }
  out.errors = errors.slice(0, 6)
  return JSON.stringify(out)
})()
