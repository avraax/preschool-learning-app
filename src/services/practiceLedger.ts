// What the child gets wrong, so a missed item comes back sooner (Practice Loop PRD-01 W2).
//
// `PerGameStats` is aggregates only (bestStreak / bestStars / bestCount / roundsCompleted /
// lifetimeCorrect), so the letters he already owns came back at exactly the same rate as the ones he
// misses, forever. This is the per-item counterpart, and it feeds ONE thing: the ORDER of W1's prompt
// bag. **It is not adaptive difficulty** — see the header of `src/config/practiceWeights.ts`, which
// carries that argument and the source guard that makes it mechanical.
//
// ## Why this is NOT in the synced v4 document (PRD D2) — and how it syncs anyway (accounts PRD-03)
//
// Per child, its own key. A per-item map would have to acquire merge semantics, and the v4 merge is the
// one chain in this app protected hardest (`grantedSlots <= collectedFromLevel(globalLevel())`, the
// convexity clamp, the G-Counter). A scheduling HINT does not deserve that risk.
//
// So for a SIGNED-IN child it syncs OUTSIDE the document, as the side row `practice/ledger` through
// `/api/profile-data` — the door out this header always recorded: **per-entry `max(misses)`,
// `max(seen)`, `max(lastSeenAt)` (`mergeLedger` in `config/profileItems.ts`), never a G-Counter** —
// summing misses across devices would over-drill an item the child has since learned. A guest's ledger
// never leaves the device. The bookkeeping is `mergedItemSync.ts`; `profileDataSync` drives it.
// Node-importable (progressStore's tests pull this in through the reset path), so relative imports need
// an explicit `.ts` extension — Node's ESM resolver rejects extensionless ones even though Vite/tsc
// accept them, and the failure is a whole test FILE that stops loading.
import { practiceKeyFor } from '../config/practiceSchema.ts'
import { hasPromptPool } from '../config/promptPools.ts'
import {
  LEDGER_MAX_ENTRIES,
  PRACTICE_ROW_KEY,
  capLedger,
  mergeLedger,
  parseLedger,
  serialiseLedger,
  type Ledger,
  type ProfileItemRow,
} from '../config/profileItems.ts'
import { MergedSyncBook, type MergedSide } from './mergedItemSync.ts'

export interface PracticeEntry {
  misses: number
  seen: number
  lastSeenAt: number
}

/**
 * Entry cap — evicted by oldest `lastSeenAt` (ties by key). See `practiceSchema.ts` for why this number.
 * ONE number with the sync merge's cap, so a merged ledger and a local one keep the same entries.
 */
export const MAX_ENTRIES = LEDGER_MAX_ENTRIES

/** Sync bookkeeping per child (accounts PRD-03 W3). */
export const practiceSyncBook = new MergedSyncBook('bornelaering-practice-sync:')

type MissListener = (gameId: string, itemKey: string, misses: number) => void

const nowMs = (): number => Date.now()

const entryKey = (gameId: string, itemKey: string): string => `${gameId}:${itemKey}`

/** Exported for the two-device sync tests; the app uses the singleton. */
export class PracticeLedger implements MergedSide {
  readonly kind = 'practice' as const
  readonly key = PRACTICE_ROW_KEY
  private entries = new Map<string, PracticeEntry>()
  private storageKey: string | null = null
  private profileId: string | null = null
  private missListeners = new Set<MissListener>()
  private saveTimer: ReturnType<typeof setTimeout> | null = null

  // ----- lifecycle ---------------------------------------------------------------------------------

