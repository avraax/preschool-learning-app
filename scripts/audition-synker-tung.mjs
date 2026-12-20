// Audition + MEASURE candidates for two misreadings (owner, 2026-12-20):
//   • "synker" said like "synger" — the k is lost between ŋ and the ending;
//   • "tungest" said with an "u" — Danish "tung-" has the å-like vowel [ɔ] of "tung".
// Inline <phoneme>/<sub> stands in for a lexeme, so no deploy is needed. Writes .audition/synker-tung/
// (gitignored) and prints, per clip:
//   k   — the deepest energy dip inside the word (dB below its neighbours) and how long it lasts: a real
//         stop has a CLOSURE (silence) then a burst; "synger" flows straight through.
//   vowel — spectral distance of the first vowel to the voice's own "tung" (lower = closer to the target).
//   node --env-file=.env.local scripts/audition-synker-tung.mjs
import { mkdir, writeFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import ffmpegPath from 'ffmpeg-static'
import { synthesizeAzure } from '../shared-azure-tts.js'
import { TTS_CONFIG, LEXICON_FILE } from '../shared-tts-config.js'

const V = TTS_CONFIG.voices.primary
const LEX = `https://boernelaering.dk/${LEXICON_FILE}`
const OUT = '.audition/synker-tung'
const ph = (ipa, word) => `<phoneme alphabet="ipa" ph="${ipa}">${word}</phoneme>`
const sub = (alias, word) => `<sub alias="${alias}">${word}</sub>`

async function synth(inner) {
  const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${V.lang}"><voice name="${V.name}"><lexicon uri="${LEX}"/><prosody rate="${TTS_CONFIG.speakingRate}">${inner}</prosody></voice></speak>`
  return Buffer.from(await synthesizeAzure({ key: process.env.AZURE_SPEECH_KEY, region: process.env.AZURE_SPEECH_REGION, ssml, outputFormat: TTS_CONFIG.outputFormat }), 'base64')
}
const pcm = (mp3) => new Promise((res, rej) => {
  const p = spawn(ffmpegPath, ['-v', 'error', '-i', 'pipe:0', '-ac', '1', '-ar', '16000', '-f', 'f32le', 'pipe:1'])
  const chunks = []; p.stdout.on('data', (c) => chunks.push(c)); p.on('close', () => { const b = Buffer.concat(chunks); res(new Float32Array(b.buffer, b.byteOffset, b.length / 4)) }); p.on('error', rej)
  p.stdin.end(mp3)
})
const FR = 160 // 10 ms
const rmsDb = (x) => { const out = []; for (let i = 0; i + FR <= x.length; i += FR) { let s = 0; for (let k = 0; k < FR; k++) s += x[i + k] ** 2; out.push(10 * Math.log10(s / FR + 1e-12)) } return out }
/** The speech span: frames within 35 dB of the loudest. */
const span = (db) => { const mx = Math.max(...db); const on = db.map((d) => d > mx - 35); return [on.indexOf(true), on.lastIndexOf(true)] }
/** The deepest dip strictly inside a word region [a,b] (frames): depth below the louder of its two shoulders, and its width at −12 dB. */
function dip(db, a, b) {
  let best = { depth: 0, ms: 0 }
  for (let i = a + 3; i < b - 3; i++) {
    const left = Math.max(...db.slice(a, i)), right = Math.max(...db.slice(i + 1, b + 1))
    const depth = Math.min(left, right) - db[i]
    if (depth > best.depth) {
      let w = 0; for (let j = i; j > a && db[j] < Math.min(left, right) - 12; j--) w++; for (let j = i + 1; j < b && db[j] < Math.min(left, right) - 12; j++) w++
      best = { depth: +depth.toFixed(1), ms: w * 10 }
    }
  }
  return best
}
/** Mean log-magnitude spectrum (32 bands, 0–4 kHz) of 60 ms starting `from` frames into the clip. */
function spectrum(x, fromFrame) {
  const N = 512, bands = new Array(32).fill(0); let n = 0
  for (let s = fromFrame * FR; s + N <= Math.min(x.length, (fromFrame + 6) * FR + N); s += FR) {
    for (let bnd = 0; bnd < 32; bnd++) {
      let re = 0, im = 0; const f = ((bnd + 0.5) / 32) * 4000
      for (let k = 0; k < N; k++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * k) / N); const a = (2 * Math.PI * f * k) / 16000; re += x[s + k] * w * Math.cos(a); im -= x[s + k] * w * Math.sin(a) }
      bands[bnd] += Math.log10(re * re + im * im + 1e-9)
    }
    n++
  }
  const m = bands.map((v) => v / n); const mean = m.reduce((a, b) => a + b, 0) / 32
  return m.map((v) => v - mean)
}
const dist = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0) / a.length)
/** First vowel ≈ the first frames after the initial burst where energy is within 6 dB of the word's peak. */
const vowelStart = (db) => { const [a, b] = span(db); const pk = Math.max(...db.slice(a, b + 1)); for (let i = a; i <= b; i++) if (db[i] > pk - 6) return i + 2; return a + 5 }

