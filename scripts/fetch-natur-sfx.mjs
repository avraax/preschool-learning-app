// Hvor bor dyret?'s animal + habitat sounds (Natur PRD-01 D10, §4.7), found automatically on Freesound.
//
//   node --env-file=.env.local scripts/fetch-natur-sfx.mjs              # search + download + audition page
//   node --env-file=.env.local scripts/fetch-natur-sfx.mjs --apply <picks.json>   # bake the owner's picks
//
// Phase 1 searches Freesound for each cue with a CC0-ONLY filter (§4.7: an unverifiable licence is not
// used), keeps the best-rated short clips, downloads their HQ previews (128 kbps MP3 — the app ships 96
// kbps, so nothing audible is lost), cuts each to its loudest ~1.4 s, levels it to the house cue loudness
// and writes `picker.html` into the audition folder. The owner picks one per cue BY EAR.
// Phase 2 bakes the picks into public/sounds/ui/natur-<cue>.mp3, keeps the raw source under
// art-src/sfx/natur/, and appends one licence row per file to art-src/sfx/SOURCES.md.
//
// The API key is read from FREESOUND_API_KEY and never printed. Searches are throttled under the
// API's 60/min, and a 429 or a 5xx is retried with backoff — then reported, never folded into "no hits".
import { mkdir, readFile, writeFile, copyFile, appendFile, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import ffmpegPath from 'ffmpeg-static'
import { ANIMALS, HABITATS, NATUR_SOUND_CUES } from '../src/config/natur/habitats.ts'
import { AFFALD_SOUND_CUES, FRACTIONS } from '../src/config/natur/affald.ts'
import { AARSTID_SOUND_CUES, SEASONS } from '../src/config/natur/seasons.ts'
import { LIVET_SOUND_CUES } from '../src/config/natur/lifeCycles.ts'
import { FLYDER_SOUND_CUES } from '../src/config/natur/flyder.ts'
import { FORSOEG_SOUND_CUES, VAEGT_SOUND_CUES } from '../src/config/natur/vaegt.ts'

const run = promisify(execFile)
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
// `--set prd02`: Natur PRD-02's material / season / chime cues, in their OWN audition folder and their
// own SOURCES.md block, so neither set's re-run can disturb the other's picks.
const SET = (() => { const i = process.argv.indexOf('--set'); return i > 0 ? process.argv[i + 1] : 'prd01' })()
if (!['prd01', 'prd02', 'prd03'].includes(SET)) throw new Error(`--set must be prd01, prd02 or prd03, not ${SET}`)
const AUDITION = path.join(process.env.USERPROFILE ?? ROOT, 'Downloads', SET === 'prd02' ? 'sfx-natur-02' : SET === 'prd03' ? 'sfx-natur-03' : 'sfx-natur')
const SOURCES_HEADING = SET === 'prd02' ? '**Natur PRD-02 — Sorter affaldet, Årstidstræet, Fra æg til frø**' : SET === 'prd03' ? '**Natur PRD-03 — Synker eller flyder?, Let eller tung**' : '**Natur PRD-01 — Hvor bor dyret?**'
const SRC_OUT = path.join(ROOT, 'art-src', 'sfx', 'natur')
const CUE_OUT = path.join(ROOT, 'public', 'sounds', 'ui')
const SOURCES_MD = path.join(ROOT, 'art-src', 'sfx', 'SOURCES.md')
// The house answer cue (`correct.mp3`) measures -21.9 LUFS and the boat horn -22: match them, so an
// animal never jumps out of (or hides under) the rest of the mix.
const TARGET_LUFS = -22
const CLIP_S = 1.4
const PER_CUE = 4
// `--only a,b --per 8`: widen the search for named cues, MERGING into the existing candidates.json.
const argOf = (flag) => { const i = process.argv.indexOf(flag); return i > 0 ? process.argv[i + 1] : undefined }
const ONLY = argOf('--only')?.split(',')
const PER = Number(argOf('--per') ?? PER_CUE)

/** Cue id → English search phrase. Animals with a call of their own, then the five habitat sounds. */
const QUERIES = {
  egern: ['squirrel chatter', 'squirrel'], pindsvin: ['hedgehog', 'hedgehog snuffle', 'hedgehog eating'], raadyr: ['roe deer', 'deer bark', 'deer call'],
  raev: ['fox bark', 'fox', 'red fox', 'Vulpes vulpes', 'fox scream'], ugle: ['tawny owl hoot', 'owl hoot', 'owl'], spaette: ['woodpecker drumming', 'woodpecker'],
  ko: ['cow moo', 'cow'], gris: ['pig oink', 'pig grunt', 'pig'], faar: ['sheep baa', 'sheep'], hest: ['horse neigh', 'horse whinny'],
  hoene: ['hen clucking', 'chicken cluck', 'hen'], ged: ['goat bleat', 'goat'], hval: ['whale song', 'whale', 'humpback whale', 'whale call'],
  delfin: ['dolphin', 'dolphin whistle', 'dolphins', 'dolphin echolocation', 'porpoise'], sael: ['seal bark', 'seal', 'sea lion', 'grey seal', 'harbor seal', 'seal colony'], maage: ['seagull call', 'seagull', 'gull'],
  strandskade: ['oystercatcher', 'Haematopus ostralegus', 'shorebird', 'wader bird', 'redshank', 'curlew'], svane: ['swan', 'swan wings'], ulv: ['wolf howl', 'wolf'], kylling: ['chick peep', 'chicks chirping', 'baby chicken'], froe: ['frog croak', 'frog'],
  guldsmed: ['dragonfly', 'insect wings', 'insect buzz', 'flying insect', 'bee buzz', 'fly buzzing'], trane: ['common crane', 'Grus grus', 'crane bird', 'cranes calling', 'cranes flying'],
  'habitat-skov': ['leaves rustle', 'forest footsteps leaves'], 'habitat-hav': ['underwater bubbles', 'bubbles water'],
  'habitat-strand': ['waves pebbles', 'small waves', 'beach waves', 'shore waves', 'waves lapping', 'gentle waves', 'sea shore'], 'habitat-soe': ['water plop', 'water splash'],
  'habitat-mose': ['mud bubbles', 'mud squelch', 'swamp', 'bog', 'boots mud', 'squelch'],
  // Natur PRD-02 (§2.1): the material sound IS the verdict, one per bin; one sound per season; one chime.
  'affald-mad': ['food plop', 'squish soft', 'wet plop', 'compost drop'], 'affald-papir': ['paper rustle', 'paper crumple', 'newspaper'],
  'affald-plast': ['plastic crinkle', 'plastic bag', 'plastic bottle crush'], 'affald-glas': ['glass clink', 'bottle clink', 'glass jar'],
  'affald-metal': ['tin can drop', 'metal clank', 'can drop'], 'affald-rest': ['bag thud', 'soft thud', 'trash bag drop'],
  'affald-farligt': ['box latch click', 'lid click', 'latch close'],
  'aarstid-foraar': ['birdsong spring', 'blackbird song', 'songbird'], 'aarstid-sommer': ['bee buzz', 'bees summer', 'bumblebee'],
  'aarstid-efteraar': ['dry leaves rustle', 'autumn leaves', 'leaves crunch'], 'aarstid-vinter': ['winter wind soft', 'cold wind', 'wind howl soft'],
  'livet-chime': ['chime ascending', 'magic chime', 'glockenspiel ascending', 'success chime'],
  // Natur PRD-03: the test's own sounds (one press = one sound) + the wrong guess's surprise (§4.3).
  'flyder-plop': ['water plop', 'small splash', 'drop in water'], 'flyder-bobler': ['underwater bubbles', 'splash bubbles', 'sink bubbles'],
  'vaegt-knirk': ['wood creak', 'seesaw creak', 'wooden creak short'], 'vaegt-dunk': ['wood thud', 'wooden knock', 'wood block drop'],
  // Never a voice: "surprised oh" searches return English exclamations (2026-12-20).
  'forsoeg-hov': ['boing', 'slide whistle', 'jaw harp boing', 'spring boing'],
}

/** Every cue the set needs, derived from its data tables — a new animal/bin/season can't silently lack one. */
export const neededCues = () =>
  SET === 'prd02' ? [...AFFALD_SOUND_CUES, ...AARSTID_SOUND_CUES, ...LIVET_SOUND_CUES]
  : SET === 'prd03' ? [...FLYDER_SOUND_CUES, ...VAEGT_SOUND_CUES, ...FORSOEG_SOUND_CUES]
  : [...NATUR_SOUND_CUES]

const danishName = (cue) => {
  if (cue.startsWith('affald-')) return `lyd: ${FRACTIONS[cue.slice(7)].name}`
  if (cue.startsWith('aarstid-')) return `lyd: ${SEASONS[cue.slice(8)].name}`
  if (cue === 'livet-chime') return 'lyd: livets ring (klokkespil)'
  const prd03 = { 'flyder-plop': 'lyd: flyder (plop)', 'flyder-bobler': 'lyd: synker (bobler)', 'vaegt-knirk': 'lyd: vippen knirker', 'vaegt-dunk': 'lyd: vippen lander', 'forsoeg-hov': 'lyd: overraskelse (hov!)' }
  if (prd03[cue]) return prd03[cue]
  if (cue.startsWith('habitat-')) return `lyd: ${HABITATS[cue.slice(8)].name}`
  const a = ANIMALS.find((x) => x.id === cue)
  return a ? `${a.article} ${a.name}` : cue
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function api(url) {
  const key = process.env.FREESOUND_API_KEY
  if (!key) throw new Error('FREESOUND_API_KEY is not set — run with --env-file=.env.local')
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(`${url}&token=${encodeURIComponent(key)}`)
    if (res.ok) return res.json()
    if (res.status === 429 || res.status >= 500) {
      await sleep(5000 * (attempt + 1))
      continue
    }
    throw new Error(`Freesound answered ${res.status} for a search (not retried)`)
  }
  throw new Error('Freesound kept rate-limiting / failing — UNKNOWN, try again later')
}

async function search(query, keep = PER_CUE) {
  const filter = encodeURIComponent('license:"Creative Commons 0" duration:[0.4 TO 20]')
  const fields = 'id,name,username,license,duration,previews,url,avg_rating,num_ratings,num_downloads,tags'
  const url = `https://freesound.org/apiv2/search/text/?query=${encodeURIComponent(query)}&filter=${filter}&fields=${fields}&page_size=40&sort=score`
  const json = await api(url)
  const bad = /music|loop|synth|remix|imitat|impression|cartoon|\btoy\b|human|kid|child|game/i
  return json.results
    .filter((r) => r.license === 'http://creativecommons.org/publicdomain/zero/1.0/' || /publicdomain\/zero/.test(r.license))
    .filter((r) => !bad.test(r.name) && !(r.tags ?? []).some((t) => bad.test(t)))
    .map((r) => ({ ...r, score: (r.avg_rating || 2.5) * Math.log10(10 + r.num_downloads) * (r.num_ratings ? 1 : 0.8) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, keep)
}

async function download(url, to) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`preview download ${res.status}`)
  await writeFile(to, Buffer.from(await res.arrayBuffer()))
}

/** Mono float PCM at 16 kHz, just for finding the loudest window. */
function decode(file) {
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpegPath, ['-v', 'error', '-i', file, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'])
    const chunks = []
    p.stdout.on('data', (c) => chunks.push(c))
    p.on('error', reject)
    p.on('close', () => {
      const buf = Buffer.concat(chunks)
      resolve(new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.length / 4)))
    })
  })
}

