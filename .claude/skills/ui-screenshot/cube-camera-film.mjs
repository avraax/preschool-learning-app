// Draws a film of a cube held up to the camera, for `cdp.mjs --camera` (Professorterning, rung 1).
//   node --import ./scripts/js-to-ts-resolve.mjs .claude/skills/ui-screenshot/cube-camera-film.mjs scan out.y4m [warm]
//   … near out.y4m    a cube one turn from done: the app has to ask for a side again
//   … solve out.y4m   the way home turn by turn, held tilted and moved about, one wrong turn, once out of the picture
//   … solve out.y4m straight   the same held straight at the camera, and turned a corner round only when asked
//   … solve out.y4m still      nobody turns anything: the voice reminds twice and is quiet
//   … round out.y4m   a cube in a room, turned round in the hands: every side comes past, tilted, none held still
// Prints the cube (and what the page needs to start from). Drawn stickers, NOT a real camera.
import { closeSync, openSync, writeSync } from 'node:fs'
import { FACES } from '../../../src/config/cube/cubeColors.ts'
import { SOLVED, invertTurn, scrambleTurns, turnAll, turnCube } from '../../../src/components/math/cube/cubeModel.ts'
import { seededRng } from '../../../src/components/math/cube/seededRng.ts'
import { shortSolve } from '../../../src/components/math/cube/shortSolve.ts'
import { saveOf, solveRun } from '../../../src/components/math/cube/ownCube.ts'
import { STANDARD, sideWithUp } from '../../../src/components/math/cube/scan/assemble.ts'
import { turnSide } from '../../../src/components/math/cube/scan/facelets.ts'
import { lensOf } from '../../../src/components/math/cube/scan/cubePose.ts'
import { fakeCube, poseAt } from '../../../src/components/math/cube/scan/fakeCube.ts'
import { wantsRound } from '../../../src/components/math/cube/cubeArrow.ts'
import { DAYLIGHT, WARM_LAMP, fakePhoto } from '../../../src/components/math/cube/scan/fakePhoto.ts'

const [, , what, out, lamp] = process.argv
const [W, H] = what === 'solve' ? [320, 240] : [480, 360]
const FPS = 10, CUBE = 224 // the guide square is 62 % of the height
const rng = seededRng(11), light = lamp === 'warm' ? WARM_LAMP : DAYLIGHT
const fd = openSync(out, 'w')
writeSync(fd, `YUV4MPEG2 W${W} H${H} F${FPS}:1 Ip A1:1 C420jpeg\n`)
let frames = 0

