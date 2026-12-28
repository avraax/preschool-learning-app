// Many children at once play Min egen terning with a drawn cube, from the first look to the last turn (`drawnChild.ts`).
// This is how the camera game is measured: before anything in `cube/scan/` or `cubeAsks.ts` is changed, and after.
//   node --import ./scripts/js-to-ts-resolve.mjs .claude/skills/ui-screenshot/cube-many-solves.mjs [first] [count] [rough 0-1] [glare] [out dir]
// CUBE_AT=<folder>: another copy of the project (an older version, to compare with). CUBE_JOBS: at once (half the cores).
// CUBE_EVERY=300: a slow device's pictures; 20: the owner's iPad (it takes five times as long). CUBE_UPRIGHT=1: the camera stands upright.
// CUBE_FAR=3: held three times as far away as usual (60 cm); CUBE_STAYS=1: and it does not come nearer when asked.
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
  console.log(JSON.stringify(playWhole(+process.env.CUBE_ONE, { rough: +rough, glare: +glare, every: +(process.env.CUBE_EVERY ?? 100), upright: !!process.env.CUBE_UPRIGHT, far: +(process.env.CUBE_FAR ?? 1), stays: !!process.env.CUBE_STAYS }, shortSolve, 600_000, () => performance.now() < until)))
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
  console.log(`${all.length} children: home ${ends('home')}, FALSE HOME ${ends('false home')}, unfinished ${ends('unfinished')} | turns ${sum('turns')}: late ${sum('late')}, untrue ${sum('untrue')} | wrong cubes ${sum('wrongCubes')}, lost ${sum('lost')} | scan ${middle('scanned', 0.5)} s, 9 of 10 in ${middle('scanned', 0.9)} s`)
  const waits = all.flatMap((r) => r.waits ?? []).sort((a, b) => a - b), at = (p) => waits[Math.floor(p * (waits.length - 1))]?.toFixed(1)
  if (waits.length) console.log(`a turn is seen after ${at(0.5)} s, 9 of 10 within ${at(0.9)} s, the slowest ${at(1)} s`)
  console.log(`look at: ${all.filter((r) => r.end !== 'home' || r.untrue || r.wrongCubes || r.lost || r.late > 1).sort((a, b) => a.seed - b.seed).map((r) => r.seed + (r.end === 'home' ? '' : '!')).join(' ')}   (${out})`)
}
