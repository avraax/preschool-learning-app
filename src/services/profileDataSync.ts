// The client half of the device-data side store (accounts PRD-03): a signed-in child's Krea pieces (W2),
// practice ledger and newSeen (W3) follow them to another device through `/api/profile-data`.
//
// LOCAL-FIRST, like progressSync: nothing here is ever awaited by the UI, every failure is "offline",
// and the stores it feeds stay network-free (they answer dirty rows, take acks, apply remote rows). The
// rules — LWW, the merges, reset, caps — are `config/profileItems.ts`, shared with the server.
//
// WHEN IT RUNS (D4 — cheap on Neon):
//   - piggybacked on progressSync's wake-ups (`progressSync` calls `cycle(reason)`): attach, reconnect,
//     the return-to-app pull, the 5-minute poll, the commit debounce, the ceremony, pagehide;
//   - and ONE extra trigger, declared here because Krea needs it: a Krea save schedules a push at most
//     once per KREA_PUSH_THROTTLE_MS. Fri Tegning and Byggeklodser earn no XP, so they never wake
//     progressSync — without this an hour-long build would sit unsynced until the next launch. It is a
//     setTimeout armed by a SAVE, never an interval: an idle app makes zero requests.
//   - A manifest pull (`key, savedAt` only) at most once per MANIFEST_MIN_GAP_MS; bodies are fetched only
//     for rows newer than this device's copy, newest first, within the local budget.
//   - pagehide: a keepalive PUT of the SMALL dirty rows only (under KEEPALIVE_BUDGET, beside progressSync's
//     own keepalive inside the browser's ~64 KB per-page cap). Never acked — the response can't be read.

import { apiUrl } from '../config/apiBase.ts'
import {
  MAX_KEYS_PER_GET,
  MAX_ROWS_PER_PUT,
  RESET_ROW_KEY,
  ROW_MAX_CHARS,
  fitNewest,
  itemKey,
  needsFetch,
  type Ack,
  type ManifestEntry,
  type ProfileItemRow,
  type Refusal,
} from '../config/profileItems.ts'
import { KREA_BUDGET_CHARS, kreaSession } from './kreaSession.ts'
import type { MergedSide } from './mergedItemSync.ts'
import { practiceLedger, practiceSyncBook } from './practiceLedger.ts'
import { newSeen, newSeenSyncBook } from './newSeen.ts'
import { pendingReset } from './pendingReset.ts'
import { authStore } from './authStore.ts'
import { progressStore } from './progressStore.ts'

export const KREA_PUSH_THROTTLE_MS = 60_000
export const MANIFEST_MIN_GAP_MS = 30_000
export const KEEPALIVE_BUDGET = 12_000
/** One PUT's body, well under Vercel's 4.5 MB request limit and the server's MAX_PUT_CHARS. */
export const PUT_BATCH_CHARS = 900_000

/** Reasons progressSync hands over, plus our own. */
export type DataSyncReason = 'attach' | 'commit-debounce' | 'ceremony' | 'pagehide' | 'reconnect' | 'poll' | 'manual' | 'krea-change'

const PULLS: ReadonlySet<DataSyncReason> = new Set(['attach', 'reconnect', 'poll', 'manual'])

/** The Krea store as this module sees it — `kreaSession` in the app, a second instance in tests. */
export interface KreaSide {
  owner(): string | null
  dirtyRows(): ProfileItemRow[]
  localManifest(): Map<string, number>
  markAcked(rows: readonly { key: string; savedAt: number; sent?: number }[]): void
  applyRemote(rows: readonly ProfileItemRow[]): string[]
  applyReset(resetAt: number): void
  dropStale(rowKey: string, savedAt: number): void
  forgetAckedExcept(serverKeys: ReadonlySet<string>): void
  onChange(cb: () => void): () => void
  setSyncPolicy(syncs: () => boolean): void
}