  /**
   * Point the ledger at a child. Like `progressStore`, it is INERT until this runs and attaching is a
   * pure read, so a hydration bug can't destroy anything. Idempotent (StrictMode double-invokes).
   */
  attach(profileId: string): void {
    if (!profileId || profileId === this.profileId) return
    this.flush()
    this.profileId = profileId
    this.storageKey = practiceKeyFor(profileId)
    this.entries = new Map()
    try {
      const raw = localStorage.getItem(this.storageKey)
      if (raw) {
        const parsed = JSON.parse(raw) as unknown
        if (parsed && typeof parsed === 'object') {
          for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
            const e = v as Partial<PracticeEntry>
            if (typeof e?.misses !== 'number' || typeof e?.seen !== 'number') continue
            this.entries.set(k, {
              misses: Math.max(0, Math.floor(e.misses)),
              seen: Math.max(0, Math.floor(e.seen)),
              lastSeenAt: typeof e.lastSeenAt === 'number' ? e.lastSeenAt : 0,
            })
          }
        }
      }
    } catch {
      /* malformed / private mode → start empty. A lost hint costs one session of ordering. */
    }
  }

  detach(): void {
    this.flush()
    this.storageKey = null
    this.profileId = null
    this.entries = new Map()
  }

  isAttached(): boolean {
    return this.storageKey !== null
  }

  /** Wipe this child's ledger. Called by `progressStore.resetAll()` and `profileStore.deleteProfile()`. */
  clear(profileId?: string | null): void {
    const target = profileId ?? this.profileId
    if (!target) return
    if (target === this.profileId) this.entries = new Map()
    if (this.saveTimer) {
      clearTimeout(this.saveTimer)
      this.saveTimer = null
    }
    try {
      localStorage.removeItem(practiceKeyFor(target))
    } catch {
      /* ignore */
    }
    practiceSyncBook.clear(target)
  }

  // ----- writes ------------------------------------------------------------------------------------

  /**
   * Record one answered question at the point that ALREADY knows first-try, so there is no new
   * bookkeeping anywhere: a wrong tap is a miss on the CURRENT item (never the tapped one), a correct
   * tap is a `seen`.
   *
   * Gated on `hasPromptPool(gameId)`: the ledger's only consumer is a prompt bag, so recording items no
   * bag can reorder (the math generators are a parameter space, not a content list) would just push the
   * useful entries out through the cap.
   */
  recordAttempt(gameId: string, itemKey: string, firstTry: boolean): void {
    if (!this.storageKey || !itemKey || !hasPromptPool(gameId)) return
    const id = entryKey(gameId, itemKey)
    const prev = this.entries.get(id) ?? { misses: 0, seen: 0, lastSeenAt: 0 }
    const next: PracticeEntry = {
      misses: prev.misses + (firstTry ? 0 : 1),
      seen: prev.seen + (firstTry ? 1 : 0),
      // STRICTLY increasing within this ledger: the cap evicts by `lastSeenAt` and breaks ties by key
      // (the sync merge needs a device-independent order), so two answers in one millisecond must not
      // tie — or "oldest first" quietly becomes "alphabetically last first".
      lastSeenAt: Math.max(nowMs(), this.newestSeen() + 1),
    }
    this.entries.set(id, next)
    this.evict()
    this.scheduleSave()
    practiceSyncBook.touch(this.profileId, next.lastSeenAt)
    if (!firstTry) this.missListeners.forEach((l) => l(gameId, itemKey, next.misses))
  }

  // ----- reads -------------------------------------------------------------------------------------

  missesFor(gameId: string, itemKey: string): number {
    return this.entries.get(entryKey(gameId, itemKey))?.misses ?? 0
  }

  entryFor(gameId: string, itemKey: string): PracticeEntry | null {
    return this.entries.get(entryKey(gameId, itemKey)) ?? null
  }

  size(): number {
    return this.entries.size
  }

  /**
   * A miss subscription is how the bag learns to re-ask WITHOUT any game plumbing a callback: the write
   * point (the engine's resolve) knows the item and first-try; the bag knows the pass. Returns an
   * unsubscribe.
   */
  onMiss(listener: MissListener): () => void {
    this.missListeners.add(listener)
    return () => this.missListeners.delete(listener)
  }

  // ----- persistence -------------------------------------------------------------------------------

  private newestSeen(): number {
    let t = 0
    for (const e of this.entries.values()) if (e.lastSeenAt > t) t = e.lastSeenAt
    return t
  }

  private evict(): void {
    if (this.entries.size <= MAX_ENTRIES) return
    // The SAME rule the sync merge caps by, so every device keeps the same newest entries.
    this.entries = new Map(Object.entries(capLedger(Object.fromEntries(this.entries), MAX_ENTRIES)))
  }

  // ----- sync (accounts PRD-03 W3) — network-free; profileDataSync drives it -----------------------

  owner(): string | null {
    return this.profileId
  }

  dirtyRow(): ProfileItemRow | null {
    if (!this.profileId) return null
    const s = practiceSyncBook.read(this.profileId)
    // A ledger recorded before this child ever synced has no `changedAt`: seed it from the entries' own
    // times (real times, so a later reset still judges them correctly) so the first push carries them.
    if (s.changedAt === 0 && s.ackedAt === 0 && this.entries.size) {
      s.changedAt = Math.max(1, ...[...this.entries.values()].map((e) => e.lastSeenAt))
      practiceSyncBook.write(this.profileId, s)
    }
    if (s.changedAt <= s.ackedAt) return null
    return { kind: 'practice', key: PRACTICE_ROW_KEY, value: serialiseLedger(Object.fromEntries(this.entries)), savedAt: s.changedAt }
  }

  remoteSeen(): number {
    return practiceSyncBook.read(this.profileId).remoteSeen
  }

  applyRemote(row: { value: string | null; savedAt: number }): void {
    if (!this.profileId) return
    const remote: Ledger | null = row.value == null ? null : parseLedger(row.value)
    if (remote) {
      this.entries = new Map(Object.entries(mergeLedger(Object.fromEntries(this.entries), remote)))
      this.flush()
    }
    const s = practiceSyncBook.read(this.profileId)
    s.remoteSeen = Math.max(s.remoteSeen, row.savedAt)
    practiceSyncBook.write(this.profileId, s)
  }

  markAcked(sentChangedAt: number, serverSavedAt: number, mergedValue?: string | null): void {
    if (!this.profileId) return
    if (mergedValue != null) this.applyRemote({ value: mergedValue, savedAt: serverSavedAt })
    const s = practiceSyncBook.read(this.profileId)
    s.ackedAt = Math.max(s.ackedAt, sentChangedAt)
    s.remoteSeen = Math.max(s.remoteSeen, serverSavedAt)
    practiceSyncBook.write(this.profileId, s)
  }

  applyReset(resetAt: number): void {
    if (!this.profileId || resetAt <= 0) return
    let dropped = false
    for (const [k, e] of this.entries) {
      if (e.lastSeenAt < resetAt) {
        this.entries.delete(k)
        dropped = true
      }
    }
    if (dropped) this.flush()
    const s = practiceSyncBook.read(this.profileId)
    practiceSyncBook.write(this.profileId, {
      changedAt: s.changedAt >= resetAt ? s.changedAt : 0,
      ackedAt: s.ackedAt >= resetAt ? s.ackedAt : 0,
      remoteSeen: s.remoteSeen >= resetAt ? s.remoteSeen : 0,
    })
  }

  private scheduleSave(): void {
    if (this.saveTimer) return
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null
      this.flush()
    }, 400)
  }

  flush(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer)
      this.saveTimer = null
    }
    if (!this.storageKey) return
    try {
      // An empty ledger REMOVES its key rather than writing `{}` — a child with nothing recorded should
      // leave nothing behind, and it keeps "has this child got a ledger?" answerable from storage alone.
      if (this.entries.size === 0) localStorage.removeItem(this.storageKey)
      else localStorage.setItem(this.storageKey, JSON.stringify(Object.fromEntries(this.entries)))
    } catch {
      /* quota / private mode → the hint is expendable by design */
    }
  }
}

export const practiceLedger = new PracticeLedger()
export default practiceLedger
