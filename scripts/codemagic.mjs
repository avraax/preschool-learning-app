// Start, watch and read Codemagic builds from this machine, so nobody copy-pastes a log out of a browser.
// The how-to for a session is `.claude/skills/codemagic/SKILL.md`; this header is why it is shaped so.
//
//   node scripts/codemagic.mjs check                 does the token work, and is the app visible?
//   node scripts/codemagic.mjs list [n]              newest builds, both workflows
//   node scripts/codemagic.mjs start staging         start ios-staging on master
//   node scripts/codemagic.mjs start release --confirm-production
//   node scripts/codemagic.mjs status [buildId]      one build and its steps (default: the newest)
//   node scripts/codemagic.mjs watch [buildId]       wait until it ends; prints the log if it failed
//   node scripts/codemagic.mjs log [buildId] [step]  failing lines of a step (default: every failed step)
//
// EXIT CODES ARE THREE, not two: 0 = good, 1 = the BUILD failed, 2 = could not find out (no token, network,
// rate limit, refused). A 2 is UNKNOWN and must never be reported as a failed build.
//
// THE TOKEN never enters the repo or a chat: it is read from CM_API_TOKEN, else from the file below. Not
// `.env.local`, because `vercel env pull` overwrites that file. It is a personal token with the whole
// account's rights, so it is never printed.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const API = 'https://codemagic.io/api/v3'
const TOKEN_PATH = process.env.CM_API_TOKEN_PATH || 'C:/Users/AllanBrinkVraa/Documents/Codemagic/token.txt'
const REPO = 'preschool-learning-app'
const BRANCH = 'master'
const WORKFLOWS = { staging: 'ios-staging', release: 'ios-release' }
const ENDED = ['finished', 'failed', 'canceled', 'timeout', 'skipped']
const POLL_MS = 30_000
const WATCH_LIMIT_MS = 90 * 60_000 // the workflows cap at 60 min; the rest is queueing
const LOG_BYTES = 65_536 // the v3 API's maximum, counted from the END of the log
// What a failure looks like in our steps: node's test runner, tsc, xcodebuild, npm, Apple's upload.
const FAILURE = /^\s*not ok |error TS\d+|\berror:|\bERROR\b|npm ERR!|npm error|\*\* .* FAILED \*\*/

class Unknown extends Error {}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function token() {
  const t = process.env.CM_API_TOKEN || (existsSync(TOKEN_PATH) ? readFileSync(TOKEN_PATH, 'utf8') : '')
  const clean = t.replace(/^\uFEFF/, '').trim()
  if (!clean) throw new Unknown(`no Codemagic token. Paste it into ${TOKEN_PATH} (Codemagic → Account settings → API token).`)
  return clean
}