/** Start (s) of the CLIP_S window with the most energy, nudged back to just before its onset. */
async function loudestStart(file) {
  const pcm = await decode(file)
  const sr = 16000
  const hop = sr / 50 // 20 ms frames
  const frames = []
  for (let i = 0; i + hop <= pcm.length; i += hop) {
    let s = 0
    for (let j = i; j < i + hop; j++) s += pcm[j] * pcm[j]
    frames.push(s)
  }
  const win = Math.round(CLIP_S * 50)
  if (frames.length <= win) return 0
  let sum = frames.slice(0, win).reduce((x, y) => x + y, 0)
  let best = sum, bestAt = 0
  for (let k = win; k < frames.length; k++) {
    sum += frames[k] - frames[k - win]
    if (sum > best) { best = sum; bestAt = k - win + 1 }
  }
  // Back up to the onset: the first frame (within 0.3 s before) under 5% of the window's peak frame.
  const peak = Math.max(...frames.slice(bestAt, bestAt + win))
  let start = bestAt
  while (start > 0 && bestAt - start < 15 && frames[start - 1] > peak * 0.05) start--
  return Math.max(0, start / 50 - 0.03)
}

async function lufs(file) {
  const { stderr } = await run(ffmpegPath, ['-hide_banner', '-i', file, '-af', 'ebur128', '-f', 'null', '-'], { maxBuffer: 1 << 26 })
  const m = [...stderr.matchAll(/I:\s+(-?\d+(?:\.\d+)?) LUFS/g)].pop()
  return m ? Number(m[1]) : null
}