/** The pending-reset marker as this module sees it (`pendingReset` in the app). */
export interface ResetSide {
  read(profileId: string | null): number
  confirm(profileId: string | null, at: number): void
}

export interface DataSyncDeps {
  krea: KreaSide
  /** W4: a reset this device made that the server hasn't confirmed yet. */
  reset?: ResetSide
  /** The MERGED side rows (W3): the practice ledger and newSeen. */
  merged?: MergedSide[]
  /** The bearer token, or null (signed out / guest). */
  token(): string | null
  /** The child that syncs right now, or null (guest, dev bypass, detached). */
  profileId(): string | null
  fetch: typeof fetch
  now(): number
  setTimeout(cb: () => void, ms: number): unknown
  clearTimeout(t: unknown): void
}

export interface DataSyncStatus {
  phase: 'idle' | 'busy' | 'offline' | 'error' | 'not_migrated'
  lastPullAt: number
  lastPushAt: number
  requests: number
  error: string | null
}

interface ManifestBody {
  resetAt?: number
  rows?: ManifestEntry[]
}

interface PutBody {
  acks?: Ack[]
  refused?: { kind?: string; key?: string; reason: Refusal }[]
}

export class ProfileDataSync {
  private status: DataSyncStatus = { phase: 'idle', lastPullAt: 0, lastPushAt: 0, requests: 0, error: null }
  private inFlight: Promise<void> | null = null
  private again: DataSyncReason | null = null
  private kreaTimer: unknown = null
  private lastKreaPush = 0
  private lastManifestFor = ''
  private lastManifestAt = 0
  /** `<profileId>|<kind/key>` → the savedAt the server refused (too big / over cap). Not re-sent until it changes. */
  private refused = new Map<string, number>()
  private readonly deps: DataSyncDeps

  constructor(deps: DataSyncDeps) {
    this.deps = deps
    deps.krea.setSyncPolicy(() => this.canSync())
    deps.krea.onChange(() => this.kreaChanged())
  }

  getStatus(): DataSyncStatus {
    return this.status
  }

  /** Resolves when no cycle is running (tests, and the DEV harness). */
  async whenIdle(): Promise<void> {
    while (this.inFlight) await this.inFlight
  }

  canSync(): boolean {
    const pid = this.deps.profileId()
    return !!pid && !!this.deps.token() && this.deps.krea.owner() === pid
  }

  /** One wake-up. Serialised: a cycle asked for while one runs is folded into ONE follow-up. */
  cycle(reason: DataSyncReason): Promise<void> {
    if (reason === 'pagehide') {
      this.keepalivePush()
      return Promise.resolve()
    }
    if (!this.canSync()) return Promise.resolve()
    if (this.inFlight) {
      // A pull-worthy reason wins over a push-only one.
      if (!this.again || PULLS.has(reason)) this.again = reason
      return this.inFlight
    }
    this.inFlight = (async () => {
      try {
        await this.run(reason)
      } finally {
        this.inFlight = null
      }
      const next = this.again
      this.again = null
      if (next) await this.cycle(next)
    })()
    return this.inFlight
  }

  // ----- internals --------------------------------------------------------------------------------

  private kreaChanged(): void {
    if (!this.canSync() || this.kreaTimer) return
    const wait = Math.max(0, this.lastKreaPush + KREA_PUSH_THROTTLE_MS - this.deps.now())
    this.kreaTimer = this.deps.setTimeout(() => {
      this.kreaTimer = null
      this.lastKreaPush = this.deps.now()
      void this.cycle('krea-change')
    }, wait)
  }

  private async run(reason: DataSyncReason): Promise<void> {
    const pid = this.deps.profileId() as string
    this.publish({ phase: 'busy', error: null })
    try {
      // Only the POLL is throttled: an attach, a reconnect or the adult's "sync now" always asks.
      const fresh = reason === 'poll' && this.lastManifestFor === pid && this.deps.now() - this.lastManifestAt < MANIFEST_MIN_GAP_MS
      if (PULLS.has(reason) && !fresh) {
        if (!(await this.pull(pid))) return
      }
      if (!(await this.push(pid))) return
      this.publish({ phase: 'idle' })
    } catch {
      this.publish({ phase: 'offline' })
    }
  }

