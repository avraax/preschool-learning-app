// Many children at once play Professorterning with a drawn cube, from the first look to the last turn (`drawnChild.ts`).
// This is how the camera game is measured: before anything in `cube/scan/` or `cubeAsks.ts` is changed, and after.
//   node --import ./scripts/js-to-ts-resolve.mjs .claude/skills/ui-screenshot/cube-many-solves.mjs [first] [count] [rough 0-1] [glare] [out dir]
// CUBE_AT=<folder>: another copy of the project (an older version, to compare with). CUBE_JOBS: at once (half the cores).
// CUBE_EVERY=300: a slow device's pictures; 20: the owner's iPad (it takes five times as long). CUBE_UPRIGHT=1: the camera stands upright.
// CUBE_FAR=3: held three times as far away as usual (60 cm); CUBE_STAYS=1: and it does not come nearer when asked.
// CUBE_FRONT=1: one side straight to the camera, as the owner holds it. CUBE_DEEP=3: only so many turns from whole, to try the ending many times.
// CUBE_LEARN=0.3: Lær; the child finds so many of the turns alone, and tries turns of its own. CUBE_TIMES=3: it has done each step so often
// before (how soon the help comes). CUBE_CHANGE=40: after so many turns it changes to Løs for a while, and back. A game is ~150 turns: CUBE_WALL=900.
// `CUBE_WALL`: so many seconds for one child (150); one that is not done by then is 'unfinished'. Each one's log lies in the out dir.
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const [first = '1', count = '20', rough = '0.5', glare = '0.25', out = join(tmpdir(), 'cube-solves')] = process.argv.slice(2)
const here = fileURLToPath(new URL('../../..', import.meta.url)), at = process.env.CUBE_AT ?? here, wall = +(process.env.CUBE_WALL ?? 150)

if (process.env.CUBE_ONE) {
  // The child itself is always today's: only the game may be an older one.
  const { playWhole } = await import(pathToFileURL(join(at, 'src/components/math/cube/drawnChild.ts')).href)
  const { shortSolve } = await import(pathToFileURL(join(here, 'src/components/math/cube/shortSolve.ts')).href)
  const until = performance.now() + wall * 1000
  console.log(JSON.stringify(playWhole(+process.env.CUBE_ONE, { rough: +rough, glare: +glare, every: +(process.env.CUBE_EVERY ?? 100), upright: !!process.env.CUBE_UPRIGHT, far: +(process.env.CUBE_FAR ?? 1), stays: !!process.env.CUBE_STAYS, front: !!process.env.CUBE_FRONT, deep: process.env.CUBE_DEEP ? +process.env.CUBE_DEEP : undefined, learns: process.env.CUBE_LEARN ? +process.env.CUBE_LEARN : undefined, times: +(process.env.CUBE_TIMES ?? 0), changes: +(process.env.CUBE_CHANGE ?? 0) }, shortSolve, process.env.CUBE_LEARN ? 3_600_000 : 600_000, () => performance.now() < until)))
} else {
  mkdirSync(out, { recursive: true })
  const seeds = Array.from({ length: +count }, (_, i) => +first + i), all = []
  const one = (seed) => new Promise((done) => {
    const p = spawn(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), first, count, rough, glare, out], { env: { ...process.env, CUBE_ONE: String(seed) }, stdio: ['ignore', 'pipe', 'inherit'] })
    let text = ''
    p.stdout.on('data', (d) => { text += d })
    p.on('close', () => { try { const r = JSON.parse(text); all.push(r); writeFileSync(join(out, `${seed}.txt`), r.log.join('\n')) } catch { console.log(`seed ${seed} broke: ${text.slice(0, 200)}`) } done() })
  })
  await Promise.all(Array.from({ length: +(process.env.CUBE_JOBS ?? Math.ceil(availableParallelism() / 2)) }, async () => { while (seeds.length) await one(seeds.shift()) }))
  const sum = (k) => all.reduce((n, r) => n + r[k], 0), ends = (e) => all.filter((r) => r.end === e).length, middle = (k, p) => all.map((r) => r[k]).sort((a, b) => a - b)[Math.min(all.length - 1, Math.floor(p * all.length))]?.toFixed(0)
  console.log(`${all.length} children: home ${ends('home')}, FALSE HOME ${ends('false home')}, unfinished ${ends('unfinished')} | turns ${sum('turns')}: late ${sum('late')}, untrue ${sum('untrue')}, made on a whole cube ${sum('past')} | wrong cubes ${sum('wrongCubes')}, lost ${sum('lost')} | scan ${middle('scanned', 0.5)} s, 9 of 10 in ${middle('scanned', 0.9)} s`)
  const waits = all.flatMap((r) => r.waits ?? []).sort((a, b) => a - b), at = (p) => waits[Math.floor(p * (waits.length - 1))]?.toFixed(1)
  if (waits.length) console.log(`a turn is seen after ${at(0.5)} s, 9 of 10 within ${at(0.9)} s, the slowest ${at(1)} s`)
  const ended = all.filter((r) => r.whole !== undefined && r.end === 'home').map((r) => r.whole).sort((a, b) => a - b), last = (p) => ended[Math.floor(p * (ended.length - 1))]?.toFixed(1)
  if (ended.length) console.log(`whole, and said so after ${last(0.5)} s, 9 of 10 within ${last(0.9)} s, the slowest ${last(1)} s`)
  if (process.env.CUBE_LEARN) console.log(`Lær: ${middle('seconds', 0.5)} s a game (9 of 10 in ${middle('seconds', 0.9)}), turns of its own ${sum('own')}, arrows ${sum('arrows')} of ${sum('turns')} turns, another hold asked for ${(sum('holds') / all.length).toFixed(1)} times, pieces paid ${middle('paid', 0)}-${middle('paid', 1)}, arrow and ring changed places ${sum('flips') || 0} times, steps ${(all.reduce((n, r) => n + r.steps.length, 0) / all.length).toFixed(1)}`)
  console.log(`look at: ${all.filter((r) => r.end !== 'home' || r.untrue || r.wrongCubes || r.lost || r.late > 1).sort((a, b) => a.seed - b.seed).map((r) => r.seed + (r.end === 'home' ? '' : '!')).join(' ')}   (${out})`)
}
