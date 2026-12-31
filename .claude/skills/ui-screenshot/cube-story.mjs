// A whole game of Lær as a storyboard: every line that is said or written, with a picture of the screen at that moment and what can be
// seen of the cube, for reading as somebody who has never seen it. Tests say that it works; this shows whether it makes sense.
//   node .claude/skills/ui-screenshot/cube-story.mjs <out dir> '{"__seed":3,"__kind":"follows"}' [1024x768]
// Writes story.txt, one picture a line, and sheets of twelve. The dev server has to run. Children: see cube-story-probe.js.
import { chromium } from 'playwright'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'
const [out, set = '{}', size = '1024x768'] = process.argv.slice(2), [w, h] = size.split('x').map(Number)
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] })
const page = await (await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage(), errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.addInitScript((v) => Object.assign(window, v), JSON.parse(set))
await page.goto(`${process.env.STORY_AT ?? 'http://127.0.0.1:5173'}/math?nogate=1`, { waitUntil: 'load', timeout: 60000 })
await page.waitForTimeout(1500)
let over = null
page.evaluate(readFileSync(new URL('./cube-story-probe.js', import.meta.url), 'utf8')).then((r) => { over = String(r) }, (e) => { over = `BROKE ${e.message.slice(0, 300)}` })
const story = [], shots = []
const more = async () => {
  const news = await page.evaluate((n) => (window.__story ?? []).slice(n), story.length).catch(() => [])
  if (!news.length) return
  story.push(...news)
  // One picture for what came together, a moment later: an arrow grows.
  if (news.some((n) => n.what !== 'game' && n.what !== 'child')) { await page.waitForTimeout(450); shots.push({ at: story.length - 1, png: await page.screenshot() }) }
}
while (over === null) { await more(); await new Promise((r) => setTimeout(r, 120)) }
await more()
const untrue = await page.evaluate(() => window.__untrue ?? []).catch(() => [])
await browser.close()
const facts = (s) => `screen ${s.sees} (in the hands: ${s.hand}) | ${s.asked} | step ${s.stage} ${s.task}${s.trick ? ' ' + s.trick : ''} ${s.rung} next ${s.turn}${s.undo ? ' (back)' : ''}, ${s.left} left${s.right === false ? ' | WRONG CUBE' : ''}`
let n = 0
const lines = [], own = new Map(shots.map((s, i) => [s.at, i]))
story.forEach((s, i) => { lines.push(`${String(s.t).padStart(6)} ${s.what.padEnd(6)} ${s.text}`, `              ${facts(s)}`); if (own.has(i)) lines.push(`              ── picture ${own.get(i) + 1}`) })
writeFileSync(`${out}/story.txt`, [...lines, over, ...errors, '', `${untrue.length} UNTRUE`, ...untrue.map((u) => `${u.t} ${u.why}: ${u.text} | ${facts(u)}`)].join('\n'))
writeFileSync(`${out}/story.json`, JSON.stringify(story))
const cw = 480, ch = Math.round((cw * h) / w), esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;')
for (let i = 0; i < shots.length; i += 12) {
  const cells = await Promise.all(shots.slice(i, i + 12).map(async (s, k) => {
    const from = i + k ? shots[i + k - 1].at + 1 : 0, texts = story.slice(from, s.at + 1).filter((x) => x.what !== 'game').slice(-3).map((x) => `${x.what}: ${x.text}`)
    const label = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="58"><rect width="100%" height="100%" fill="#111"/><text x="4" y="15" fill="#fd4" font-family="Arial" font-size="13">${i + k + 1} · ${story[s.at].t} s · screen: ${esc(story[s.at].sees ?? '')} · hands: ${esc(story[s.at].hand ?? '')}</text>${texts.map((t, j) => `<text x="4" y="${30 + j * 13}" fill="#fff" font-family="Arial" font-size="11">${esc(t.slice(0, 88))}</text>`).join('')}</svg>`)
    return [{ input: await sharp(s.png).resize(cw, ch).png().toBuffer(), left: (k % 4) * (cw + 6), top: Math.floor(k / 4) * (ch + 64) }, { input: label, left: (k % 4) * (cw + 6), top: Math.floor(k / 4) * (ch + 64) + ch }]
  }))
  await sharp({ create: { width: 4 * (cw + 6), height: 3 * (ch + 64), channels: 3, background: '#404' } }).composite(cells.flat()).jpeg({ quality: 82 }).toFile(`${out}/sheet-${String(++n).padStart(2, '0')}.jpg`)
}
console.log(`${over}; ${story.length} lines, ${shots.length} pictures, ${untrue.length} UNTRUE${errors.length ? ', ERRORS ' + errors.slice(0, 2).join(' | ') : ''} → ${out}`)
