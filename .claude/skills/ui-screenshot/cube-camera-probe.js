// Min egen terning through the camera (rung 1). With `cdp.mjs --camera <film>` on /math/terning/egen?nogate=1:
//   window.__film = 'scan' | 'near' | 'spoiled' | 'none' | 'turns' (then window.__save = the film's `page`), window.__cube = its cube.
// Reports what was asked for, whether the cube came out right, and whether the camera was off afterwards.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const $ = (s) => document.querySelector(s)
  const btn = (n) => $(`[data-cube-control=${n}] button`)
  const until = async (f, ms) => { for (let i = 0; i < ms / 50; i++) { const v = f(); if (v) return v; await wait(50) } return null }
  const film = window.__film, out = { film }
  const streams = [], asked = []
  const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
  navigator.mediaDevices.getUserMedia = async (c) => { asked.push(JSON.stringify(c)); const s = await gum(c); streams.push(s); return s }
  const live = () => streams.flatMap((s) => s.getTracks()).filter((t) => t.readyState === 'live').length
  if (film === 'turns') {
    const session = (await import(performance.getEntriesByType('resource').map((e) => e.name).find((n) => /cubeSession/.test(n)))).cubeSession
    localStorage.setItem('bl-cube-camera', '1')
    session.saveOwn(window.__save); session.setMode('kamera')
    const go = async (p) => { history.pushState({}, '', p); dispatchEvent(new PopStateEvent('popstate')); await wait(600) }
    await go('/math/terning'); await go('/math/terning/egen?nogate=1')
    const steps = [], t0 = performance.now()
    let last = ''
    const looks = [] // every resting look of the cube: a wrong turn comes back to one already seen
    await until(() => {
      const c = $('[data-cube-count]')?.textContent, h = $('[data-cube-stage]')?.dataset.cubeHint
      const state = $('[data-cube-stage]')?.dataset.cubeState
      if (h && state !== looks[looks.length - 1]) looks.push(state)
      const now = `${c}|${h}`
      if (h && now !== last) { last = now; steps.push(`${((performance.now() - t0) / 1000).toFixed(0)}s ${now}`) }
      return btn('new') || performance.now() - t0 > (window.__max || 85000)
    }, 100000)
    out.steps = steps
    out.looks = looks.length
    out.detours = looks.length - new Set(looks).size
    out.whole = /^U{9}R{9}F{9}D{9}L{9}B{9}$/.test($('[data-cube-stage]')?.dataset.cubeState)
    await wait(300)
  } else {
    await until(() => btn('show'), 4000); await wait(400)
    btn('show').click()
    const yes = await until(() => $('[data-cube-consent=yes]'), 3000)
    out.explained = $('[role=dialog]')?.textContent
    out.beforeYes = asked.length
    yes?.click()
    if (film === 'none') { await until(() => $('[data-cube-palette]'), 6000); out.palette = !!$('[data-cube-palette]') } else {
      const count = await until(() => $('[data-cube-taken]')?.dataset.cubeTaken === '3', 20000)
      out.three = !!count
      out.excluded = !!$('[data-cube-camera][data-capture-exclude] video')
      if (window.__stopAt === 'scan') return JSON.stringify(out)
      if (window.__stopAt === 'leave') { $('[aria-label="Tilbage"], header button, button').click(); await wait(1500); out.url = location.pathname; out.liveAfter = live(); return JSON.stringify(out) }
      await until(() => btn('solve') || $('[data-cube-palette]'), 60000)
      out.landed = btn('solve') ? 'found' : $('[data-cube-palette]') ? 'fill' : 'nowhere'
      if (film === 'spoiled') {
        await wait(700)
        $('[data-cube-side=F]').click(); await wait(500)
        out.offered = !!btn('show-side')
        // Chrome starts the film over when the camera is opened again, so the right side is drawn here.
        const cv = document.createElement('canvas'); cv.width = 480; cv.height = 360
        const g = cv.getContext('2d'), INK = { U: '#f0f0ee', R: '#c4202c', F: '#0f9040', D: '#f2c814', L: '#f07c12', B: '#1450c8' }
        const paint = () => {
          g.fillStyle = '#a09080'; g.fillRect(0, 0, 480, 360); g.fillStyle = '#0a0a0a'; g.fillRect(128, 68, 224, 224)
          ;[...window.__cube.slice(18, 27)].forEach((c, i) => { g.fillStyle = INK[c]; g.fillRect(128 + 6 + (i % 3) * 74.7, 68 + 6 + Math.floor(i / 3) * 74.7, 63, 63) })
        }
        const timer = setInterval(paint, 60); paint()
        navigator.mediaDevices.getUserMedia = async () => { const s = cv.captureStream(15); streams.push(s); return s }
        btn('show-side').click()
        out.asked1 = !!(await until(() => $('[data-cube-camera]'), 4000))
        await until(() => $('[data-cube-palette]'), 15000); await wait(700)
        clearInterval(timer)
        btn('ready').click()
        await until(() => btn('solve'), 5000)
        out.landed2 = btn('solve') ? 'found' : 'fill'
      }
      out.right = $('[data-cube-stage]')?.dataset.cubeState === window.__cube
    }
  }
  out.asked = asked
  out.liveAfter = live()
  return JSON.stringify(out)
})()
