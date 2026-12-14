// A Krea piece in progress (a drawing, a bead plate, a block build) is KEPT ON THE DEVICE until the child
// starts over: it survives the app being force-closed, like the sticker book. For a GUEST it never leaves
// the device. For a SIGNED-IN child it also syncs (accounts PRD-03), through `profileDataSync` and
// `/api/profile-data` — never through the v4 progress document. This store stays network-free: it only
// answers "what is dirty", takes acks, and applies remote rows; the rules are `config/profileItems.ts`.
//
// History: Krea PRD-01 §2.1.3 made this sessionStorage ("nothing is stored"), so a swipe-kill lost every
// piece. The owner reversed that on 2026-12-12 after losing a build in production — don't put it back.
//
// SYNC BOOKKEEPING lives beside the pieces in `bl-krea-sync:<profileId>` (outside the `bl-krea:` budget
// prefix): `acked` = the savedAt the server last confirmed per piece, `dead` = local deletions not yet
// confirmed. Dirty = a piece whose savedAt isn't its acked one, plus every `dead` entry. Three rules:
//   - Only a deliberate clear TOMBSTONES ("Nyt papir", "next", a piece undone to nothing). Budget
//     EVICTION never does — that is storage pressure, not the child's intent (PRD-03 D6).
//   - A remote row never overwrites a key with a PENDING local write; that one is newer by construction.
//   - A remote row may only evict CLEAN (acked) pieces to fit; an unpushed piece is never sacrificed.
//
// Keyed `bl-krea:<profileId>:<gameId>:<itemId>`, per child, so a sibling never opens another child's
// piece and switching children no longer has to wipe anything. Removed:
//   - on "Nyt papir"/"Ny plade" → Ja, and on "next" after done (the game's `clearItem`)
//   - on `progressStore.resetAll` and a profile deletion (`clear(id)`)
//   - by the BUDGET below, oldest piece first
//
// THE BUDGET: localStorage is one ~5 MB pool per origin, shared with the sticker book. An unbounded
// block build or stroke list must never be the reason a progress write hits the quota, so Krea keeps to
// KREA_BUDGET_CHARS in total and evicts its least-recently-saved pieces to make room. Each value carries
// its save time as `<base36 ms>~<payload>` for that.
//
// WRITES: games call `saveSoon` (debounced). A pending write is flushed when the page hides or unloads —
// iOS freezes timers the moment the app is backgrounded, so a debounce that only fires on its timer
// lost the last strokes on a swipe-kill — and on detach, and it survives the game unmounting (leaving
// mid-debounce used to cancel it). The key is bound when the write is scheduled, never when it fires.
//
// Every read and write is wrapped: a quota error or a private-mode throw degrades to "no resume", never
// to a crash.

import type { ProfileItemRow } from '../config/profileItems.ts'

const PREFIX = 'bl-krea:'
/** Sync bookkeeping per child — deliberately NOT under PREFIX, so the budget never counts or evicts it. */
export const KREA_SYNC_PREFIX = 'bl-krea-sync:'

interface SyncBook {
  /** row key (`<gameId>:<itemId>`) → savedAt the server confirmed (also for confirmed deletions). */
  acked: Record<string, number>
  /** row key → when this device deleted it, until the server confirms. */
  dead: Record<string, number>
}
/** ~2 MB of UTF-16; the book is a few KB. */
export const KREA_BUDGET_CHARS = 1_000_000
export const SAVE_SOON_MS = 500

export const kreaKey = (profileId: string, gameId: string, itemId: string): string =>
  `${PREFIX}${profileId}:${gameId}:${itemId}`

/** The store as the tests and the browser both see it — `localStorage` in the app. */
export interface KeyValueStore {
  getItem(k: string): string | null
  setItem(k: string, v: string): void
  removeItem(k: string): void
  key(i: number): string | null
  readonly length: number
}

const browserStore = (): KeyValueStore | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

const legacyStore = (): KeyValueStore | null => {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    return null
  }
}

