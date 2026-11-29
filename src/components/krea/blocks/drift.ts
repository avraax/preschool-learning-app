// FLOATING pieces drift on the pond (owner 2026-11-29: "float around slowly and also look good and natural.
// And at the same time being able to tap and move/delete"). Pure: where a floater is DRAWN at time t, as an
// offset from its cell. The world never changes - the piece keeps its cell, so a tap, the eraser, a move,
// undo and the session see exactly what they did before; only the drawing wanders, and only a little.
//
//   - A slow, never-repeating wander (two sine waves at unrelated rates, phase from the cell) inside the
//     cell, reaching out over a neighbour cell only where that neighbour is open water - never over the bank,
//     never into another floater's patch.
//   - A gentle sway of the heading round the piece's facing (a tap still turns it), a small bob, and for the
//     boat a slight roll. The fish circles below the surface, heading along its circle.
//   - `settle` (0..1) scales it all: a piece just placed or moved eases in instead of jumping.

import type { BlockKind } from './blockKinds.ts'

export interface Drift {
  dx: number
  dz: number
  /** Up/down, cells. */
  dy: number
  /** Extra heading, radians, added to the facing (or, for a circling fish, its heading along the circle). */
  yaw: number
  /** Roll about the heading, radians (the boat). */
  roll: number
}

/** `roams`: it swims from cell to cell across the pond, resting `rest` ms (min, max) between swims of `swimMs`. */
type Style = { reach: number; period: number; sway: number; bob: number; roll: number; circle?: boolean; roams?: boolean; rest: [number, number]; swimMs: number }

/** Who floats, and how. Everything else standing in the pond stands on its bottom. */
export const DRIFTERS: Partial<Record<BlockKind, Style>> = {
  duck: { reach: 0.2, period: 19, sway: 0.45, bob: 0.008, roll: 0, roams: true, rest: [6000, 14000], swimMs: 3600 },
  boat: { reach: 0.18, period: 26, sway: 0.25, bob: 0.012, roll: 0.05, roams: true, rest: [9000, 18000], swimMs: 5200 },
  fish: { reach: 0.2, period: 11, sway: 0, bob: 0.004, roll: 0, circle: true, roams: true, rest: [4000, 9000], swimMs: 2600 },
  // The frog sits on its spot (a frog in a pond waits), only bobbing.
  frog: { reach: 0, period: 7, sway: 0.08, bob: 0.006, roll: 0, rest: [0, 0], swimMs: 0 },
}

export const isDrifter = (k: BlockKind): boolean => k in DRIFTERS

/** How far the drawing may reach towards a side: inside the cell only, unless the neighbour is free water. */
export const NEAR_EDGE = 0.05

const hash = (x: number, z: number) => {
  const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453
  return h - Math.floor(h)
}

/**
 * The drift of a floater in cell (x, z) at `t` seconds. `free(dx, dz)`: may it reach over the neighbour that
 * way (open water, no other floater)? `settle` 0..1 eases it in.
 */
export function driftAt(kind: BlockKind, x: number, z: number, t: number, free: (dx: number, dz: number) => boolean, settle = 1): Drift {
  const st = DRIFTERS[kind]
  if (!st || settle <= 0) return { dx: 0, dz: 0, dy: 0, yaw: 0, roll: 0 }
  const ph = hash(x, z) * Math.PI * 2
  const w = (Math.PI * 2) / st.period
  const limit = (s: number, along: 'x' | 'z') => st.reach * (free(along === 'x' ? Math.sign(s) : 0, along === 'z' ? Math.sign(s) : 0) ? 1 : NEAR_EDGE / Math.max(st.reach, NEAR_EDGE))
  let sx: number, sz: number, yaw: number
  if (st.circle) {
    // Round and round, heading along the circle.
    const a = w * t + ph
    sx = Math.cos(a)
    sz = Math.sin(a)
    yaw = -a
  } else {
    // Two rates that never line up: a wander that never repeats the same loop.
    sx = Math.sin(w * t + ph)
    sz = Math.sin(w * 0.73 * t + ph * 1.7)
    yaw = st.sway * Math.sin(w * 0.41 * t + ph * 2.3)
  }
  const dx = sx * limit(sx, 'x')
  const dz = sz * limit(sz, 'z')
  return {
    dx: dx * settle,
    dz: dz * settle,
    dy: st.bob * Math.sin(t * 2.1 + ph * 3) * settle,
    yaw: yaw * settle,
    roll: st.roll * Math.sin(t * 1.3 + ph) * settle,
  }
}

/** Ease-in for a piece just placed or moved: 0 → 1 over `ms`, smooth at both ends. */
export const settleAt = (sinceMs: number, ms = 2000): number => {
  const u = Math.max(0, Math.min(1, sinceMs / ms))
  return u * u * (3 - 2 * u)
}
