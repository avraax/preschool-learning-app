// The sync bookkeeping for the two MERGED side rows (accounts PRD-03 W3): the practice ledger
// (`practice/ledger`, per-entry max) and newSeen (`newSeen/seen`, set union). Krea is LWW and keeps its
// own book in `kreaSession`; these two are joins, so "which copy is newer" is the wrong question —
// every device holds part of the truth and a pull is always merged in, never chosen.
//
// Three numbers per child, persisted beside the store's own key:
//   changedAt  — the last LOCAL change (a recorded answer, an opened game)
//   ackedAt    — the `changedAt` the server last confirmed; dirty ⇔ changedAt > ackedAt
//   remoteSeen — the server's savedAt last merged in; a pull fetches the body only when it moved on
// Network-free and Node-importable (relative imports carry `.ts`).

import type { ItemKind, ProfileItemRow } from '../config/profileItems.ts'

export interface MergedSyncState {
  changedAt: number
  ackedAt: number
  remoteSeen: number
}

const EMPTY: MergedSyncState = { changedAt: 0, ackedAt: 0, remoteSeen: 0 }

const storage = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

/** What profileDataSync needs from a merged store. */
export interface MergedSide {
  readonly kind: ItemKind
  readonly key: string
  owner(): string | null
  /** The row to push, or null when nothing changed since the last ack. */
  dirtyRow(): ProfileItemRow | null
  /** The server savedAt this device last merged — the pull fetches only past it. */
  remoteSeen(): number
  /** Merge a server copy in (a join: never loses a local entry). */
  applyRemote(row: { value: string | null; savedAt: number }): void
  /**
   * The server confirmed `sentChangedAt`, answering `serverSavedAt` and, when it merged in entries this
   * device lacked, the joined `mergedValue`.
   */
  markAcked(sentChangedAt: number, serverSavedAt: number, mergedValue?: string | null): void
  /** The child was reset at `resetAt` (W4). */
  applyReset(resetAt: number): void
}

/** Persistence for one store's three numbers, keyed per child. */
export class MergedSyncBook {
  private readonly prefix: string
  /** Set by profileDataSync. Until then (and for a guest) nothing is recorded — guest storage is unchanged. */
  private syncs: () => boolean = () => false

  setSyncPolicy(syncs: () => boolean): void {
    this.syncs = syncs
  }

  constructor(prefix: string) {
    this.prefix = prefix
  }

  keyFor(profileId: string): string {
    return `${this.prefix}${profileId}`
  }

  read(profileId: string | null): MergedSyncState {
    if (!profileId) return { ...EMPTY }
    try {
      const raw = storage()?.getItem(this.keyFor(profileId))
      const p = raw ? (JSON.parse(raw) as Partial<MergedSyncState>) : null
      const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
      return { changedAt: n(p?.changedAt), ackedAt: n(p?.ackedAt), remoteSeen: n(p?.remoteSeen) }
    } catch {
      return { ...EMPTY }
    }
  }

  write(profileId: string | null, state: MergedSyncState): void {
    if (!profileId) return
    try {
      storage()?.setItem(this.keyFor(profileId), JSON.stringify(state))
    } catch {
      /* quota / private mode → the next change re-dirties it; the merge is a join, nothing is lost */
    }
  }

  /** A local change happened at `now`. Strictly increasing, so two changes in one ms still re-dirty. */
  touch(profileId: string | null, now: number): void {
    if (!profileId || !this.syncs()) return
    const s = this.read(profileId)
    s.changedAt = Math.max(now, s.changedAt + 1)
    this.write(profileId, s)
  }

  clear(profileId: string): void {
    try {
      storage()?.removeItem(this.keyFor(profileId))
    } catch {
      /* ignore */
    }
  }
}
