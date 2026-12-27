// Professorterning: the sequences that once broke it (independent review, 2026-12-26). Rung 1.
// Pass as --eval on /math/terning?nogate=1.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s), btn = (n) => $(`[data-cube-control=${n}] button`)
  const until = async (f, ms) => { for (let i = 0; i < ms / 40; i++) { const v = f(); if (v) return v; await wait(40) } return null }
  const go = async (p) => { history.pushState({}, '', p); dispatchEvent(new PopStateEvent('popstate')); await wait(700) }
  const state = () => $('[data-cube-stage]')?.dataset.cubeState, still = () => until(() => !$('[data-cube-stage]').dataset.cubeBusy, 4000)
  const whole = () => /^U{9}R{9}F{9}D{9}L{9}B{9}$/.test(state()), out = {}
  const ev = (type, x, y, id, el) => (el ?? document.elementFromPoint(x, y)).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: id, pointerType: 'touch', isPrimary: id === 5 }))
  const mid = () => { const r = $('[data-cube-stage]').getBoundingClientRect(); return [innerWidth / 2 - 40, r.y + r.height * 0.73] } // the bottom row of the front, at 1024×768
  const pull = async (dx) => { const [x, y] = mid(), el = document.elementFromPoint(x, y); ev('pointerdown', x, y, 5, el); for (let i = 1; i <= 5; i++) { ev('pointermove', x + (dx * i) / 5, y, 5, el); await wait(12) } return () => ev('pointerup', x + dx, y, 5, el) }

  await go('/math/terning/fri?nogate=1'); await until(() => btn('mix'), 4000); await wait(500)
  // 1. A finger holds a row while the other hand presses Bland, and lets go in the middle of it.
  let up = await pull(35); btn('mix').click(); await wait(260); up()
  out.mixFinishes = !!(await until(() => btn('solve') && !btn('solve').disabled, 9000)); out.mixed = !whole()
  // 2. Løs den before the turn has landed.
  up = await pull(170); up(); btn('solve').click()
  await wait(800); out.solves = !!(await until(whole, 25000)); await still(); await wait(400)
  // 3. Fortryd before the turn has landed, twice; then it still works.
  for (let i = 0; i < 2; i++) { up = await pull(170); up(); await still(); await wait(80) }
  const two = state(); up = await pull(170); up(); await wait(30); btn('undo').click(); await wait(1200); out.undoLate = state() === two
  for (let i = 0; i < 6 && !btn('undo').disabled; i++) { btn('undo').click(); await wait(700) }
  out.undoAll = whole()
  return JSON.stringify(out)
})()