  private headers(): Record<string, string> {
    return { Authorization: `Bearer ${this.deps.token()}`, 'Content-Type': 'application/json' }
  }

  /** False when the cycle should stop (offline, not migrated, an error already published). */
  private async answer(res: Response): Promise<boolean> {
    if (res.status === 503) {
      this.publish({ phase: 'not_migrated' })
      return false
    }
    if (!res.ok && res.status !== 413) {
      this.publish({ phase: 'error', error: `profile-data ${res.status}` })
      return false
    }
    return true
  }

  private async get(path: string): Promise<Response> {
    this.publish({ requests: this.status.requests + 1 })
    return this.deps.fetch(apiUrl(path), { headers: this.headers() })
  }

  private sides(pid: string): MergedSide[] {
    return (this.deps.merged ?? []).filter((m) => m.owner() === pid)
  }

  private async pull(pid: string): Promise<boolean> {
    const res = await this.get(`/api/profile-data?profileId=${encodeURIComponent(pid)}&manifest=1`)
    if (!(await this.answer(res))) return false
    if (this.deps.profileId() !== pid) return false
    const body = (await res.json()) as ManifestBody
    const resetAt = Number(body.resetAt) || 0
    const all = Array.isArray(body.rows) ? body.rows : []
    const remote = all.filter((r) => r.kind === 'krea')
    this.lastManifestFor = pid
    this.lastManifestAt = this.deps.now()
    const krea = this.deps.krea

    krea.applyReset(resetAt)
    const sides = this.sides(pid)
    for (const side of sides) side.applyReset(resetAt)
    krea.forgetAckedExcept(new Set(remote.map((r) => r.key)))
    const local = new Map<string, number>()
    for (const [rk, t] of krea.localManifest()) local.set(itemKey('krea', rk), t)
    const wanted = needsFetch(local, remote, resetAt)

    // Deletions need no body.
    const dead = wanted.filter((m) => m.tombstone).map((m): ProfileItemRow => ({ kind: 'krea', key: m.key, value: null, savedAt: m.savedAt }))
    if (dead.length) krea.applyRemote(dead)
    // Newest first, as many as this device has room for (a second device may have less — §4).
    const live = fitNewest(
      wanted.filter((m) => !m.tombstone).map((m) => ({ ...m, value: undefined })),
      KREA_BUDGET_CHARS,
    )
    // The merged rows: fetched whenever the server's copy moved past the one last merged — a join, so
    // "newer than local" is not the test (each device holds part of the truth).
    const mergedWanted = sides
      .map((side) => all.find((m) => m.kind === side.kind && m.key === side.key && !m.tombstone && m.savedAt >= resetAt && m.savedAt > side.remoteSeen()))
      .filter((m): m is ManifestEntry => !!m)
      .map((m) => itemKey(m.kind, m.key))
    await this.fetchBodies(pid, [...mergedWanted, ...live.map((m) => itemKey('krea', m.key))])
    this.publish({ lastPullAt: this.deps.now() })
    return true
  }

  /** Bodies by full `kind/key`, routed to their store. Krea newest first. */
  private async fetchBodies(pid: string, keys: string[]): Promise<void> {
    for (let i = 0; i < keys.length; i += MAX_KEYS_PER_GET) {
      const chunk = keys.slice(i, i + MAX_KEYS_PER_GET)
      const res = await this.get(`/api/profile-data?profileId=${encodeURIComponent(pid)}&keys=${encodeURIComponent(chunk.join(','))}`)
      if (!(await this.answer(res)) || this.deps.profileId() !== pid) return
      const { rows } = (await res.json()) as { rows?: ProfileItemRow[] }
      const got = rows ?? []
      this.deps.krea.applyRemote(got.filter((r) => r.kind === 'krea').sort((a, b) => b.savedAt - a.savedAt))
      for (const side of this.sides(pid)) {
        const r = got.find((x) => x.kind === side.kind && x.key === side.key)
        if (r) side.applyRemote(r)
      }
    }
  }