/** Four numbers a pixel. */
function put(data) {
  const rgb = new Uint8ClampedArray(W * H * 3)
  for (let i = 0; i < W * H; i++) for (let c = 0; c < 3; c++) rgb[i * 3 + c] = data[i * 4 + c]
  save(rgb)
}
function write(colors) {
  const rgb = new Uint8ClampedArray(W * H * 3)
  for (let i = 0; i < W * H; i++) { const s = 150 + ((i / W) | 0) / 8; rgb[i * 3] = s; rgb[i * 3 + 1] = s * 0.86; rgb[i * 3 + 2] = s * 0.76 }
  if (colors) {
    const p = fakePhoto(colors, { ...light, tilt: (rng() - 0.5) * 3 }, rng, CUBE)
    const x0 = ((W - CUBE) >> 1) + Math.round((rng() - 0.5) * 3), y0 = ((H - CUBE) >> 1) + Math.round((rng() - 0.5) * 3)
    for (let y = 0; y < CUBE; y++) for (let x = 0; x < CUBE; x++) for (let c = 0; c < 3; c++) rgb[((y + y0) * W + x + x0) * 3 + c] = p.data[(y * CUBE + x) * 4 + c]
  }
  save(rgb)
}
function save(rgb) {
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
if (what === 'solve') {
  cube = turnAll(SOLVED, scrambleTurns(25, rng))
  const route = shortSolve(cube), lens = lensOf(W, H)
  page = saveOf(solveRun(cube, route, STANDARD, true), 0)
  let n = 0, now = cube
  // Drawn at half the pictures and shown twice: what takes the time is drawing. Any way round, so any side is met.
  const hold = (state, sec, extra = {}) => { for (let i = 0; i < sec * FPS; i += 2) {
    n++
    const p = poseAt(24 + 10 * Math.sin(n / 9), 35 + n * 2.5, 6, [Math.sin(n / 8), 0.3 * Math.cos(n / 5), 10.5])
    const { data } = fakeCube(state, p, lens, W, H, { random: rng, mark: true, ...extra })
    put(data); put(data)
  } }
  // As the owner held the real one: a side straight at the camera, and a slow quarter of a half when it is asked for.
  let yaw = 0
  const straight = (state, sec, to = yaw) => { const from = yaw; for (let i = 0; i < sec * FPS; i += 2) {
    n++
    yaw = from + (to - from) * Math.min(1, i / 12)
    const p = poseAt(4 * Math.sin(n / 5), yaw + 4 * Math.cos(n / 7), 3 * Math.sin(n / 9), [0.6 * Math.sin(n / 8), 0.3 * Math.cos(n / 5), 10])
    const { data } = fakeCube(state, p, lens, W, H, { random: rng, mark: true })
    put(data); put(data)
  } }
  if (lamp === 'still') straight(cube, 20)
  else if (lamp === 'straight') {
    straight(cube, 3)
    for (const turn of route.turns) {
      const asked = wantsRound(poseAt(0, yaw, 0, [0, 0, 10]), turn, yaw % 90 !== 0)
      straight(now, asked ? 5 : 3)
      if (asked) straight(now, 3, yaw + 48)
      else if (yaw % 90) straight(now, 2, Math.floor(yaw / 90) * 90)
      now = turnCube(now, turn)
    }
    straight(now, 5)
  } else {
  hold(cube, 3)
  route.turns.forEach((turn, i) => {
    if (i === 2) { const wrong = turnCube(now, invertTurn(turn) === turn ? 'U' : invertTurn(turn)); hold(wrong, 5); hold(now, 3) }
    if (i === 4) hold(now, 1, { empty: true })
    now = turnCube(now, turn)
    hold(now, 3)
  })
  hold(now, 6)
  }
  page.route = route.turns.join(' ')
} else if (what === 'round') {
  cube = turnAll(SOLVED, scrambleTurns(25, rng))
  const lens = lensOf(W, H), lampLight = lamp === 'warm' ? [1, 0.8, 0.55] : [1, 0.95, 0.85]
  // Once round, then tipped both ways; a thumb on each side goes with it.
  for (let i = 0; i < 110; i++) {
    const x = i < 60 ? 14 * Math.sin(i / 6) : i < 85 ? 14 + (i - 60) * 3.6 : 104 - (i - 85) * 8.4
    const p = poseAt(x, Math.min(i, 60) * 6, 8, [1.2 * Math.sin(i / 8), 0.3, 10]), u = lens.f / 10, cx = lens.cx + p.t[0] * u, cy = lens.cy + p.t[1] * u
    put(fakeCube(cube, p, lens, W, H, { random: rng, lamp: lampLight, mark: true, fingers: [{ x: cx - u * 2.1, y: cy + u * 0.4, rx: u * 0.8, ry: u * 0.4 }, { x: cx + u * 2.1, y: cy, rx: u * 0.8, ry: u * 0.4 }] }).data)
  }
} else {
  cube = turnAll(SOLVED, what === 'near' ? ['R'] : scrambleTurns(25, rng))
  const seen = [...cube]
  show(null, 1)
  for (const f of ['F', 'U', 'L', 'D', 'R', 'B']) { show(turnSide([...seen.slice(FACES.indexOf(f) * 9, FACES.indexOf(f) * 9 + 9)], what === 'near' ? 0 : Math.floor(rng() * 4)), 1.4); show(null, 0.5) }
  // Every side once more, the right way up, for the question that a nearly solved cube asks.
  if (what === 'near') for (let n = 0; n < 2; n++) for (const f of ['F', 'R', 'B', 'L', 'D', 'U']) { show(sideWithUp(cube, f, f === 'U' || f === 'D' ? 'F' : 'U'), 1.4); show(null, 0.5) }
  show(null, 20)
}
closeSync(fd)
console.log(JSON.stringify({ cube, frames, page }))
