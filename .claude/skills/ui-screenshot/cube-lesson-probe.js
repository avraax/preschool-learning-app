// Plays one Professorterning lesson by following its arrow (rung 1/2): Se → Sammen → Selv → the two buttons.
// `window.__cubeStep = 'selv';` in front of it starts at that step. When the arrow is held back it presses
// "Hør igen", which brings the arrow — so the level does not matter.
// Pass as --eval on /math/terning/laer?lektion=<id>&nogate=1, --timeout 110000. Reports the turns and any stall.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const q = (s) => document.querySelector(s)
  const out = { steps: {}, stalls: 0, hidden: 0, start: performance.now() }
  document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
  if (window.__cubeStep) { await wait(300); q(`[data-cube-ui=step-${window.__cubeStep}]`).click() }
  let idle = 0, last = '', lastStep = ''
  while (!q('[data-cube-control=again]') && performance.now() - out.start < 95000) {
    const stage = q('[data-cube-stage]'), step = q('[data-cube-step]')?.dataset.cubeStep
    if (step !== lastStep) { out.steps[step] = { turns: 0, at: Math.round((performance.now() - out.start) / 100) / 10 }; lastStep = step }
    const state = stage.dataset.cubeState
    if (state !== last) { last = state; idle = 0; out.steps[step].turns++ } else idle += 60
    const arrow = q('[data-cube-arrow-kind=hint]')
    if (step !== 'se' && arrow && !stage.dataset.cubeBusy) arrow.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 3 }))
    else if (step === 'selv' && !arrow && !stage.dataset.cubeBusy && idle > 700 && q('[data-cube-control=repeat] button:not([disabled])')) { q('[data-cube-control=repeat] button').click(); await wait(120) }
    else if (step !== 'se' && stage.dataset.cubeHint && !stage.dataset.cubeBusy && idle > 1500) { out.hidden++; idle = 0 }
    if (idle > 14000) { out.stalls++; out.stuck = { step, hint: stage.dataset.cubeHint, arrow: !!arrow, busy: stage.dataset.cubeBusy }; break }
    await wait(60)
  }
  out.end = [...document.querySelectorAll('[data-cube-control] button')].map((b) => b.textContent)
  out.secs = Math.round((performance.now() - out.start) / 1000)
  out.solved = /^(.)\1{8}(.)\2{8}(.)\3{8}/.test(q('[data-cube-stage]').dataset.cubeState)
  delete out.start
  return JSON.stringify(out)
})()