  private pushable(pid: string): ProfileItemRow[] {
    // A pending reset goes FIRST: it must land before anything recorded after it, and the server erases
    // what it predates in the same request.
    const resetAt = this.deps.reset?.read(pid) ?? 0
    const reset: ProfileItemRow[] = resetAt ? [{ kind: 'meta', key: RESET_ROW_KEY, value: String(resetAt), savedAt: resetAt }] : []
    const merged = this.sides(pid)
      .map((side) => side.dirtyRow())
      .filter((r): r is ProfileItemRow => !!r)
    return [...reset, ...merged, ...this.deps.krea.dirtyRows()]
      .filter((r) => (r.value?.length ?? 0) <= ROW_MAX_CHARS)
      .filter((r) => this.refused.get(`${pid}|${itemKey(r.kind, r.key)}`) !== r.savedAt)
      .sort((a, b) => (a.kind === 'meta' ? -1 : b.kind === 'meta' ? 1 : b.savedAt - a.savedAt))
  }

  private async push(pid: string): Promise<boolean> {
    const rows = this.pushable(pid)
    const kept: string[] = []
    let mergedErased = false
    for (const batch of batches(rows)) {
      this.publish({ requests: this.status.requests + 1 })
      const res = await this.deps.fetch(apiUrl('/api/profile-data'), {
        method: 'PUT',
        headers: this.headers(),
        body: JSON.stringify({ profileId: pid, rows: batch }),
      })
      if (!(await this.answer(res))) return false
      if (this.deps.profileId() !== pid) return false
      const body = (await res.json()) as PutBody
      const acked: { key: string; savedAt: number; sent?: number }[] = []
      for (const a of body.acks ?? []) {
        if (a.kind === 'meta') {
          // Stored, or the server already holds a NEWER reset ('kept'): either way this one is done.
          if (a.outcome === 'stored' || a.outcome === 'kept') this.deps.reset?.confirm(pid, batch.find((r) => r.kind === 'meta')?.savedAt ?? a.savedAt)
          continue
        }
        if (a.kind !== 'krea') {
          const side = this.sides(pid).find((m) => m.kind === a.kind && m.key === a.key)
          const sent = batch.find((r) => r.kind === a.kind && r.key === a.key)
          if (!side || !sent) continue
          if (a.outcome === 'erased') mergedErased = true
          else side.markAcked(sent.savedAt, a.savedAt, a.value)
          continue
        }
        if (a.outcome === 'stored' || a.outcome === 'merged') {
          // Ack the copy we SENT; the server's savedAt may be clamped (a clock running ahead).
          const sent = batch.find((r) => r.kind === 'krea' && r.key === a.key)
          acked.push({ key: a.key, savedAt: a.savedAt, ...(sent ? { sent: sent.savedAt } : {}) })
        }
        else if (a.outcome === 'kept') {
          // "Kept" at the very savedAt we sent = the server already holds THIS write — its answer was
          // lost (a keepalive on pagehide is never read; an app killed mid-request). That is a
          // confirmation, not a newer copy: treating it as one fetched a body equal to ours, applied
          // nothing, stayed dirty, and looped a PUT + GET on every wake-up.
          const sent = batch.find((r) => r.kind === 'krea' && r.key === a.key)
          if (sent && sent.savedAt === a.savedAt) acked.push({ key: a.key, savedAt: a.savedAt, sent: sent.savedAt })
          else kept.push(a.key)
        }
        else if (a.outcome === 'erased') this.deps.krea.dropStale(a.key, batch.find((r) => r.key === a.key)?.savedAt ?? a.savedAt)
      }
      this.deps.krea.markAcked(acked)
      for (const r of body.refused ?? []) {
        if (!r.kind || !r.key) continue
        const sent = batch.find((b) => b.kind === r.kind && b.key === r.key)
        if (sent) this.refused.set(`${pid}|${itemKey(sent.kind, sent.key)}`, sent.savedAt)
      }
    }
    // The server holds a newer copy of these: take it.
    if (kept.length) await this.fetchBodies(pid, kept.map((k) => itemKey('krea', k)))
    // A merged row older than the child's reset: pull the reset in (it empties the stale local copy).
    // Once — the pull resets `changedAt`, so the row is not sent again.
    if (mergedErased) await this.pull(pid)
    if (rows.length) this.publish({ lastPushAt: this.deps.now() })
    return true
  }

