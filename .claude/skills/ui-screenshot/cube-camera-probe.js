// Professorterning with Chrome's own camera (rung 1): the way in and out, which a drawn canvas cannot test.
// With `cdp.mjs --camera <film|none>` on /math?nogate=1; window.__cube = the film's cube.
//   window.__film = 'scan' (asked, explained, read) | 'leave' (goes back in the middle) | 'none' (no camera: one calm screen)
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s), btn = (n) => $(`[data-cube-control=${n}] button`)
  const until = async (f, ms) => { for (let i = 0; i < ms / 50; i++) { const v = f(); if (v) return v; await wait(50) } return null }
  const film = window.__film, out = { film }, streams = [], asked = []
  const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
  navigator.mediaDevices.getUserMedia = async (c) => { asked.push(JSON.stringify(c)); const s = await gum(c); streams.push(s); return s }
  const live = () => streams.flatMap((s) => s.getTracks()).filter((t) => t.readyState === 'live').length
  localStorage.removeItem('bl-cube-camera')
  history.pushState({}, '', '/math/terning?nogate=1'); dispatchEvent(new PopStateEvent('popstate'))
  // The code and the explanation come with the button, not by themselves.
  const ask = await until(() => btn('camera'), 9000)
  await wait(900)
  out.byItself = !!$('[role=dialog]')
  ask?.click()
  const yes = await until(() => $('[data-cube-consent=yes]'), 9000)
  out.explained = $('[role=dialog]')?.textContent.slice(0, 160)
  out.beforeYes = asked.length
  yes?.click()
  if (film === 'none') { out.tried = !!(await until(() => $('[data-cube-live]'), 4000)); const t = performance.now(); out.calm = !!(await until(() => btn('camera') && !$('[data-cube-camera]'), 20000)); out.after = Math.round(performance.now() - t); await wait(700); return JSON.stringify(out) }
  out.taken = await until(() => +$('[data-cube-taken]')?.dataset.cubeTaken >= 2, 25000)
  out.excluded = !!$('[data-cube-camera][data-capture-exclude] video')
  if (film === 'leave') { $('[data-game-header] button').click(); await wait(1500); out.url = location.pathname } else {
    await until(() => $('[data-cube-live]')?.dataset.cubeLive === 'turn', 50000)
    out.phase = $('[data-cube-live]')?.dataset.cubeLive; out.right = $('[data-cube-live]')?.dataset.cubeState === window.__cube
  }
  out.asked = asked; out.liveAfter = live()
  return JSON.stringify(out)
})()