async function api(path, { method = 'GET', body } = {}) {
  let r
  try {
    r = await fetch(API + path, {
      method,
      headers: { 'x-auth-token': token(), ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    })
  } catch (e) {
    if (e instanceof Unknown) throw e
    throw new Unknown(`${method} ${path}: ${e.message}`)
  }
  const text = await r.text()
  if (!r.ok) {
    const err = new Unknown(`${method} ${path} → ${r.status}: ${text.slice(0, 400)}`)
    err.status = r.status
    throw err
  }
  return text ? JSON.parse(text) : null
}

async function findApp() {
  const { data } = await api('/user/apps?page_size=100')
  const hits = data.filter((a) => !a.archived && a.name === REPO)
  if (hits.length !== 1) {
    throw new Unknown(`expected one Codemagic app for ${REPO}, found ${hits.length} (visible: ${data.map((a) => a.name).join(', ') || 'none'})`)
  }
  // The list is a summary without `team_id`, which the builds listing needs; only the app itself has it.
  return (await api(`/apps/${hits[0].id}`)).data
}

const recent = async (app, n = 10, query = '') =>
  (await api(`/teams/${app.team_id}/builds?app_id=${app.id}&page_size=${n}${query}`)).data

async function resolveId(id) {
  if (id) return id
  const [newest] = await recent(await findApp(), 1)
  if (!newest) throw new Unknown('no builds yet')
  return newest.id
}

const getBuild = async (id) => (await api(`/builds/${id}`)).data
const getSteps = async (id) => (await api(`/builds/${id}/actions?page_size=100`)).data

const line = (b) => [
  b.id, b.workflow.id.padEnd(11), `#${b.index}`.padEnd(5), b.status.padEnd(10),
  b.created_at.slice(0, 16).replace('T', ' '), (b.commit?.hash || '').slice(0, 8),
  (b.commit?.message || '').split('\n')[0].slice(0, 60),
].join('  ')

function printBuild(b, steps) {
  console.log(line(b))
  if (b.app_store_connect_status) console.log(`App Store Connect: ${b.app_store_connect_status}`)
  for (const a of b.artifacts || []) {
    if (a.type === 'ipa') console.log(`ipa: ${a.name}  version ${a.version_name} (${a.version_code})`)
  }
  for (const s of steps) console.log(`  ${(s.status || (s.started_at ? 'running' : '-')).padEnd(9)} ${s.name}`)
}

// v3 serves only the last 64 KB. The first log this script ever read was 358 KB with the one failing test in
// the middle, so the tail said "fail 1" and never which. The dashboard's older endpoint has all of it, but it
// is undocumented and may vanish: v3 stays as the fallback, and a cut log always says that it is cut.
async function fetchLog(id, step) {
  try {
    const r = await fetch(`https://api.codemagic.io/builds/${id}/step/${step.id}`, {
      headers: { 'x-auth-token': token() }, signal: AbortSignal.timeout(60_000),
    })
    const text = r.ok ? await r.text() : ''
    if (text) {
      // It is written for a web page: colours are <span> tags, and everything else is HTML-escaped.
      return { text: text.replace(/<\/?span[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;/g, "'").replace(/&amp;/g, '&') }
    }
  } catch { /* fall through to the documented endpoint */ }
  let log
  // `pending` = the step has not ended or its log is not uploaded yet; worth a short wait, not a verdict.
  for (let i = 0; i < 5; i++) {
    log = (await api(`/builds/${id}/actions/${step.id}/log?max_bytes=${LOG_BYTES}`)).data
    if (log.state !== 'pending') break
    await sleep(5_000)
  }
  if (log.state !== 'available') return { note: `log is ${log.state}` }
  return { text: log.text, note: log.truncated ? `CUT: only the last ${LOG_BYTES} of ${log.size} bytes, the cause may be missing` : '' }
}

async function printLogs(id, wanted) {
  const steps = await getSteps(id)
  const picked = wanted
    ? steps.filter((s) => s.id === wanted || s.name.toLowerCase().includes(wanted.toLowerCase()))
    : steps.filter((s) => s.status === 'failed')
  if (!picked.length) {
    console.log(wanted ? `no step matches "${wanted}"; steps: ${steps.map((s) => s.name).join(' | ')}` : 'no failed step in this build')
    return
  }
  for (const s of picked) {
    const { text, note } = await fetchLog(id, s)
    console.log(`\n===== ${s.name} [${s.status || 'not ended'}] =====`)
    if (note) console.log(`(${note})`)
    if (!text) continue
    const file = join(tmpdir(), `codemagic-${id}-${s.id}.log`)
    writeFileSync(file, text)
    const lines = text.split(/\r?\n/)
    console.log(`${note ? 'partial' : 'full'} log, ${lines.length} lines: ${file}`)
    // The failing places with some context, then the end. Capped, because a log can hold thousands.
    const show = new Set()
    lines.map((l, i) => (FAILURE.test(l) ? i : -1)).filter((i) => i >= 0).slice(0, 15)
      .forEach((i) => { for (let j = i - 1; j <= i + 14; j++) show.add(j) })
    for (let j = lines.length - 25; j < lines.length; j++) show.add(j)
    let prev = -1
    for (const j of [...show].filter((n) => n >= 0 && n < lines.length).sort((x, y) => x - y)) {
      if (j !== prev + 1) console.log('  ...')
      console.log(`${j + 1}: ${lines[j].slice(0, 400)}`)
      prev = j
    }
  }
}

async function start(which, flags) {
  const workflow = WORKFLOWS[which]
  if (!workflow) throw new Unknown('start what? `staging` or `release`')
  if (which === 'release' && !flags.has('--confirm-production')) {
    throw new Unknown('ios-release is the PRODUCTION app. Needs the owner\'s yes for this build, then --confirm-production')
  }
  // Codemagic builds what is on GitHub, never this disk, so an unpushed fix is silently absent from the build.
  const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim()
  git('fetch', '--quiet', 'origin', BRANCH)
  const unpushed = git('log', '--oneline', `origin/${BRANCH}..HEAD`)
  if (unpushed && !flags.has('--without-unpushed')) {
    throw new Unknown(`these commits are NOT pushed and would not be in the build:\n${unpushed}\nAsk the owner about pushing, or pass --without-unpushed`)
  }
  const app = await findApp()
  const busy = await recent(app, 5, `&workflow_id=${workflow}&status=building`)
  if (busy.length && !flags.has('--anyway')) {
    throw new Unknown(`${workflow} is already running:\n${busy.map(line).join('\n')}\nWatch that one, or pass --anyway`)
  }
  console.log(`building ${git('log', '-1', '--format=%h %s', `origin/${BRANCH}`)}`)
  const { data } = await api(`/apps/${app.id}/builds`, { method: 'POST', body: { workflow_id: workflow, branch: BRANCH } })
  console.log(`started ${workflow}: ${data.id}\nhttps://codemagic.io/app/${app.id}/build/${data.id}`)
}

async function watch(id) {
  const until = Date.now() + WATCH_LIMIT_MS
  let last = '', misses = 0
  while (Date.now() < until) {
    try {
      const b = await getBuild(id)
      misses = 0
      if (b.status !== last) console.log(`${new Date().toISOString().slice(11, 16)}Z ${b.status}`)
      last = b.status
      if (ENDED.includes(b.status)) {
        printBuild(b, await getSteps(id))
        if (b.status === 'finished') return 0
        // The build HAS failed, so a log we cannot fetch must not turn the answer into UNKNOWN.
        await printLogs(id).catch((e) => console.log(`could not read the log: ${e.message}`))
        return 1
      }
    } catch (e) {
      // A just-started build answers 404 for a moment (documented), and one lost poll says nothing about it.
      if (e.status === 401 || e.status === 403 || ++misses >= 10) throw e
    }
    await sleep(POLL_MS)
  }
  throw new Unknown(`still ${last || 'unseen'} after ${WATCH_LIMIT_MS / 60_000} minutes`)
}

const args = process.argv.slice(2)
const flags = new Set(args.filter((a) => a.startsWith('--')))
const [cmd, a1, a2] = args.filter((a) => !a.startsWith('--'))

try {
  if (cmd === 'check') {
    const app = await findApp()
    console.log(`connected: ${app.name} (${app.id})`)
  } else if (cmd === 'list') {
    for (const b of await recent(await findApp(), Number(a1) || 10)) console.log(line(b))
  } else if (cmd === 'start') await start(a1, flags)
  else if (cmd === 'status') {
    const id = await resolveId(a1)
    printBuild(await getBuild(id), await getSteps(id))
  } else if (cmd === 'watch') process.exitCode = await watch(await resolveId(a1))
  else if (cmd === 'log') await printLogs(await resolveId(a1), a2)
  else throw new Unknown('usage: check | list [n] | start staging|release | status [id] | watch [id] | log [id] [step]')
} catch (e) {
  console.error(`UNKNOWN: ${e.message}`)
  process.exitCode = 2
}