  private keepalivePush(): void {
    if (!this.canSync()) return
    const pid = this.deps.profileId() as string
    const small = this.pushable(pid).sort((a, b) => (a.value?.length ?? 0) - (b.value?.length ?? 0))
    const rows: ProfileItemRow[] = []
    let size = 0
    for (const r of small) {
      const n = r.key.length + (r.value?.length ?? 0) + 64
      if (size + n > KEEPALIVE_BUDGET || rows.length >= MAX_ROWS_PER_PUT) break
      rows.push(r)
      size += n
    }
    if (!rows.length) return
    try {
      this.publish({ requests: this.status.requests + 1 })
      void this.deps
        .fetch(apiUrl('/api/profile-data'), {
          method: 'PUT',
          headers: this.headers(),
          body: JSON.stringify({ profileId: pid, rows }),
          keepalive: true,
        })
        .catch(() => {})
    } catch {
      /* the next cycle re-pushes: nothing was acked */
    }
  }

  private publish(patch: Partial<DataSyncStatus>): void {
    this.status = { ...this.status, ...patch }
  }
}

/** Rows into PUTs: ≤ MAX_ROWS_PER_PUT each, ≤ PUT_BATCH_CHARS each (a single row is ≤ ROW_MAX_CHARS). */
export function batches(rows: readonly ProfileItemRow[]): ProfileItemRow[][] {
  const out: ProfileItemRow[][] = []
  let cur: ProfileItemRow[] = []
  let size = 0
  for (const r of rows) {
    const n = r.key.length + (r.value?.length ?? 0) + 64
    if (cur.length && (cur.length >= MAX_ROWS_PER_PUT || size + n > PUT_BATCH_CHARS)) {
      out.push(cur)
      cur = []
      size = 0
    }
    cur.push(r)
    size += n
  }
  if (cur.length) out.push(cur)
  return out
}

// ----- the app's instance -----------------------------------------------------------------------------


/** progressStore's own guest id — a guest never syncs (D7), even if a token is somehow present. */
const GUEST_ID = 'local-guest'

export const profileDataSync = new ProfileDataSync({
  krea: kreaSession,
  merged: [practiceLedger, newSeen],
  reset: pendingReset,
  token: () => authStore.sessionToken(),
  profileId: () => {
    if (authStore.isDevBypass() || !progressStore.isAttached()) return null
    const id = progressStore.activeProfileId()
    return id && id !== GUEST_ID ? id : null
  },
  fetch: (...a) => fetch(...a),
  now: () => Date.now(),
  setTimeout: (cb, ms) => setTimeout(cb, ms),
  clearTimeout: (t) => clearTimeout(t as ReturnType<typeof setTimeout>),
})

// The merged stores record changes only for a child that syncs (D7: a guest's storage is unchanged).
practiceSyncBook.setSyncPolicy(() => profileDataSync.canSync())
pendingReset.setSyncPolicy(() => profileDataSync.canSync())
newSeenSyncBook.setSyncPolicy(() => profileDataSync.canSync())

if (import.meta.env?.DEV && typeof window !== 'undefined') {
  ;(window as unknown as { __profileData?: ProfileDataSync }).__profileData = profileDataSync
}
