// Professorterning 02: the white cross, made from the picture of the white corners (`cube-02.art.mjs`) by painting eight stickers grey, so
// both have the same hands and the same light: `node plans/cube/cube-02-kors.mjs`. Run it again when `hjoerner` is redrawn (the centres below).
import sharp from 'sharp'

const [FROM, TO] = ['art-src/cube/hjoerner.webp', 'art-src/cube/kors.webp']
/** In the middle of each sticker, as parts of the picture; and what its colour becomes. */
const SIDE = [[0.222, 0.557], [0.434, 0.43], [0.566, 0.43], [0.778, 0.557]], UNDER = [[0.5, 0.546], [0.279, 0.668], [0.713, 0.668], [0.5, 0.79]]

const RIM = 5

const { data, info: { width: W, height: H } } = await sharp(FROM).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const out = Buffer.from(data)
const light = (i) => 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]
for (const [part, side] of [[SIDE, true], [UNDER, false]]) for (const [px, py] of part) {
  const start = Math.round(py * H) * W + Math.round(px * W), rgb = (i) => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]], blue = data[start * 4 + 2] > data[start * 4]
  /** Still the same sticker: blue, red, or whiter than the cream between them. */
  const own = (i) => { const [r, g, b] = rgb(i); return !side ? r - b < 40 : blue ? b - r > 12 : r - g > 48 }
  const seen = new Uint8Array(W * H), todo = [start]
  seen[start] = 1
  let n = 0
  while (todo.length) {
    const i = todo.pop()
    n++
    for (const j of [i - 1, i + 1, i - W, i + W]) if (!seen[j] && own(j)) { seen[j] = 1; todo.push(j) }
  }
  if (n < 2500 || n > 24_000) throw new Error(`sticker at ${px}, ${py}: ${n} pixels`)
  // Its rim is lit another way and is half cream already: so much wider.
  for (let k = 0; k < RIM; k++) { const was = seen.slice(); for (let i = W; i < W * (H - 1); i++) if (!was[i] && (was[i - 1] || was[i + 1] || was[i - W] || was[i + W])) seen[i] = 1 }
  const mask = await sharp(Buffer.from(seen.map((v) => v * 255)), { raw: { width: W, height: H, channels: 1 } }).blur(1.2).toColourspace('b-w').raw().toBuffer()
  const mean = light(start * 4)
  for (let i = 0; i < W * H; i++) if (mask[i]) {
    const a = mask[i] / 255, l = side ? 142 + (light(i * 4) - mean) * 0.9 : 118 + (light(i * 4) - mean) * 0.8
    for (const [k, tint] of [1.01, 1, 0.97].entries()) out[i * 4 + k] = Math.max(0, Math.min(255, out[i * 4 + k] * (1 - a) + l * tint * a))
  }
}
await sharp(out, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 95 }).toFile(TO)
console.log(`${TO} ${W}x${H}`)
