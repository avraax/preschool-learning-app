// On /?nogate=1 in Chrome (WebKit on Windows has no AudioContext). Prints the unlocks and the longest standstill over ten taps: 0 unlocks, under 150 ms.
// Every <audio> element that plays interrupts every AudioContext, and to wake one holds the page for 800 ms: the owner's iPad.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), ctxs = new Set(), out = { unlocks: 0, resumes: 0, primes: 0, sounds: 0 }
  const own = (f) => import(performance.getEntriesByType('resource').map((r) => r.name).find((n) => n.includes(f)) ?? f)
  if (!window.AudioContext) return 'UNKNOWN: this engine has no AudioContext'
  const P = AudioContext.prototype, resume = P.resume, sus = P.suspend, play = HTMLAudioElement.prototype.play ?? HTMLMediaElement.prototype.play
  window.AudioContext = class extends AudioContext { constructor(...a) { super(...a); ctxs.add(this) } }
  P.resume = function () { ctxs.add(this); if (this.state !== 'running') { out.resumes++; const t = performance.now(); while (performance.now() - t < (window.__block ?? 800)); } return resume.call(this) }
  HTMLMediaElement.prototype.play = function () { if (this instanceof HTMLAudioElement) { out.sounds++; for (const c of ctxs) if (c.state === 'running') void sus.call(c) } return play.call(this) }
  const warn = console.warn; console.warn = (...a) => { if (String(a[0]).includes('initializeAudio: ctxState')) out.unlocks++; if (String(a[0]).includes('primed OK')) out.primes++; warn(...a) }
  const tap = () => { const el = document.body; el.dispatchEvent(new Event('click', { bubbles: true })) }
  await wait(1500)
  const { simplifiedAudioController: v } = await own('/src/utils/SimplifiedAudioController.ts')
  let longest = 0, last = performance.now(), run = true; const f = (n) => { longest = Math.max(longest, n - last); last = n; if (run) requestAnimationFrame(f) }
  tap(); await wait(1500); void v.speak('Tal og regning'); await wait(1500)
  const first = { ...out }; last = performance.now(); requestAnimationFrame(f)
  for (let i = 0; i < 10; i++) { tap(); await wait(300); if (i % 3 === 0) void v.speak('Tal og regning'); await wait(500) }
  run = false
  const { gameDiary } = await own('/src/services/gameDiary.ts')
  return JSON.stringify({ sounds: out.sounds, first, tenTaps: { unlocks: out.unlocks - first.unlocks, resumes: out.resumes - first.resumes }, longest: Math.round(longest), healthy: v.getTTSStatus?.()?.playbackOkOnce, diary: gameDiary.read().filter((l) => /slow|load|audio|app/.test(l.kind)).slice(-6).map((l) => l.kind + ' ' + l.text) })
})()