const wrap = (value: string, now: number): string => `${now.toString(36)}~${value}`

/** [savedAt, payload], or null for anything that isn't ours. */
const unwrap = (raw: string | null): [number, string] | null => {
  if (raw == null) return null
  const i = raw.indexOf('~')
  if (i <= 0) return null
  const t = parseInt(raw.slice(0, i), 36)
  return Number.isFinite(t) ? [t, raw.slice(i + 1)] : null
}

/** The value to save; null removes the piece; undefined leaves whatever is stored. */
type Produce = () => string | null | undefined

interface Pending {
  key: string
  produce: Produce
}

/** Exported for the two-device sync tests; the app uses the `kreaSession` instance only. */
export class KreaSession {
  private profileId: string | null = null
  private store: () => KeyValueStore | null = browserStore
  private legacy: () => KeyValueStore | null = legacyStore
  private now: () => number = () => Date.now()
  private pending = new Map<string, Pending>()
  private timer: ReturnType<typeof setTimeout> | null = null
  private changeListeners = new Set<() => void>()
  /** Is the attached child one that syncs? Supplied by profileDataSync; a guest's answer is no (D7). */
  private syncs: () => boolean = () => false

  /** profileDataSync's predicate. Until it is set, nothing writes sync bookkeeping — guest play is unchanged. */
  setSyncPolicy(syncs: () => boolean): void {
    this.syncs = syncs
  }

