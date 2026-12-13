// Which "new in this release" games THIS child has already opened (owner, 2026-10-17: the stars go
// once a game has been tried — "once", not "twice", so a child can understand it: it sparkles until
// I have tried it).
//
// Per child, its own key — the `practiceLedger` precedent, for the same reason: a "you've seen this"
// hint does not deserve a place in the synced v4 document and its merge algebra. For a SIGNED-IN child it
// syncs outside the document as the side row `newSeen/seen` (accounts PRD-03 W3), merged as a set union,
// so a second iPad no longer shows the stars again. A guest's record never leaves the device.
//
// It is NOT read from progress, because Fri Tegning earns no XP by design (Krea PRD-01), so "has XP for
// this game" would keep its stars forever. "Opened" = tapped from a menu (`GameSelectionLayout`).
//
// Same attach/detach/clear lifecycle as `practiceLedger` and `kreaSession`, driven by `profileStore`
// (and cleared by `progressStore.resetAll` / child deletion). INERT until attached: reads say "not
// opened" (stars show) and writes are dropped.
//
// Node-importable, so relative imports carry `.ts`.

import { NEW_SEEN_ROW_KEY, mergeSeen, parseSeen, serialiseSeen, type ProfileItemRow } from '../config/profileItems.ts'
import { MergedSyncBook, type MergedSide } from './mergedItemSync.ts'

/** Sync bookkeeping per child (accounts PRD-03 W3). */
export const newSeenSyncBook = new MergedSyncBook('bornelaering-new-seen-sync:')

export const NEW_SEEN_KEY_PREFIX = 'bornelaering-new-seen:'
export const newSeenKeyFor = (profileId: string): string => `${NEW_SEEN_KEY_PREFIX}${profileId}`

const storage = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

/** Exported for the two-device sync tests; the app uses the singleton. */
export class NewSeen implements MergedSide {
  readonly kind = 'newSeen' as const
  readonly key = NEW_SEEN_ROW_KEY
  private profileId: string | null = null
  private ids = new Set<string>()

  attach(profileId: string): void {
    if (!profileId || profileId === this.profileId) return
    this.profileId = profileId
    this.ids = new Set()
    try {
      const raw = storage()?.getItem(newSeenKeyFor(profileId))
      const parsed = raw ? (JSON.parse(raw) as unknown) : null
      if (Array.isArray(parsed)) for (const id of parsed) if (typeof id === 'string') this.ids.add(id)
    } catch {
      /* malformed / private mode → nothing opened yet; the stars simply show */
    }
  }

  detach(): void {
    this.profileId = null
    this.ids = new Set()
  }

  /** Wipe a child's record (reset, deletion). The stars come back for that child. */
  clear(profileId?: string | null): void {
    const target = profileId ?? this.profileId
    if (!target) return
    if (target === this.profileId) this.ids = new Set()
    try {
      storage()?.removeItem(newSeenKeyFor(target))
    } catch {
      /* ignore */
    }
    newSeenSyncBook.clear(target)
  }

  /** The child opened this game. No-op when no child is attached. */
  markOpened(gameId: string): void {
    if (!this.profileId || this.ids.has(gameId)) return
    this.ids.add(gameId)
    this.persist()
    newSeenSyncBook.touch(this.profileId, Date.now())
  }

  private persist(): void {
    if (!this.profileId) return
    try {
      storage()?.setItem(newSeenKeyFor(this.profileId), JSON.stringify([...this.ids]))
    } catch {
      /* private mode → the stars just come back next launch */
    }
  }

  // ----- sync (accounts PRD-03 W3) — network-free; profileDataSync drives it -----------------------

  owner(): string | null {
    return this.profileId
  }

  dirtyRow(): ProfileItemRow | null {
    if (!this.profileId) return null
    const s = newSeenSyncBook.read(this.profileId)
    // Games opened before this child ever synced: seed so the first push carries them. (A reset pulled
    // in the same cycle has already emptied a pre-reset set — the pull runs before the push.)
    if (s.changedAt === 0 && s.ackedAt === 0 && this.ids.size) {
      s.changedAt = Date.now()
      newSeenSyncBook.write(this.profileId, s)
    }
    if (s.changedAt <= s.ackedAt) return null
    return { kind: 'newSeen', key: NEW_SEEN_ROW_KEY, value: serialiseSeen(this.ids), savedAt: s.changedAt }
  }

  remoteSeen(): number {
    return newSeenSyncBook.read(this.profileId).remoteSeen
  }

  applyRemote(row: { value: string | null; savedAt: number }): void {
    if (!this.profileId) return
    const remote = row.value == null ? null : parseSeen(row.value)
    if (remote) {
      const merged = mergeSeen([...this.ids], remote)
      if (merged.length !== this.ids.size) {
        this.ids = new Set(merged)
        this.persist()
      }
    }
    const s = newSeenSyncBook.read(this.profileId)
    s.remoteSeen = Math.max(s.remoteSeen, row.savedAt)
    newSeenSyncBook.write(this.profileId, s)
  }

  markAcked(sentChangedAt: number, serverSavedAt: number, mergedValue?: string | null): void {
    if (!this.profileId) return
    if (mergedValue != null) this.applyRemote({ value: mergedValue, savedAt: serverSavedAt })
    const s = newSeenSyncBook.read(this.profileId)
    s.ackedAt = Math.max(s.ackedAt, sentChangedAt)
    s.remoteSeen = Math.max(s.remoteSeen, serverSavedAt)
    newSeenSyncBook.write(this.profileId, s)
  }

  /** The set carries no times, so a reset that postdates every local open empties it (W4). */
  applyReset(resetAt: number): void {
    if (!this.profileId || resetAt <= 0) return
    const s = newSeenSyncBook.read(this.profileId)
    if (s.changedAt < resetAt && this.ids.size) {
      this.ids = new Set()
      try {
        storage()?.removeItem(newSeenKeyFor(this.profileId))
      } catch {
        /* ignore */
      }
    }
    newSeenSyncBook.write(this.profileId, {
      changedAt: s.changedAt >= resetAt ? s.changedAt : 0,
      ackedAt: s.ackedAt >= resetAt ? s.ackedAt : 0,
      remoteSeen: s.remoteSeen >= resetAt ? s.remoteSeen : 0,
    })
  }

  /** Every game this child has opened. */
  opened(): ReadonlySet<string> {
    return this.ids
  }
}

export const newSeen = new NewSeen()
