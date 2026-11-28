// Byggeklodser's VIEW, kept with the build (owner 2026-11-28: "when anything has been done in this game the
// state should be the same when re-entering — not the default view, zoom, angle … only if something was
// done"). PURE: what is saved and how a stale or tampered value is refused. The game saves it beside the
// action list in `kreaSession` (session only, like the build — the privacy text says nothing is stored),
// and only while the build has actions: an untouched game opens on the default view.

import { clampPose, clampTarget, type Pose } from './cameraRig.ts'
import { BLOCK_KINDS, PIECE_TABS, type BlockKind, type PieceTab } from './blockKinds.ts'
import { PALETTE_13, type CrayonColor } from '../../../config/kreaPalette.ts'

export type BlockView = {
  /** The difficulty level it was saved on — a plate pose means nothing in the open world. */
  level: string
  pose: Pose
  tab: PieceTab
  held: { kind: BlockKind; color: CrayonColor }
}

export const serialiseView = (v: BlockView): string => JSON.stringify(v)

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

/** The saved view if it is whole and for this level, clamped to the camera's limits — else null. */
export const parseView = (raw: string | null, level: string, half: number): BlockView | null => {
  if (!raw) return null
  let v: Partial<BlockView>
  try {
    v = JSON.parse(raw)
  } catch {
    return null
  }
  if (!v || v.level !== level || !v.pose || !v.held) return null
  const p = v.pose
  if (![p.azimuth, p.tilt, p.zoom].every(finite) || (p.tx !== undefined && !finite(p.tx)) || (p.tz !== undefined && !finite(p.tz))) return null
  if (!(PIECE_TABS as readonly string[]).includes(v.tab as string)) return null
  if (!(BLOCK_KINDS as readonly string[]).includes(v.held.kind) || !(PALETTE_13 as readonly string[]).includes(v.held.color)) return null
  const pose = clampTarget(clampPose({ ...p }), half)
  return { level, pose, tab: v.tab as PieceTab, held: { kind: v.held.kind, color: v.held.color } }
}