  constructor() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return
    const flush = () => this.flush()
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.flush()
    })
  }

  /** Tests only: swap the backing stores and the clock. */
  useStore(s: KeyValueStore | null, legacy: KeyValueStore | null = null, now?: () => number): void {
    this.store = () => s
    this.legacy = () => legacy
    if (now) this.now = now
  }

  attach(profileId: string): void {
    if (!profileId || profileId === this.profileId) return
    this.flush()
    this.profileId = profileId
    this.adoptLegacy(profileId)
  }

  /** A child stops playing on this device (switch / sign-out). Their pieces stay, under their own key. */
  detach(): void {
    this.flush()
    this.profileId = null
  }

  /** The current owner, or null while detached — the games read and write nothing then. */
  owner(): string | null {
    return this.profileId
  }

  load(gameId: string, itemId: string): string | null {
    if (!this.profileId) return null
    const key = kreaKey(this.profileId, gameId, itemId)
    // A write still waiting on its debounce is the newest copy.
    const p = this.pending.get(key)
    if (p) {
      try {
        const v = p.produce()
        if (v !== undefined) return v
      } catch {
        return null
      }
    }
    try {
      return unwrap(this.store()?.getItem(key) ?? null)?.[1] ?? null
    } catch {
      return null
    }
  }

  /** Returns false when the write did not land (quota, private mode) — resume is then simply absent. */
  save(gameId: string, itemId: string, value: string): boolean {
    if (!this.profileId) return false
    const key = kreaKey(this.profileId, gameId, itemId)
    this.pending.delete(key)
    const ok = this.write(key, value)
    if (ok) this.changed()
    return ok
  }

  /**
   * Debounced save. `produce` returns the value, null to remove the piece (nothing on the board), or
   * undefined to leave what is stored. It runs at flush time — possibly after the game unmounted — so it
   * reads a closure over the new value or a ref, never live UI that may be gone.
   */
  saveSoon(gameId: string, itemId: string, produce: Produce): void {
    if (!this.profileId) return
    const key = kreaKey(this.profileId, gameId, itemId)
    this.pending.set(key, { key, produce })
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      this.timer = null
      this.flush()
    }, SAVE_SOON_MS)
  }

  /** Land every pending write now. */
  flush(): void {
    if (this.timer) {
      clearTimeout(this.timer)
      this.timer = null
    }
    const all = [...this.pending.values()]
    this.pending.clear()
    let any = false
    for (const p of all) {
      let v: string | null | undefined
      try {
        v = p.produce()
      } catch {
        continue
      }
      // A piece produced as nothing (every stroke undone) is the child emptying it: a deletion.
      if (v === null) any = this.deleteDeliberately(p.key) || any
      else if (v !== undefined) any = this.write(p.key, v) || any
    }
    if (any) this.changed()
  }

  clearItem(gameId: string, itemId: string): void {
    if (!this.profileId) return
    const key = kreaKey(this.profileId, gameId, itemId)
    this.pending.delete(key)
    if (this.deleteDeliberately(key)) this.changed()
  }

  /** Something landed that a sync should push. Never fired by `applyRemote` (that would echo). */
  onChange(cb: () => void): () => void {
    this.changeListeners.add(cb)
    return () => this.changeListeners.delete(cb)
  }

  // ----- sync (accounts PRD-03) — network-free; profileDataSync drives it ------------------------

  /** The attached child's rows that the server hasn't confirmed: changed pieces and unconfirmed deletions. */
  dirtyRows(): ProfileItemRow[] {
    const pid = this.profileId
    if (!pid) return []
    this.flush()
    const book = this.readBook(pid)
    const out: ProfileItemRow[] = []
    for (const [rk, t] of this.localPieces(pid)) {
      if (book.acked[rk] === t[0]) continue
      out.push({ kind: 'krea', key: rk, value: t[1], savedAt: t[0] })
    }
    for (const [rk, at] of Object.entries(book.dead)) out.push({ kind: 'krea', key: rk, value: null, savedAt: at })
    return out
  }

  /** row key → the newest savedAt this device knows for it (piece, deletion or confirmed state). */
  localManifest(): Map<string, number> {
    const m = new Map<string, number>()
    const pid = this.profileId
    if (!pid) return m
    const book = this.readBook(pid)
    const bump = (rk: string, t: number) => m.set(rk, Math.max(t, m.get(rk) ?? 0))
    for (const [rk, t] of Object.entries(book.acked)) bump(rk, t)
    for (const [rk, t] of Object.entries(book.dead)) bump(rk, t)
    for (const [rk, [t]] of this.localPieces(pid)) bump(rk, t)
    for (const k of this.pending.keys()) bump(k.slice(`${PREFIX}${pid}:`.length), Number.MAX_SAFE_INTEGER)
    return m
  }

  /**
   * The server confirmed these rows. `sent` names the copy this device SENT; `savedAt` is what the
   * server STORED — different when the server clamped a clock running ahead (PRD-03 D3). Matching on
   * the sent copy and then adopting the server's savedAt is what stops a fast-clock iPad from never
   * seeing its push confirmed, re-pushing its old copy on every wake-up, and (with each fresh clamp)
   * overwriting a newer edit from another iPad. A piece edited since the push stays dirty: its savedAt
   * is neither.
   */
  markAcked(rows: readonly { key: string; savedAt: number; sent?: number }[]): void {
    const pid = this.profileId
    const s = this.store()
    if (!pid || !rows.length) return
    const book = this.readBook(pid)
    for (const r of rows) {
      const sent = r.sent ?? r.savedAt
      const key = `${PREFIX}${pid}:${r.key}`
      const local = unwrap(s?.getItem(key) ?? null)
      if (book.dead[r.key] === sent) {
        delete book.dead[r.key]
        book.acked[r.key] = r.savedAt
      } else if (local && local[0] === sent) {
        if (r.savedAt !== sent) {
          try {
            s?.setItem(key, wrap(local[1], r.savedAt))
          } catch {
            continue // the next push re-sends; nothing is lost
          }
        }
        book.acked[r.key] = r.savedAt
      }
    }
    this.writeBook(pid, book)
  }

  /**
   * Apply rows pulled from the server (newest first is the caller's job, `fitNewest`). Returns the keys
   * applied. Never touches a key with a pending write, never replaces a newer local copy, and only
   * evicts CLEAN pieces to make room — a piece that doesn't fit that way is skipped, not forced.
   */
  applyRemote(rows: readonly ProfileItemRow[]): string[] {
    const pid = this.profileId
    const s = this.store()
    if (!pid || !s) return []
    const book = this.readBook(pid)
    const applied: string[] = []
    for (const r of rows) {
      if (r.kind !== 'krea') continue
      const key = `${PREFIX}${pid}:${r.key}`
      if (this.pending.has(key)) continue
      let local: [number, string] | null
      try {
        local = unwrap(s.getItem(key))
      } catch {
        continue
      }
      const localT = Math.max(local?.[0] ?? 0, book.dead[r.key] ?? 0)
      if (r.savedAt <= localT) continue
      if (r.value === null) {
        this.remove(key)
      } else {
        const wrapped = wrap(r.value, r.savedAt)
        try {
          if (!this.makeRoom(s, key, key.length + wrapped.length, (k, t) => book.acked[k.slice(`${PREFIX}${pid}:`.length)] === t)) continue
          s.setItem(key, wrapped)
        } catch {
          this.remove(key)
          continue
        }
      }
      delete book.dead[r.key]
      book.acked[r.key] = r.savedAt
      applied.push(r.key)
    }
    this.writeBook(pid, book)
    return applied
  }

  /** The child was reset at `resetAt`: everything this device holds from before it goes (PRD-03 D5). */
  applyReset(resetAt: number): void {
    const pid = this.profileId
    const s = this.store()
    if (!pid || !s || resetAt <= 0) return
    const book = this.readBook(pid)
    for (const [rk, [t]] of this.localPieces(pid)) if (t < resetAt) this.remove(`${PREFIX}${pid}:${rk}`)
    for (const m of [book.acked, book.dead]) for (const [rk, t] of Object.entries(m)) if (t < resetAt) delete m[rk]
    this.writeBook(pid, book)
  }

  /** The server says this copy predates the child's reset: drop it, without a tombstone. */
  dropStale(rowKey: string, savedAt: number): void {
    const pid = this.profileId
    if (!pid) return
    const key = `${PREFIX}${pid}:${rowKey}`
    const local = unwrap(this.store()?.getItem(key) ?? null)
    if (local && local[0] <= savedAt) this.remove(key)
    const book = this.readBook(pid)
    if (book.dead[rowKey] !== undefined && book.dead[rowKey] <= savedAt) delete book.dead[rowKey]
    this.writeBook(pid, book)
  }

  /** Forget confirmed state for keys the server no longer lists (pruned tombstones). */
  forgetAckedExcept(serverKeys: ReadonlySet<string>): void {
    const pid = this.profileId
    if (!pid) return
    const book = this.readBook(pid)
    const s = this.store()
    let changed = false
    for (const rk of Object.keys(book.acked)) {
      if (serverKeys.has(rk) || s?.getItem(`${PREFIX}${pid}:${rk}`) != null) continue
      delete book.acked[rk]
      changed = true
    }
    if (changed) this.writeBook(pid, book)
  }

  /** How many unfinished pieces one child has on this device — the guest-adoption offer asks about them. */
  count(profileId: string): number {
    if (!profileId) return 0
    const mine = `${PREFIX}${profileId}:`
    let n = 0
    for (const k of this.pending.keys()) if (k.startsWith(mine)) n++
    try {
      const s = this.store()
      if (!s) return n
      for (let i = 0; i < s.length; i++) {
        const k = s.key(i)
        if (k && k.startsWith(mine) && !this.pending.has(k)) n++
      }
    } catch {
      /* ignore */
    }
    return n
  }

  /** Every Krea entry of one child (default: the attached one). */
  clear(profileId?: string | null): void {
    const target = profileId ?? this.profileId
    if (!target) return
    const mine = `${PREFIX}${target}:`
    for (const k of [...this.pending.keys()]) if (k.startsWith(mine)) this.pending.delete(k)
    for (const s of [this.store(), this.legacy()]) {
      try {
        if (!s) continue
        const doomed: string[] = []
        for (let i = 0; i < s.length; i++) {
          const k = s.key(i)
          if (k && k.startsWith(mine)) doomed.push(k)
        }
        for (const k of doomed) s.removeItem(k)
      } catch {
        /* ignore */
      }
    }
    // Reset / deletion: the server side goes by meta/reset or the child delete, never by tombstones.
    try {
      this.store()?.removeItem(`${KREA_SYNC_PREFIX}${target}`)
    } catch {
      /* ignore */
    }
  }

  /**
   * The guest→first-child adoption: MOVE the guest's unfinished pieces onto the new child, beside
   * `progressStore.adoptDocument`. Never overwrites a piece the child already has. Run it before the
   * child attaches.
   */
  adopt(fromProfileId: string, toProfileId: string): void {
    if (!fromProfileId || !toProfileId || fromProfileId === toProfileId) return
    this.flush()
    try {
      const s = this.store()
      if (!s) return
      const from = `${PREFIX}${fromProfileId}:`
      const found: [string, string][] = []
      for (let i = 0; i < s.length; i++) {
        const k = s.key(i)
        if (k && k.startsWith(from)) found.push([k, s.getItem(k) ?? ''])
      }
      for (const [k, v] of found) {
        const to = `${PREFIX}${toProfileId}:${k.slice(from.length)}`
        if (s.getItem(to) == null) s.setItem(to, v)
        s.removeItem(k)
      }
    } catch {
      /* ignore — the child simply starts with blank paper */
    }
  }

  // ----- internals --------------------------------------------------------------------------------

  private remove(key: string): void {
    try {
      this.store()?.removeItem(key)
    } catch {
      /* ignore */
    }
  }

  private write(key: string, value: string): boolean {
    const s = this.store()
    if (!s) return false
    const wrapped = wrap(value, this.now())
    try {
      if (!this.makeRoom(s, key, key.length + wrapped.length)) throw new Error('over budget')
      s.setItem(key, wrapped)
    } catch {
      // A half-written or stale copy is worse than none: it would resume an older picture.
      this.remove(key)
      return false
    }
    // A piece drawn again after "Nyt papir" is no longer a deletion.
    const own = this.rowKeyOf(key)
    if (own) {
      const book = this.readBook(own[0])
      if (book.dead[own[1]] !== undefined) {
        delete book.dead[own[1]]
        this.writeBook(own[0], book)
      }
    }
    return true
  }

  /**
   * Remove a piece BECAUSE THE CHILD CLEARED IT, and remember that for the sync as a tombstone — but only
   * when there is something to delete somewhere (a local copy, or one the server confirmed). True when
   * anything changed.
   */
  private deleteDeliberately(key: string): boolean {
    const own = this.rowKeyOf(key)
    let had = false
    try {
      had = this.store()?.getItem(key) != null
    } catch {
      /* ignore */
    }
    this.remove(key)
    if (!own) return had
    const [pid, rk] = own
    const book = this.readBook(pid)
    // A tombstone is only worth keeping where a server copy can exist: a child that syncs, or a piece
    // the server already confirmed. A guest's "Nyt papir" leaves nothing behind, exactly as before.
    if (book.acked[rk] === undefined && !(had && this.syncs())) return had
    book.dead[rk] = this.now()
    this.writeBook(pid, book)
    return true
  }

  private changed(): void {
    this.changeListeners.forEach((l) => {
      try {
        l()
      } catch {
        /* a listener must never break a save */
      }
    })
  }

  /** [profileId, row key] for one of our piece keys. */
  private rowKeyOf(key: string): [string, string] | null {
    if (!key.startsWith(PREFIX)) return null
    const rest = key.slice(PREFIX.length)
    const i = rest.indexOf(':')
    return i > 0 ? [rest.slice(0, i), rest.slice(i + 1)] : null
  }

  /** row key → [savedAt, value] for every stored piece of one child. */
  private localPieces(pid: string): Map<string, [number, string]> {
    const out = new Map<string, [number, string]>()
    const mine = `${PREFIX}${pid}:`
    try {
      const s = this.store()
      if (!s) return out
      for (let i = 0; i < s.length; i++) {
        const k = s.key(i)
        if (!k || !k.startsWith(mine)) continue
        const v = unwrap(s.getItem(k))
        if (v) out.set(k.slice(mine.length), v)
      }
    } catch {
      /* ignore */
    }
    return out
  }

  private readBook(pid: string): SyncBook {
    try {
      const raw = this.store()?.getItem(`${KREA_SYNC_PREFIX}${pid}`)
      const p = raw ? (JSON.parse(raw) as Partial<SyncBook>) : null
      const num = (o: unknown): Record<string, number> => {
        const r: Record<string, number> = {}
        if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (typeof v === 'number') r[k] = v
        return r
      }
      return { acked: num(p?.acked), dead: num(p?.dead) }
    } catch {
      return { acked: {}, dead: {} }
    }
  }

  private writeBook(pid: string, book: SyncBook): void {
    try {
      const s = this.store()
      if (!s) return
      if (!Object.keys(book.acked).length && !Object.keys(book.dead).length) s.removeItem(`${KREA_SYNC_PREFIX}${pid}`)
      else s.setItem(`${KREA_SYNC_PREFIX}${pid}`, JSON.stringify(book))
    } catch {
      /* quota → the next sync re-pushes; nothing is lost locally */
    }
  }

  /**
   * Evict the oldest OTHER pieces until `need` fits the budget. False when it never can. `evictable`
   * narrows what may go — a REMOTE piece may only push out pieces the server already holds.
   * Eviction never tombstones (PRD-03 D6).
   */
  private makeRoom(s: KeyValueStore, key: string, need: number, evictable?: (k: string, savedAt: number) => boolean): boolean {
    if (need > KREA_BUDGET_CHARS) return false
    const others: { k: string; t: number; n: number }[] = []
    let used = 0
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i)
      if (!k || !k.startsWith(PREFIX) || k === key) continue
      const raw = s.getItem(k) ?? ''
      const n = k.length + raw.length
      used += n
      others.push({ k, t: unwrap(raw)?.[0] ?? 0, n })
    }
    if (used + need <= KREA_BUDGET_CHARS) return true
    const candidates = evictable ? others.filter((o) => evictable(o.k, o.t)) : others
    candidates.sort((a, b) => a.t - b.t)
    let freed = 0
    for (const o of candidates) {
      if (used - freed + need <= KREA_BUDGET_CHARS) break
      freed += o.n
    }
    if (used - freed + need > KREA_BUDGET_CHARS) return false
    // Only now that it is known to fit: a remote piece that can't fit must not have evicted anything.
    for (const o of candidates) {
      if (used + need <= KREA_BUDGET_CHARS) break
      s.removeItem(o.k)
      used -= o.n
    }
    return true
  }

  /** Move this child's pieces from the old sessionStorage home, so an update doesn't lose them. */
  private adoptLegacy(profileId: string): void {
    try {
      const old = this.legacy()
      if (!old) return
      const mine = `${PREFIX}${profileId}:`
      const found: [string, string][] = []
      for (let i = 0; i < old.length; i++) {
        const k = old.key(i)
        if (k && k.startsWith(mine)) found.push([k, old.getItem(k) ?? ''])
      }
      for (const [k, v] of found) {
        old.removeItem(k)
        if (v && this.store()?.getItem(k) == null) this.write(k, v)
      }
    } catch {
      /* ignore */
    }
  }
}

export const kreaSession = new KreaSession()

// DEV: expose for the headless verification harness (budget fill, adoption, flush timing).
if (import.meta.env?.DEV && typeof window !== 'undefined') {
  ;(window as unknown as { __krea?: KreaSession }).__krea = kreaSession
}

export default kreaSession
