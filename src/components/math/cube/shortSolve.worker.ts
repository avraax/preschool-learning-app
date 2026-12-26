import { shortSolve } from './shortSolve.ts'

// The tables take a while the first time, and a frozen screen is what a child calls broken.
export interface SolveAsk { id: number; cube: string | null }

self.onmessage = (e: MessageEvent<SolveAsk>) => {
  const { id, cube } = e.data
  try {
    // `null` only warms the tables, with any cube that is not solved.
    const route = shortSolve(cube ?? WARM)
    self.postMessage({ id, route: cube ? route : null })
  } catch (err) {
    self.postMessage({ id, error: String(err) })
  }
}
/** One turn from solved. */
const WARM = 'UUFUUFUUFRRRRRRRRRFFDFFDFFDDDBDDBDDBLLLLLLLLLUBBUBBUBB'
