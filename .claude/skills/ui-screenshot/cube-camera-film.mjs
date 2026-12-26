// Draws a film of a cube held up to the camera, for `cdp.mjs --camera` (Professorterning, rung 1).
//   node --import ./scripts/js-to-ts-resolve.mjs .claude/skills/ui-screenshot/cube-camera-film.mjs scan out.y4m [warm]
//   … turns out.y4m   the back after each turn of the way home, with one wrong turn in the middle
//   … near out.y4m    a cube one turn from done: the app has to ask for a side again
//   … spoiled out.y4m one side read wrong: the best guess (the probe draws the right one for "Vis igen")
// Prints the cube (and what the page needs to start from). Drawn stickers, NOT a real camera.
import { closeSync, openSync, writeSync } from 'node:fs'
import { FACES } from '../../../src/config/cube/cubeColors.ts'
import { SOLVED, invertTurn, scrambleTurns, turnAll, turnCube } from '../../../src/components/math/cube/cubeModel.ts'
import { seededRng } from '../../../src/components/math/cube/seededRng.ts'
import { shortSolve } from '../../../src/components/math/cube/shortSolve.ts'
import { saveOf, solveRun } from '../../../src/components/math/cube/ownCube.ts'
import { STANDARD, sideWithUp } from '../../../src/components/math/cube/scan/assemble.ts'
import { turnSide } from '../../../src/components/math/cube/scan/facelets.ts'
import { DAYLIGHT, WARM_LAMP, fakePhoto } from '../../../src/components/math/cube/scan/fakePhoto.ts'
import { sideToWatch } from '../../../src/components/math/cube/scan/watchTurn.ts'

const [, , what, out, lamp] = process.argv
const W = 480, H = 360, FPS = 10, CUBE = 224 // the guide square is 62 % of the height
const rng = seededRng(11), light = lamp === 'warm' ? WARM_LAMP : DAYLIGHT
const fd = openSync(out, 'w')
writeSync(fd, `YUV4MPEG2 W${W} H${H} F${FPS}:1 Ip A1:1 C420jpeg\n`)
let frames = 0

function write(colors) {
  const rgb = new Uint8ClampedArray(W * H * 3)
  for (let i = 0; i < W * H; i++) { const s = 150 + ((i / W) | 0) / 8; rgb[i * 3] = s; rgb[i * 3 + 1] = s * 0.86; rgb[i * 3 + 2] = s * 0.76 }
  if (colors) {
    const p = fakePhoto(colors, { ...light, tilt: (rng() - 0.5) * 3 }, rng, CUBE)
    const x0 = ((W - CUBE) >> 1) + Math.round((rng() - 0.5) * 3), y0 = ((H - CUBE) >> 1) + Math.round((rng() - 0.5) * 3)
    for (let y = 0; y < CUBE; y++) for (let x = 0; x < CUBE; x++) for (let c = 0; c < 3; c++) rgb[((y + y0) * W + x + x0) * 3 + c] = p.data[(y * CUBE + x) * 4 + c]
  }
  const Y = Buffer.alloc(W * H), U = Buffer.alloc((W * H) / 4), V = Buffer.alloc((W * H) / 4)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2]
    Y[i] = 0.299 * r + 0.587 * g + 0.114 * b
    if (!(x & 1) && !(y & 1)) { const k = (y >> 1) * (W >> 1) + (x >> 1); U[k] = 128 - 0.1687 * r - 0.3313 * g + 0.5 * b; V[k] = 128 + 0.5 * r - 0.4187 * g - 0.0813 * b }
  }
  writeSync(fd, 'FRAME\n'); writeSync(fd, Y); writeSync(fd, U); writeSync(fd, V)
  frames++
}
const show = (colors, sec) => { for (let i = 0; i < sec * FPS; i++) write(colors) }

let cube, page = null
if (what === 'turns') {
  cube = turnAll(SOLVED, scrambleTurns(25, rng))
  const route = shortSolve(cube)
  page = saveOf(solveRun(cube, route, STANDARD, true), 0)
  let now = cube, wrongAt = -1
  show(null, 2)
  route.turns.forEach((turn, i) => {
    const target = sideToWatch({ cube: now, turn, hold: route.hold })
    const side = target?.side
    if (wrongAt < 0 && i >= 2 && target?.back && !turn.endsWith('2')) {
      wrongAt = i
      show(sideWithUp(turnCube(now, invertTurn(turn)), side, route.hold.up), 3.5); show(null, 0.4)
      show(sideWithUp(now, side, route.hold.up), 3); show(null, 0.4)
    }
    now = turnCube(now, turn)
    if (side) { show(sideWithUp(now, side, route.hold.up), 2.6); show(null, 0.4) }
  })
  show(null, 60)
  page.wrongAt = wrongAt; page.route = route.turns.join(' ')
} else {
  cube = turnAll(SOLVED, what === 'near' ? ['R'] : scrambleTurns(25, rng))
  // Two stickers of the front read as each other's colour would be: no cube looks like that.
  const seen = [...cube]
  if (what === 'spoiled') { const a = 18, b = [19, 20, 21, 23, 24, 25, 26].find((i) => cube[i] !== cube[18]); [seen[a], seen[b]] = [seen[b], seen[a]] }
  show(null, 1)
  for (const f of ['F', 'U', 'L', 'D', 'R', 'B']) { show(turnSide([...seen.slice(FACES.indexOf(f) * 9, FACES.indexOf(f) * 9 + 9)], what === 'near' ? 0 : Math.floor(rng() * 4)), 1.4); show(null, 0.5) }
  // Every side once more, the right way up, for the question that a nearly solved cube asks.
  if (what === 'near') for (let n = 0; n < 2; n++) for (const f of ['F', 'R', 'B', 'L', 'D', 'U']) { show(sideWithUp(cube, f, f === 'U' || f === 'D' ? 'F' : 'U'), 1.4); show(null, 0.5) }
  show(null, 20)
}
closeSync(fd)
console.log(JSON.stringify({ cube, frames, page }))
