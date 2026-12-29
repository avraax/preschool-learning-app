// Is a Danish line UNDERSTOOD when the app's voice says it? Each line is spoken by the voice that will be baked and
// played to a speech recogniser, and what was heard is compared with what was written. It finds words that are slurred,
// clipped or taken for others ("og drej den." was heard as "drengen"). It does NOT say that a line sounds natural: that is
// the owner's ear. Try new wordings here BEFORE they are baked, and write the rejected ones down beside the lines.
//
//   npm run narration:hear -- "En linje." "En anden linje."      try wordings that are nowhere yet
//   npm run narration:hear -- --unbaked                          every line of the app that has no clip yet
//   npm run narration:hear -- --match "terning"                  every line of the app with this in it
//
// Exit 0: all understood. 1: some were not (listed). 2: could not find out (key, network).
import { spawnSync } from 'node:child_process'
import ffmpeg from 'ffmpeg-static'
import { buildSsml, synthesizeAzure } from '../shared-azure-tts.js'
import { LEXICON_FILE, TTS_CONFIG } from '../shared-tts-config.js'
import { collectNarrationClips } from '../shared-narration-clips.js'
import { PREBAKED_TTS } from '../src/config/prebakedTts.ts'

const { AZURE_SPEECH_KEY: key, AZURE_SPEECH_REGION: region } = process.env
if (!key || !region) { console.error('UNKNOWN: no AZURE_SPEECH_KEY / AZURE_SPEECH_REGION in .env.local'); process.exit(2) }
const args = process.argv.slice(2), voice = TTS_CONFIG.voices.primary
const danish = () => collectNarrationClips().filter((c) => c.lang.startsWith('da'))
const lines = args[0] === '--unbaked' ? danish().filter((c) => !(c.key in PREBAKED_TTS)).map((c) => c.text)
  : args[0] === '--match' ? danish().filter((c) => c.text.includes(args[1])).map((c) => c.text) : args
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function heard(text) {
  const mp3 = Buffer.from(await synthesizeAzure({
    key, region, outputFormat: TTS_CONFIG.outputFormat,
    ssml: buildSsml({ text, voiceName: voice.name, lang: voice.lang, speed: TTS_CONFIG.speakingRate, lexiconUri: `https://boernelaering.dk/${LEXICON_FILE}` }),
  }), 'base64')
  const wav = spawnSync(ffmpeg, ['-i', 'pipe:0', '-ar', '16000', '-ac', '1', '-f', 'wav', 'pipe:1'], { input: mp3, maxBuffer: 1e8 }).stdout
  const r = await fetch(`https://${region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=da-DK&format=detailed`, {
    method: 'POST', headers: { 'Ocp-Apim-Subscription-Key': key, 'Content-Type': 'audio/wav; codecs=audio/pcm; samplerate=16000' }, body: wav,
  })
  if (!r.ok) throw Object.assign(new Error(`${r.status}`), { retry: r.status === 429 || r.status >= 500 })
  const best = (await r.json()).NBest?.[0]
  return { text: best?.Lexical ?? '', sure: best?.Confidence ?? 0 }
}
const NUMBERS = { 0: 'nul', 1: 'en', 2: 'to', 3: 'tre', 4: 'fire', 5: 'fem' }
/** Only the words: the recogniser writes no commas, and "én" as "en". */
const plain = (s) => s.toLowerCase().replace(/\|/g, ' ').replace(/é/g, 'e').replace(/\d/g, (d) => NUMBERS[d] ?? d).replace(/[^a-zæøå ]/g, ' ').split(/\s+/).filter(Boolean)
const same = (a, b) => a.join('') === b.join('') // "tættere på" and "tætterepå" are the same sound

let bad = 0, unknown = 0
for (const line of [...new Set(lines)]) {
  let got = null
  for (let n = 0; n < 4 && !got; n++) {
    try { got = await heard(line) } catch (e) { if (!e.retry && n > 0) break; await sleep(1500 * 2 ** n) }
  }
  if (!got) { unknown++; console.log(`?     ${line}`); continue }
  const ok = same(plain(line), plain(got.text))
  if (!ok) bad++
  console.log(`${ok ? 'ok   ' : 'HEARD'} ${got.sure.toFixed(2)} ${line}${ok ? '' : `\n           → ${got.text}`}`)
}
console.log(`\n${lines.length} lines: ${bad} heard as something else, ${unknown} UNKNOWN`)
process.exit(unknown ? 2 : bad ? 1 : 0)
