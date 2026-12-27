// Professorterning gestures, headless (rung 1/2). Pass as `--eval "$(cat …/cube-probe.js)"` on /math/terning/fri?nogate=1.
// Reports whether each way of turning reaches the SAME cube string, and how many frames a resting cube draws.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const stage = document.querySelector('[data-cube-stage]')
  const canvas = () => stage.querySelector('canvas')
  const cube = () => stage.dataset.cubeState
  const still = async () => { await wait(80); for (let i = 0; i < 200 && (stage.dataset.cubeBusy || !cube()); i++) await wait(40); await wait(120) }
  const r = stage.getBoundingClientRect()
  // Where `CubeScene.resize` puts it: the middle of the SCREEN, and smaller and lower on a roomy stage.
  const least = Math.min(r.width, r.height), roomy = least >= 480, unit = least / (roomy ? 7.5 : 5.24)
  const at = (x, y) => ({ clientX: innerWidth / 2 + x * unit, clientY: r.top + r.height / 2 + (roomy ? least * 0.035 : 0) + y * unit })
  const ev = (type, p, target = stage) => target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, ...p }))
  const drag = async (a, b) => {
    ev('pointerdown', at(...a))
    for (let i = 1; i <= 8; i++) { ev('pointermove', at(a[0] + ((b[0] - a[0]) * i) / 8, a[1] + ((b[1] - a[1]) * i) / 8)); await wait(16) }
    ev('pointerup', at(...b)); await still()
  }
  const tap = async (a) => { ev('pointerdown', at(...a)); ev('pointerup', at(...a)); await wait(200) }
  const out = {}
  const start = cube()
  // Pull the green side's top row to the right: only the white side may turn.
  await drag([-1.0, -0.75], [0.2, -0.45])
  out.dragTurned = cube() !== start
  out.dragCentres = [4, 13, 22, 31, 40, 49].map((i) => cube()[i]).join('') === 'URFDLB'
  const dragged = cube()
  document.querySelector('[data-cube-control=undo] button').click(); await wait(500); await still()
  out.undoBack = cube() === start
  // Tap the green side, then one of its two arrows.
  await tap([-0.6, 0.4])
  const arrows = [...document.querySelectorAll('[data-cube-arrow]')]
  out.arrows = arrows.map((a) => a.dataset.cubeArrow + ':' + a.dataset.cubeArrowKind)
  arrows[0] && ev('pointerdown', {}, arrows[0]); await still()
  out.tapTurned = cube() !== start
  document.querySelector('[data-cube-control=undo] button').click(); await wait(500); await still()
  // The background turns the whole cube, never a side.
  await drag([-2.4, -2.2], [-1.2, -2.2]); await wait(700)
  out.spinLeftCubeAlone = cube() === start
  document.querySelector('[data-cube-control=mix] button').click(); await wait(3600); await still()
  out.mixed = cube() !== start
  const f0 = +canvas().dataset.cubeFrames; await wait(1500)
  out.framesAtRest = +canvas().dataset.cubeFrames - f0
  document.querySelector('[data-cube-control=solve] button').click(); await wait(9500); await still()
  out.solved = cube() === start
  out.dragged = dragged !== start
  return JSON.stringify(out)
})()
