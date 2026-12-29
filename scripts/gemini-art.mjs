// Generate new app art through the Gemini API, so nobody copy-pastes prompts into gemini.google.com and
// saves files by hand. The how-to for a session is `.claude/skills/new-art/SKILL.md`; this header is why
// it is shaped so.
//
//   node scripts/gemini-art.mjs check                        does the key work? (free; cannot see the balance)
//   node scripts/gemini-art.mjs make <spec.mjs> [flags]      generate every image that is not on disk yet
//   node scripts/gemini-art.mjs manual <spec.mjs> [flags]    print the same batch to paste into gemini.google.com
//
//   --only a,b     just these ids          --force     regenerate files that already exist
//   --out <dir>    another output folder   --dry-run   show what would be made and what it costs
//   --max <n>      allow more than 24 images in one run
//
// ONE SPEC, TWO WAYS. A spec is a small module (`export default { out, refs, items }`), and `manual` prints
// it as the four-at-a-time green-screen prompts the Gemini app needs. So running out of credits changes who
// presses the button, never the prompts, and `optimize-theme-art.mjs` takes both kinds of file: it re-trims a
// transparent source and keys a green one.
//
// EXIT CODES: 0 = every image is on disk. 1 = Gemini refused or returned no image for some of them (change
// that prompt). 2 = could not find out (no key, network, rate limit). 3 = OUT OF CREDITS: the manual prompts
// for what is missing are printed.
//
// THE KEY is GEMINI_API_KEY in `.env.local`. It is sent only as a header and scrubbed from every error.
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, extname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import sharp from 'sharp'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const API = 'https://generativelanguage.googleapis.com/v1beta'
const MODEL = 'gemini-nano-banana-3' // the only one with real transparency (2026-12)
const USD = { '1K': 0.034, '2K': 0.05, '4K': 0.113 } // standard price per image, 2026-12
const MAX_PER_RUN = 24 // a typo in a spec must not be able to spend a month's credits
const PARALLEL = 3
const TRIES = 4
const SHEET_CELL = 320

const LOOK = 'soft-3D claymation style, Pixar-lite, rounded matte clay, soft top-left key light, gentle rim light, '
  + 'warm and child-safe, slight 3/4 top-down angle, no text or letters'