/** Cut CLIP_S from `start`, fade, level to TARGET_LUFS, limit peaks, mono 96 kbps MP3. */
async function bake(src, out) {
  const start = await loudestStart(src)
  const cut = `atrim=start=${start.toFixed(3)}:duration=${CLIP_S},asetpts=PTS-STARTPTS,afade=t=in:d=0.015,afade=t=out:st=${(CLIP_S - 0.25).toFixed(2)}:d=0.25`
  const tmp = `${out}.tmp.wav`
  await run(ffmpegPath, ['-hide_banner', '-y', '-i', src, '-af', cut, '-ac', '1', '-ar', '44100', tmp])
  const measured = await lufs(tmp)
  const gain = measured == null || !Number.isFinite(measured) ? 0 : TARGET_LUFS - measured
  await run(ffmpegPath, ['-hide_banner', '-y', '-i', tmp, '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=0.95`, '-ac', '1', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '96k', out])
  await run(process.platform === 'win32' ? 'cmd' : 'rm', process.platform === 'win32' ? ['/c', 'del', '/q', tmp] : ['-f', tmp])
  return { start, measured }
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

async function phase1() {
  await mkdir(path.join(AUDITION, 'raw'), { recursive: true })
  const cues = neededCues()
  const missingQuery = cues.filter((c) => !QUERIES[c])
  if (missingQuery.length) throw new Error(`no search phrase for: ${missingQuery.join(', ')}`)
  const prev = existsSync(path.join(AUDITION, 'candidates.json')) ? JSON.parse(await readFile(path.join(AUDITION, 'candidates.json'), 'utf8')) : {}
  const manifest = ONLY ? prev : {}
  const report = []
  for (const cue of cues) {
    if (ONLY && !ONLY.includes(cue)) continue
    const have = new Set((manifest[cue] ?? []).map((c) => c.id))
    // Try each phrase in turn, de-duplicating, until PER_CUE candidates are found.
    let hits = []
    try {
      for (const q of QUERIES[cue]) {
        for (const h of await search(q, PER * 2)) if (hits.length < PER && !have.has(h.id) && !hits.some((x) => x.id === h.id)) hits.push(h)
        await sleep(1100)
        if (hits.length >= PER) break
      }
    } catch (e) {
      report.push(`${cue}: UNKNOWN — ${e.message}`)
      continue
    }
    manifest[cue] = manifest[cue] ?? []
    for (const h of hits) {
      const raw = path.join(AUDITION, 'raw', `${cue}-${h.id}.mp3`)
      const out = path.join(AUDITION, `${cue}-${h.id}.mp3`)
      try {
        if (!existsSync(raw)) await download(h.previews['preview-hq-mp3'], raw)
        await bake(raw, out)
        manifest[cue].push({ id: h.id, name: h.name, user: h.username, url: h.url, license: h.license, duration: h.duration, rating: h.avg_rating, downloads: h.num_downloads, file: path.basename(out) })
      } catch (e) {
        report.push(`${cue} #${h.id}: skipped — ${e.message}`)
      }
    }
    report.push(`${cue.padEnd(16)} ${manifest[cue].length} candidate(s)`)
    await sleep(1100)
  }
  await writeFile(path.join(AUDITION, 'candidates.json'), JSON.stringify(manifest, null, 2))
  await writeFile(path.join(AUDITION, 'picker.html'), pickerHtml(manifest))
  console.log(report.join('\n'))
  console.log(`\nOpen ${path.join(AUDITION, 'picker.html')} and pick one per sound.`)
}

function pickerHtml(manifest, evaluation = {}, recommended = {}) {
  const evalOf = (cue, id) => (evaluation[cue] ?? []).find((e) => String(e.id) === String(id))
  const rows = Object.entries(manifest).map(([cue, list]) => `
  <section data-cue="${cue}"><h2>${esc(danishName(cue))}</h2><div class="row">
  ${[...list].sort((x, y) => (String(y.id) === String(recommended[cue])) - (String(x.id) === String(recommended[cue]))).map((c) => { const e = evalOf(cue, c.id); const rec = String(recommended[cue]) === String(c.id); return `<label class="card${rec ? ' rec' : ''}"><input type="radio" name="${cue}" value="${c.id}"${rec ? ' data-rec' : ''}>
    ${rec ? '<b>Anbefalet</b>' : ''}<audio controls preload="none" src="${esc(c.file)}"></audio>
    <small>${esc(c.name)} · ${esc(c.user)}${e ? ` · ${e.verdict === 'good' ? 'god' : e.verdict === 'maybe' ? 'måske' : 'svag'} (genkendt ${Math.round(e.target * 100)}%, støj ${e.snr} dB)` : ''}</small></label>` }).join('')}
  <label class="card none"><input type="radio" name="${cue}" value="none"> Ingen er gode</label>
  </div></section>`).join('')
  return `<!doctype html><html lang="da"><meta charset="utf-8"><title>Natur-lyde — vælg</title>
<style>body{font-family:system-ui,sans-serif;margin:24px;background:#f6f4ee;color:#222}h1{margin:0 0 4px}
section{background:#fff;border-radius:12px;padding:12px 16px;margin:12px 0;box-shadow:0 1px 4px #0002}
h2{margin:0 0 8px;font-size:18px}.row{display:flex;flex-wrap:wrap;gap:10px}
.card{display:flex;flex-direction:column;gap:4px;padding:8px;border:2px solid #ddd;border-radius:10px;max-width:320px;cursor:pointer}
.card:has(input:checked){border-color:#2e7d32;background:#eef7ee}.rec b{color:#2e7d32}.none{justify-content:center}
#bar{position:sticky;bottom:0;background:#222;color:#fff;padding:12px;border-radius:10px;display:flex;gap:12px;align-items:center}
button{font-size:16px;padding:8px 16px;border-radius:8px;border:0;background:#2e7d32;color:#fff;cursor:pointer}</style>
<h1>Natur-lyde</h1><p>Den anbefalede lyd er allerede valgt og ligger i appen nu. Lyt, skift kun hvis en anden er bedre, og tryk “Gem valg” til sidst.</p>
${rows}
<div id="bar"><span id="count"></span><button id="save">Gem valg</button></div>
<script>
const KEY='natur-sfx-picks';const picks=JSON.parse(localStorage.getItem(KEY)||'{}');document.querySelectorAll('input[data-rec]').forEach(i=>{if(!(i.name in picks))picks[i.name]=i.value});
const cues=[...document.querySelectorAll('section')].map(s=>s.dataset.cue);
for(const [c,v] of Object.entries(picks)){const i=document.querySelector('input[name="'+c+'"][value="'+v+'"]');if(i)i.checked=true}
const upd=()=>{document.getElementById('count').textContent=Object.keys(picks).length+' af '+cues.length+' valgt'};upd();
document.addEventListener('change',e=>{if(e.target.type==='radio'){picks[e.target.name]=e.target.value;localStorage.setItem(KEY,JSON.stringify(picks));upd()}});
document.addEventListener('play',e=>{document.querySelectorAll('audio').forEach(a=>{if(a!==e.target)a.pause()})},true);
document.getElementById('save').onclick=()=>{const b=new Blob([JSON.stringify(picks,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='natur-sfx-picks.json';a.click()};
</script></html>`
}

async function phase2(picksFile) {
  const picks = JSON.parse(await readFile(picksFile, 'utf8'))
  const manifest = JSON.parse(await readFile(path.join(AUDITION, 'candidates.json'), 'utf8'))
  await mkdir(SRC_OUT, { recursive: true })
  const rows = []
  const missing = []
  for (const cue of neededCues()) {
    const pick = picks[cue]
    const c = (manifest[cue] ?? []).find((x) => String(x.id) === String(pick))
    if (!c) { missing.push(cue); continue }
    const raw = path.join(AUDITION, 'raw', `${cue}-${c.id}.mp3`)
    const keep = path.join(SRC_OUT, `${cue}-src.mp3`)
    await copyFile(raw, keep)
    const out = path.join(CUE_OUT, `natur-${cue}.mp3`)
    const { start } = await bake(keep, out)
    const after = await lufs(out)
    console.log(`  natur-${cue}.mp3  ${(await stat(out)).size >> 10} KB  ${after} LUFS  (from ${start.toFixed(2)} s of #${c.id})`)
    rows.push(`| \`public/sounds/ui/natur-${cue}.mp3\` | Freesound #${c.id} "${c.name.replace(/\|/g, '/')}" by ${c.user} — ${c.url} — source kept as \`art-src/sfx/natur/${cue}-src.mp3\` (HQ preview) | \`${c.name.replace(/\|/g, '/')}\` | CC0 (API licence field ${c.license}) |`)
  }
  if (rows.length) {
    // Re-running REPLACES this set's block (up to the next Natur block or the end), so a re-pick never
    // duplicates rows and never touches the other set's block.
    const md = await readFile(SOURCES_MD, 'utf8')
    const at = md.indexOf(`\n${SOURCES_HEADING}`)
    if (at >= 0) {
      const next = md.indexOf('\n**Natur PRD-', at + 1)
      await writeFile(SOURCES_MD, md.slice(0, at).replace(/\s+$/, '') + '\n' + (next >= 0 ? md.slice(next) : ''))
    }
    await appendFile(SOURCES_MD, `\n${SOURCES_HEADING} Found by \`scripts/fetch-natur-sfx.mjs\` (Freesound API, CC0 filter), shortlisted by a CLAP zero-shot score + a title check, picked (owner confirms by ear in \`picker.html\`), cut to the loudest ${CLIP_S} s and levelled to ${TARGET_LUFS} LUFS by the same script.\n\n| shipped file | source | original file | licence |\n|---|---|---|---|\n${rows.join('\n')}\n`)
  }
  if (missing.length) console.log(`\nNo pick for: ${missing.join(', ')} — these stay without a sound for now.`)
}

if (process.argv.includes('--picker')) {
  const rd = async (f) => (existsSync(path.join(AUDITION, f)) ? JSON.parse(await readFile(path.join(AUDITION, f), 'utf8')) : {})
  await writeFile(path.join(AUDITION, 'picker.html'), pickerHtml(await rd('candidates.json'), await rd('evaluation.json'), await rd('auto-picks.json')))
  console.log(`picker rebuilt: ${path.join(AUDITION, 'picker.html')}`)
  process.exit(0)
}
const applyAt = process.argv.indexOf('--apply')
if (applyAt > 0) await phase2(process.argv[applyAt + 1])
else await phase1()
