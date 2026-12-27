// A person tries Professorterning with a REAL cube and this PC's camera; this writes down what the game made
// of it (rung 1 with a real lens). Opens its own visible Chrome window with its own empty profile.
//   node .claude/skills/ui-screenshot/cube-live-monitor.mjs <log.jsonl> [url]
// NO PICTURES ARE KEPT: only the nine sticker colours as numbers, how many lines were found, and events.
// Everything stays in the log file on this machine. Ends when the window is closed.
import { spawn } from 'node:child_process'
import { appendFileSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [, , LOG, URL = 'http://localhost:5173/math/terning/egen?nogate=1'] = process.argv
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', PORT = 9777
writeFileSync(LOG, '')
const chrome = spawn(CHROME, [`--remote-debugging-port=${PORT}`, '--no-first-run', '--no-default-browser-check', '--window-size=1280,900', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'cube-live-'))}`, 'about:blank'], { stdio: 'ignore' })
chrome.on('exit', () => { appendFileSync(LOG, `${JSON.stringify({ k: 'closed' })}\n`); process.exit(0) })

const IN_PAGE = `(() => {
  const log = (window.__cubeLog = []), t0 = performance.now(), put = (k, v) => log.push({ t: Math.round(performance.now() - t0), k, ...v })
  let read = null
  import('/src/components/math/cube/scan/facelets.ts').then((m) => { read = m })
  const get = CanvasRenderingContext2D.prototype.getImageData; let last = 0
  CanvasRenderingContext2D.prototype.getImageData = function (...a) {
    const px = get.apply(this, a)
    if (read && px.width === 124 && performance.now() - last > 240) {
      last = performance.now()
      const seen = read.findSide({ data: px.data, width: 124, height: 124, guide: 1 / 1.3 }), s = seen.sample
      put('look', { lines: seen.lines, at: [seen.at.x, seen.at.y, seen.at.size].map(Math.round), even: read.evenCells(px, seen.at, s).map(Number).join(''), s: s.map((l) => l.map((v) => Math.round(v * 1000) / 1000)) })
    }
    return px
  }
  const play = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () { const n = (this.currentSrc || this.src || '').split('/').pop(); if (/mp3/.test(n)) put('says', { clip: n }); return play.call(this) }
  const wrap = (navigator.mediaDevices || {}).getUserMedia
  if (wrap) navigator.mediaDevices.getUserMedia = async function (c) {
    try { const st = await wrap.call(this, c), v = st.getVideoTracks()[0]; put('camera', { on: true, can: (({ exposureMode, exposureCompensation, exposureTime, whiteBalanceMode, brightness }) => ({ exposureMode, exposureCompensation, exposureTime, whiteBalanceMode, brightness }))(v.getCapabilities?.() ?? {}), ...(({ width, height, frameRate }) => ({ width, height, frameRate }))(v.getSettings()) }); return st } catch (e) { put('camera', { on: false, why: e.name }); throw e }
  }
  addEventListener('error', (e) => put('error', { why: String(e.message) }))
  addEventListener('unhandledrejection', (e) => put('error', { why: String(e.reason) }))
  addEventListener('click', (e) => { const b = e.target.closest?.('button,[data-cube-ui]'); if (b) put('tap', { on: (b.getAttribute('aria-label') || b.textContent || '').slice(0, 40) }) }, true)
  let was = ''
  window.__cubeTrack = []
  // The camera screen's own diary: where the sticker-shaped spots were and their mean colours, never a picture.
  setInterval(() => { for (const r of (window.__cubeTrack || []).splice(0)) put('track', r) }, 300)
  setInterval(() => {
    const q = (s) => document.querySelector(s), st = q('[data-cube-stage]')
    const now = { path: location.pathname, taken: q('[data-cube-taken]')?.dataset.cubeTaken, wanted: q('[data-cube-taken]')?.dataset.cubeWanted, have: [...document.querySelectorAll('[data-cube-shown]')].map((e) => e.dataset.cubeShown).join('') || undefined, lit: document.querySelectorAll('[data-cube-lit]').length || undefined, step: q('[data-cube-count]')?.textContent, hint: st?.dataset.cubeHint, cube: st?.dataset.cubeState, fill: !!q('[data-cube-palette]') || undefined, seen: q('[data-cube-camera] [data-cube-seen]') ? 1 : undefined, mode: q('[data-cube-ui=mode-kamera]')?.getAttribute('aria-pressed') === 'true' ? 'kamera' : undefined, marks: document.querySelectorAll('[data-cube-mark]').length || undefined, face: q('[data-cube-side][aria-pressed=true]')?.dataset.cubeSide }
    const s = JSON.stringify(now)
    if (s !== was) { was = s; put('screen', now) }
  }, 100)
})()`

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let targets
for (let i = 0; i < 60 && !targets; i++) { try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json() } catch { await sleep(250) } }
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl)
await new Promise((r) => { ws.onopen = r })
let id = 0; const waiting = new Map()
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { waiting.get(m.id)?.(m.result); waiting.delete(m.id) } }
const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })) })
await send('Page.enable')
await send('Page.addScriptToEvaluateOnNewDocument', { source: IN_PAGE })
await send('Page.navigate', { url: URL })
console.log('ready')
for (;;) {
  await sleep(700)
  const r = await Promise.race([send('Runtime.evaluate', { expression: 'JSON.stringify((window.__cubeLog || []).splice(0))', returnByValue: true }), sleep(4000)])
  const rows = JSON.parse(r?.result?.value ?? '[]')
  if (rows.length) appendFileSync(LOG, rows.map((x) => JSON.stringify(x)).join('\n') + '\n')
}