class Unknown extends Error {}
class OutOfCredits extends Error {}
class Refused extends Error {}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function key() {
  const file = join(ROOT, '.env.local')
  const raw = process.env.GEMINI_API_KEY
    || (existsSync(file) ? readFileSync(file, 'utf8').match(/^GEMINI_API_KEY=(.*)$/m)?.[1] : '')
  const clean = (raw ?? '').trim().replace(/^["']|["']$/g, '')
  if (!clean) {
    throw new Unknown('no GEMINI_API_KEY in .env.local (a `vercel env pull` deletes it). '
      + 'The owner makes one at https://aistudio.google.com/apikey and adds the line himself.')
  }
  return clean
}

async function call(path, body) {
  const k = key()
  let r
  let text
  try {
    r = await fetch(API + path, {
      method: body ? 'POST' : 'GET',
      headers: { 'x-goog-api-key': k, ...(body && { 'Content-Type': 'application/json', 'Api-Revision': '2026-05-20' }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(240_000),
    })
    text = await r.text()
  } catch (e) {
    throw Object.assign(new Unknown(`network: ${e.message}`), { retry: true })
  }
  if (r.ok) return JSON.parse(text)
  const why = `${r.status}: ${text.split(k).join('[KEY]').replace(/\s+/g, ' ').slice(0, 400)}`
  if (r.status === 402) throw new OutOfCredits(why)
  if (r.status === 400 && !/api key/i.test(why)) throw new Refused(why)
  throw Object.assign(new Unknown(why), { retry: r.status === 429 || r.status >= 500 })
}

// ---- the spec ----

async function loadSpec(path, flags) {
  if (!path) throw new Unknown('which spec? e.g. plans/natur/natur-04.art.mjs')
  const spec = (await import(pathToFileURL(resolve(path)).href)).default
  if (!spec?.items || !(flags.out ?? spec.out)) throw new Unknown(`${path} must export default { out, refs, items }`)
  const inRepo = (p) => (isAbsolute(p) ? p : join(ROOT, p))
  const refs = (spec.refs ?? []).map(inRepo)
  for (const f of refs) if (!existsSync(f)) throw new Unknown(`missing reference image ${f}`)
  const only = flags.only?.split(',')
  const unknown = only?.filter((id) => !spec.items[id]) ?? []
  if (unknown.length) throw new Unknown(`not in the spec: ${unknown.join(', ')}`)
  const items = Object.entries(spec.items)
    .filter(([id]) => !only || only.includes(id))
    // An item is its prompt, or { prompt, ...anything the spec sets } to differ from the batch.
    .map(([id, v]) => ({ aspect: '1:1', size: '1K', look: LOOK, scene: false, ...spec.defaults, ...(typeof v === 'string' ? { prompt: v } : v), id }))
  for (const i of items) {
    if (!/^[a-z0-9-]+$/i.test(i.id)) throw new Unknown(`"${i.id}": an id is a file name, so ASCII letters, digits and - only`)
    if (i.base && !existsSync(resolve(ROOT, i.base))) throw new Unknown(`${i.id}: missing drawing ${i.base}`)
    if (!USD[i.size]) throw new Unknown(`${i.id}: size must be ${Object.keys(USD).join(', ')}`)
  }
  return { out: inRepo(flags.out ?? spec.out), refs, items }
}

const target = (spec, item) => join(spec.out, `${item.id}.webp`)
// Any extension counts as done: a hand-made fallback arrives as .png or .jpg.
const isDone = (spec, item) => ['webp', 'png', 'jpg', 'jpeg'].some((x) => existsSync(join(spec.out, `${item.id}.${x}`)))

// ---- the API ----

const MIME = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' }

function apiPrompt(item, hasRefs) {
  // `base`: a drawing the picture must follow to the letter, where words were never enough (a cube, sticker by sticker).
  if (item.base) {
    const { base, ...rest } = item
    return `The FIRST image is an exact drawing of the subject: keep its shape, its position and every colour in it. ${apiPrompt(rest, false)}`
      + (hasRefs ? ' The other images show the clay material, lighting and softness to use; do not draw their subjects.' : '')
  }
  const refs = hasRefs
    ? ' Match the clay material, lighting, colour softness and rounded shapes of the reference images. They show the STYLE only: do not draw their subjects.'
    : ''
  // Never name a background colour here: any backdrop cue leaves a fringe on the transparent edge.
  return item.scene
    ? `${item.prompt}\n\nStyle: ${item.look}. A full-bleed picture, edge to edge.${refs}`
    : `${item.prompt}\n\nStyle: a single centered subject, ${item.look}.${refs} The subject is cut out and isolated on a transparent background: `
      + 'no scene, no sky, no ground, no surface, no cast shadow, nothing else in the picture. The whole subject is inside the frame with a margin around it.'
}

async function generate(item, refs) {
  const res = await call('/interactions', {
    model: MODEL,
    store: false,
    input: [
      ...[...(item.base ? [resolve(ROOT, item.base)] : []), ...refs].map((f) => ({ type: 'image', mime_type: MIME[extname(f).toLowerCase()], data: readFileSync(f).toString('base64') })),
      { type: 'text', text: apiPrompt(item, refs.length > 0) },
    ],
    response_format: {
      type: 'image', mime_type: 'image/png', aspect_ratio: item.aspect, image_size: item.size,
      background: item.scene ? 'opaque' : 'transparent',
    },
  })
  const parts = (res.steps ?? []).filter((s) => s.type === 'model_output').flatMap((s) => s.content ?? [])
  const image = parts.filter((p) => p.type === 'image' && p.data).at(-1)
  if (!image) throw new Refused(`no image came back (${res.status ?? 'no status'}) ${parts.map((p) => p.text ?? '').join(' ').slice(0, 300)}`)
  return Buffer.from(image.data, 'base64')
}

async function withRetry(fn) {
  for (let n = 1; ; n++) {
    try {
      return await fn()
    } catch (e) {
      if (!e.retry || n === TRIES) throw e
      await sleep(5_000 * 2 ** (n - 1))
    }
  }
}

// A cut-out that is not cut out (or is empty) would be wired in looking fine on a white page.
async function transparentShare(png) {
  const { data } = await sharp(png).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true })
  let clear = 0
  for (const a of data) if (a < 16) clear++
  return clear / data.length
}

// One picture of the whole batch on MAGENTA, where a halo, a leftover backdrop or a missing part shows.
async function contactSheet(files, outPath) {
  const cols = Math.min(4, files.length)
  const cells = await Promise.all(files.map(async (f, n) => ({
    input: await sharp(f).resize(SHEET_CELL, SHEET_CELL, { fit: 'contain', background: '#ff00ff' }).flatten({ background: '#ff00ff' }).png().toBuffer(),
    left: (n % cols) * SHEET_CELL, top: Math.floor(n / cols) * SHEET_CELL,
  })))
  mkdirSync(dirname(outPath), { recursive: true })
  await sharp({ create: { width: cols * SHEET_CELL, height: Math.ceil(files.length / cols) * SHEET_CELL, channels: 3, background: '#ff00ff' } })
    .composite(cells).png().toFile(outPath)
}

async function make(path, flags) {
  const spec = await loadSpec(path, flags)
  const todo = spec.items.filter((i) => flags.force || !isDone(spec, i))
  const usd = todo.reduce((sum, i) => sum + USD[i.size], 0)
  console.log(`${todo.length} to make, ${spec.items.length - todo.length} already on disk, about $${usd.toFixed(2)} → ${spec.out}`)
  if (flags['dry-run']) {
    for (const i of todo) console.log(`\n--- ${i.id} (${i.size}, ${i.aspect})\n${apiPrompt(i, spec.refs.length > 0)}`)
    return 0
  }
  const max = Number(flags.max ?? MAX_PER_RUN)
  if (!(todo.length <= max)) throw new Unknown(`that is more than ${max} images; pass --max ${todo.length} if the owner agreed to it`)
  mkdirSync(spec.out, { recursive: true })

  const queue = [...todo]
  const made = []
  const failed = [] // { item, error }
  let broke = null // an OutOfCredits stops the queue: every later call would fail the same way
  const worker = async () => {
    while (queue.length && !broke) {
      const item = queue.shift()
      try {
        const png = await withRetry(() => generate(item, spec.refs))
        const share = item.scene ? 0 : await transparentShare(png)
        if (!item.scene && (share < 0.05 || share > 0.98)) {
          throw new Refused(`the cut-out failed: ${(share * 100).toFixed(0)}% of the picture is transparent`)
        }
        await sharp(png).webp({ quality: 95, alphaQuality: 100, effort: 6 }).toFile(target(spec, item))
        made.push(item)
        console.log(`  ✓ ${item.id}${item.scene ? '' : `  (${(share * 100).toFixed(0)}% transparent)`}`)
      } catch (e) {
        if (e instanceof OutOfCredits) broke = e
        failed.push({ item, error: e })
        console.log(`  ✗ ${item.id}  ${e.message}`)
      }
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, worker))

  if (made.length) {
    const sheet = join(ROOT, 'tmp', 'gemini-art', 'sheet.png')
    await contactSheet(made.map((i) => target(spec, i)), sheet)
    console.log(`\nLook at the batch: ${sheet}\n  left to right, top to bottom: ${made.map((i) => i.id).join(', ')}`)
  }
  if (broke) {
    console.log('\nOUT OF CREDITS. The owner can buy more at https://aistudio.google.com (Dashboard → Billing), or make the rest by hand:\n')
    printManual({ ...spec, items: [...failed.map((f) => f.item), ...queue] })
    return 3
  }
  if (failed.some((f) => !(f.error instanceof Refused))) return 2
  return failed.length ? 1 : 0
}

// ---- the fallback: the Gemini app, by hand ----

// The long wording is deliberate: shorter ones came back as one collage (scene-assets.md).
const COUNT = ['', 'one', 'two', 'three', 'four']

// The Gemini app has no transparency, so a cut-out is asked for on the green screen the keyer removes.
function printManual(spec) {
  if (spec.refs.length) console.log(`Attach these to every message:\n${spec.refs.map((f) => `  ${f}`).join('\n')}\n`)
  console.log('Paste one block per message, all in the same chat. Save with right-click → "Save image as…" (NOT the')
  console.log(`download button) into ${spec.out}\nunder the file names listed below each block.\n`)
  const groups = Map.groupBy(spec.items, (i) => JSON.stringify([i.scene, i.look, i.aspect]))
  for (const group of groups.values()) {
    for (let n = 0; n < group.length; n += 4) {
      const four = group.slice(n, n + 4)
      const { scene, look, aspect } = four[0]
      const many = four.length > 1
      console.log('```')
      console.log(many
        ? `I need ${COUNT[four.length].toUpperCase()} SEPARATE IMAGES — ${COUNT[four.length]} individual image files, one per subject below. Do NOT combine them into one picture. Do NOT make a grid, collage, panel or contact sheet.\n`
        : 'I need ONE IMAGE.\n')
      console.log(scene
        ? `Style: ${look}, a full-bleed picture edge to edge, ${aspect}, highest resolution.`
        : `Style: single centered subject on its OWN full background, ${look}, flat solid #00FF00 background edge to edge, ${aspect}, highest resolution. No sky, no ground, no scene.`)
      if (spec.refs.length) console.log('Match the clay style and lighting of the attached references.')
      console.log()
      four.forEach((i, k) => console.log(`Image ${k + 1}: ${i.prompt}`))
      if (!scene) console.log('\nRemember: flat solid #00FF00 green behind every subject.')
      if (many) console.log(`${scene ? '\n' : ''}And ${COUNT[four.length]} separate image files, not one picture containing ${COUNT[four.length]}.`)
      console.log('```')
      console.log(`Save as: ${four.map((i) => `${i.id}.png`).join(', ')}\n`)
    }
  }
}

async function manual(path, flags) {
  const spec = await loadSpec(path, flags)
  const items = spec.items.filter((i) => flags.force || !isDone(spec, i))
  if (!items.length) console.log('every image in this spec is already on disk')
  else printManual({ ...spec, items })
  return 0
}

async function check() {
  const { models } = await call('/models?pageSize=1000')
  if (!models.some((m) => m.name === `models/${MODEL}`)) throw new Unknown(`the key works, but ${MODEL} is not offered any more`)
  console.log(`the key works and ${MODEL} is available (this cannot see the credit balance)`)
  return 0
}

const [command, ...rest] = process.argv.slice(2)
const flags = {}
const words = []
for (let n = 0; n < rest.length; n++) {
  if (!rest[n].startsWith('--')) words.push(rest[n])
  else if (['--force', '--dry-run'].includes(rest[n])) flags[rest[n].slice(2)] = true
  else if (['--only', '--out', '--max'].includes(rest[n]) && rest[n + 1]) flags[rest[n].slice(2)] = rest[++n]
  else {
    console.error(`unknown flag, or no value for it: ${rest[n]}`)
    process.exit(2)
  }
}
const commands = { check, make: () => make(words[0], flags), manual: () => manual(words[0], flags) }
if (!commands[command]) {
  console.error('usage: node scripts/gemini-art.mjs check | make <spec.mjs> | manual <spec.mjs>  (see the header)')
  process.exit(2)
}
try {
  process.exitCode = await commands[command]()
} catch (e) {
  console.error(`UNKNOWN: ${e.message}`)
  process.exitCode = 2
}
