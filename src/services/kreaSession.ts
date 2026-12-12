// A Krea piece in progress (a drawing, a bead plate, a block build) is KEPT ON THE DEVICE until the child
// starts over: it survives the app being force-closed, like the sticker book. It never leaves the device
// — no sync, no upload — and the privacy text says so ("Hvad appen gemmer på enheden").
//
// History: Krea PRD-01 §2.1.3 made this sessionStorage ("nothing is stored"), so a swipe-kill lost every
// piece. The owner reversed that on 2026-12-12 after losing a build in production — don't put it back.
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

const PREFIX = 'bl-krea:'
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

class KreaSession {
  private profileId: string | null = null
  private store: () => KeyValueStore | null = browserStore
  private legacy: () => KeyValueStore | null = legacyStore
  private now: () => number = () => Date.now()
  private pending = new Map<string, Pending>()
  private timer: ReturnType<typeof setTimeout> | null = null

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
    return this.write(key, value)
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
    for (const p of all) {
      let v: string | null | undefined
      try {
        v = p.produce()
      } catch {
        continue
      }
      if (v === null) this.remove(p.key)
      else if (v !== undefined) this.write(p.key, v)
    }
  }

  clearItem(gameId: string, itemId: string): void {
    if (!this.profileId) return
    const key = kreaKey(this.profileId, gameId, itemId)
    this.pending.delete(key)
    this.remove(key)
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
      return true
    } catch {
      // A half-written or stale copy is worse than none: it would resume an older picture.
      this.remove(key)
      return false
    }
  }

  /** Evict the oldest OTHER pieces until `need` fits the budget. False when it never can. */
  private makeRoom(s: KeyValueStore, key: string, need: number): boolean {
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
    others.sort((a, b) => a.t - b.t)
    for (const o of others) {
      s.removeItem(o.k)
      used -= o.n
      if (used + need <= KREA_BUDGET_CHARS) return true
    }
    return used + need <= KREA_BUDGET_CHARS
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
