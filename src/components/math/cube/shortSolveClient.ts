import type { CubeState } from './cubeModel'
import type { ShortRoute } from './shortSolve'
import type { SolveAsk } from './shortSolve.worker'

// The one way the screens ask for a short route. A worker where there is one; the same code on the page
// if the browser refuses it, because a slow answer is better than none.

let worker: Worker | null = null
let refused = false
let nextId = 1
const waiting = new Map<number, { ok: (r: ShortRoute) => void; no: (e: Error) => void }>()

function getWorker(): Worker | null {
  if (worker || refused) return worker
  try {
    worker = new Worker(new URL('./shortSolve.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    refused = true
    return null
  }
  worker.onmessage = (e: MessageEvent<{ id: number; route?: ShortRoute; error?: string }>) => {
    const w = waiting.get(e.data.id)
    waiting.delete(e.data.id)
    if (e.data.route) w?.ok(e.data.route)
    else if (e.data.error) w?.no(new Error(e.data.error))
  }
  worker.onerror = () => {
    refused = true
    worker?.terminate()
    worker = null
    waiting.forEach((w) => w.no(new Error('the solver could not start')))
    waiting.clear()
  }
  return worker
}

const onPage = async (cube: CubeState): Promise<ShortRoute> => (await import('./shortSolve')).shortSolve(cube)

/** Get the tables ready while the child is still showing the cube. */
export function warmSolver(): void {
  getWorker()?.postMessage({ id: 0, cube: null } satisfies SolveAsk)
}

export function solveShort(cube: CubeState): Promise<ShortRoute> {
  const w = getWorker()
  if (!w) return onPage(cube)
  const id = nextId++
  return new Promise<ShortRoute>((ok, no) => {
    waiting.set(id, { ok, no })
    w.postMessage({ id, cube } satisfies SolveAsk)
  }).catch((err) => {
    if (refused) return onPage(cube)
    throw err
  })
}

export function closeSolver(): void {
  worker?.terminate()
  worker = null
  waiting.clear()
}