await mkdir(OUT, { recursive: true })
const save = async (name, buf) => { await writeFile(`${OUT}/${name}.mp3`, buf); return pcm(buf) }

// ── synker: the k ────────────────────────────────────────────────────────────────────────────────────
const SYN = {
  '00-default': (w) => w,
  '01-søŋkɐ': (w) => ph('ˈsøŋkɐ', w),
  '02-søŋkʰɐ': (w) => ph('ˈsøŋkʰɐ', w),
  '03-sœŋkʰɐ': (w) => ph('ˈsœŋkʰɐ', w),
  '04-sub-synkker': (w) => sub(w[0] === 'S' ? 'Synkker' : 'synkker', w),
  ref: null,
}
console.log('synker — k closure (depth dB / width ms; a stop wants a clear dip):')
for (const [c, f] of Object.entries(SYN)) {
  if (!f) {
    for (const [name, txt] of [['ref-synger', 'synger'], ['ref-synke', 'synke']]) {
      const x = await save(name, await synth(txt)); const db = rmsDb(x); const [a, b] = span(db)
      console.log(`  ${name.padEnd(18)} ${JSON.stringify(dip(db, a, b))}`)
    }
    continue
  }
  for (const [ctx, pre, word, post] of [['bare', '', 'Synker', ''], ['line', 'Nøglen ', 'synker', '.']]) {
    const x = await save(`${c}-${ctx}`, await synth(pre + f(word) + post)); const db = rmsDb(x); const [a, b] = span(db)
    // In the sentence, measure the LAST word only (the final ~45% of the speech).
    const from = ctx === 'line' ? Math.round(a + (b - a) * 0.55) : a
    console.log(`  ${(c + ' ' + ctx).padEnd(18)} ${JSON.stringify(dip(db, from, b))}`)
  }
}

// ── tung-: the vowel ─────────────────────────────────────────────────────────────────────────────────
const refX = await save('ref-tung', await synth('tung'))
const refSpec = spectrum(refX, vowelStart(rmsDb(refX)))
const uX = await save('ref-tun-u', await synth(ph('ˈtunəsd', 'tungest')))
const uSpec = spectrum(uX, vowelStart(rmsDb(uX)))
console.log(`\ntung- — first-vowel distance to the voice's own "tung" (lower = closer); an [u] reference for scale: ${dist(uSpec, refSpec).toFixed(3)}`)
const TUNG = {
  '00-default': (w) => w,
  '01-tɔŋəsd': (w) => ph(w.endsWith('e') ? 'ˈtɔŋəsdə' : w.includes('ere') ? 'ˈtɔŋɐɐ' : 'ˈtɔŋəsd', w),
  '02-sub-tong': (w) => sub(w.replace(/^tung/i, (m) => (m[0] === 'T' ? 'Tong' : 'tong')), w),
  '03-sub-tång': (w) => sub(w.replace(/^tung/i, (m) => (m[0] === 'T' ? 'Tång' : 'tång')), w),
}
for (const word of ['tungest', 'Tungest', 'tungeste', 'tungere']) {
  for (const [c, f] of Object.entries(TUNG)) {
    const x = await save(`${c}-${word}`, await synth(f(word))); const s = spectrum(x, vowelStart(rmsDb(x)))
    console.log(`  ${(c + ' ' + word).padEnd(26)} ${dist(s, refSpec).toFixed(3)}`)
  }
}
