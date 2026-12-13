// The device-data side store (accounts PRD-03): Krea pieces, the practice ledger and newSeen, synced for
// a SIGNED-IN child through `/api/profile-data` and the `profileItem` table — never through the v4
// progress document, whose merge and 128K cap stay exactly as they are.
//
// ONE implementation, imported by the Vercel function, the `dev-server.js` mirror and the client (the
// `progressMerge` precedent). So it stays PURE: no `window`, no `Date.now()`, no `crypto` — every clock
// reading arrives as an argument — and its relative imports (none today) would carry `.js`, because the
// function ships the compiled sibling (`.claude/rules/api-endpoints.md`).
//
// THE RULES, each one a decision in PRD-03 §2:
//
//  D1  One row = one item of one KIND for one child. `kind/key` is the row's identity:
//        krea      `<gameId>:<itemId>`    e.g. `krea.blocks:fri`
//        practice  `ledger`
//        newSeen   `seen`
//        meta      `reset`               (D5 — its `savedAt` IS the reset time)
//  D3  Last-write-wins per row by the client's `savedAt`, clamped to the server's now + 60 s. The ledger
//      and newSeen are NOT plain LWW: each device holds part of the truth, so they merge (per-entry `max`,
//      set union). Never a G-Counter for the ledger — summing misses across devices would over-drill an
//      item the child has since learned (Practice Loop PRD-01's recorded "door out").
//  D5  A tombstone (`value: null`) is a real deletion and wins LWW like any write; tombstones older than
//      30 days are pruned. `meta/reset` drops every row with `savedAt < resetAt`, on the server AND the
//      client, which is the only thing stopping an offline iPad resurrecting a reset child's pieces.
//  D6  300K chars per row (bigger stays local, quietly), 1M chars per child (server refuses the rest).
//      The server never evicts and local eviction never tombstones — eviction is storage pressure, not
//      the child's intent.

export type ItemKind = 'krea' | 'practice' | 'newSeen' | 'meta'
export const ITEM_KINDS: readonly ItemKind[] = ['krea', 'practice', 'newSeen', 'meta']

export const PRACTICE_ROW_KEY = 'ledger'
export const NEW_SEEN_ROW_KEY = 'seen'
export const RESET_ROW_KEY = 'reset'

/** D6: one row's value. A bigger piece stays local-only and is never pushed. */
export const ROW_MAX_CHARS = 300_000
/** D6: one child's total on the server. Matches `kreaSession`'s local budget. */
export const CHILD_MAX_CHARS = 1_000_000
/** D3: how far ahead of the server's clock a `savedAt` may claim to be. */
export const FUTURE_SKEW_MS = 60_000
/** D5: a tombstone older than this is pruned on the next write. */
export const TOMBSTONE_TTL_MS = 30 * 24 * 60 * 60 * 1000
/** One PUT carries many rows (D4), but not unboundedly many. */
export const MAX_ROWS_PER_PUT = 100
/** One PUT's total value chars — a whole child's budget plus headroom for keys. */
export const MAX_PUT_CHARS = CHILD_MAX_CHARS + 100_000
/** A GET `keys=` list. */
export const MAX_KEYS_PER_GET = 100
/** Row keys: short, printable, no separators that could alias another kind. */
export const MAX_KEY_CHARS = 160
/** D6: per signed-in adult, per minute. */
export const PROFILE_DATA_RATE_PER_MIN = 120
/** The practice ledger's entry cap — `practiceLedger.ts` evicts locally at the same number. */
export const LEDGER_MAX_ENTRIES = 300

export interface ProfileItemRow {
  kind: ItemKind
  key: string
  /** null = tombstone (D5). */
  value: string | null
  /** Client save time, ms. Server-clamped. */
  savedAt: number
}

/** What the server holds. `value` is absent when only the manifest was read (krea bodies aren't). */
export interface StoredRow {
  kind: ItemKind
  key: string
  value?: string | null
  savedAt: number
  size: number
  /** `value IS NULL` — known even when the body wasn't read. */
  tombstone: boolean
}

export interface ManifestEntry {
  kind: ItemKind
  key: string
  savedAt: number
  size: number
  /** A deletion: the client applies it without fetching a body. */
  tombstone?: boolean
}

// ----- identity & validation ---------------------------------------------------------------------

/** The row's identity as one string — also the table's per-profile unique column. */
export const itemKey = (kind: ItemKind, key: string): string => `${kind}/${key}`

export const parseItemKey = (s: string): { kind: ItemKind; key: string } | null => {
  const i = s.indexOf('/')
  if (i <= 0) return null
  const kind = s.slice(0, i) as ItemKind
  const key = s.slice(i + 1)
  if (!ITEM_KINDS.includes(kind) || !validKey(kind, key)) return null
  return { kind, key }
}

const KREA_KEY = /^krea\.[a-z]+:[A-Za-z0-9._-]+$/

export const validKey = (kind: ItemKind, key: string): boolean => {
  if (typeof key !== 'string' || key.length === 0 || key.length > MAX_KEY_CHARS) return false
  switch (kind) {
    case 'krea':
      return KREA_KEY.test(key)
    case 'practice':
      return key === PRACTICE_ROW_KEY
    case 'newSeen':
      return key === NEW_SEEN_ROW_KEY
    case 'meta':
      return key === RESET_ROW_KEY
    default:
      return false
  }
}

/** Chars a row costs against the child's budget. A tombstone costs its key. */
export const rowSize = (row: { key: string; value?: string | null }): number => row.key.length + (row.value?.length ?? 0)

/** D3: never trust a device clock for more than ordering. */
export const clampSavedAt = (savedAt: number, now: number): number => Math.min(savedAt, now + FUTURE_SKEW_MS)

export type RowInvalid = 'shape' | 'kind' | 'key' | 'savedAt' | 'value'

/** A row off the wire, or why not. Does NOT check size — an over-size row is a refusal, not malformed. */
export const validateRow = (raw: unknown): { ok: true; row: ProfileItemRow } | { ok: false; reason: RowInvalid } => {
  if (!raw || typeof raw !== 'object') return { ok: false, reason: 'shape' }
  const r = raw as Record<string, unknown>
  if (typeof r.kind !== 'string' || !ITEM_KINDS.includes(r.kind as ItemKind)) return { ok: false, reason: 'kind' }
  const kind = r.kind as ItemKind
  if (typeof r.key !== 'string' || !validKey(kind, r.key)) return { ok: false, reason: 'key' }
  if (typeof r.savedAt !== 'number' || !Number.isSafeInteger(r.savedAt) || r.savedAt <= 0) return { ok: false, reason: 'savedAt' }
  if (r.value !== null && typeof r.value !== 'string') return { ok: false, reason: 'value' }
  const value = r.value as string | null
  // meta/reset and the merged kinds are never tombstones: a reset is a time, the merges have no delete.
  if (value === null && kind !== 'krea') return { ok: false, reason: 'value' }
  if (kind === 'practice' && value !== null && parseLedger(value) === null) return { ok: false, reason: 'value' }
  if (kind === 'newSeen' && value !== null && parseSeen(value) === null) return { ok: false, reason: 'value' }
  return { ok: true, row: { kind, key: r.key, value, savedAt: r.savedAt } }
}

// ----- LWW (D3) ----------------------------------------------------------------------------------

/**
 * The winner of two copies of one row. Newer `savedAt` wins. A TIE must still be deterministic on every
 * device or two of them disagree forever: a tombstone beats a value (the deletion was intended), then
 * the lexicographically larger value. Commutative and idempotent by construction.
 */
export const lwwPick = <T extends { value?: string | null; savedAt: number }>(a: T, b: T): T => {
  if (a.savedAt !== b.savedAt) return a.savedAt > b.savedAt ? a : b
  const av = a.value ?? null
  const bv = b.value ?? null
  if (av === null) return a
  if (bv === null) return b
  return av >= bv ? a : b
}

/** True when `remote` should replace what this device holds. A pending local write always wins (§4). */
export const remoteWins = (
  local: { savedAt: number; value?: string | null } | null,
  remote: { savedAt: number; value?: string | null },
  hasPendingLocal = false,
): boolean => {
  if (hasPendingLocal) return false
  if (!local) return true
  return lwwPick(local, remote) === remote && !(local.savedAt === remote.savedAt && (local.value ?? null) === (remote.value ?? null))
}

// ----- the practice ledger (per-entry max) --------------------------------------------------------

export interface LedgerEntry {
  misses: number
  seen: number
  lastSeenAt: number
}
export type Ledger = Record<string, LedgerEntry>

const nonNegInt = (n: unknown): number | null =>
  typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : null

/** A ledger off the wire, normalised; null when it isn't one. Bad entries are dropped, not fatal. */
export const parseLedger = (raw: string): Ledger | null => {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
  const out: Ledger = {}
  for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
    if (!k || k.length > MAX_KEY_CHARS || !v || typeof v !== 'object') continue
    const e = v as Record<string, unknown>
    const misses = nonNegInt(e.misses)
    const seen = nonNegInt(e.seen)
    if (misses === null || seen === null) continue
    out[k] = { misses, seen, lastSeenAt: nonNegInt(e.lastSeenAt) ?? 0 }
  }
  return out
}

/** Keep the `cap` most recently seen entries; ties broken by key so every device evicts the same ones. */
export const capLedger = (ledger: Ledger, cap = LEDGER_MAX_ENTRIES): Ledger => {
  const keys = Object.keys(ledger)
  if (keys.length <= cap) return ledger
  keys.sort((a, b) => ledger[b].lastSeenAt - ledger[a].lastSeenAt || (a < b ? -1 : a > b ? 1 : 0))
  const out: Ledger = {}
  for (const k of keys.slice(0, cap)) out[k] = ledger[k]
  return out
}

/**
 * Per-entry `max` of each field, then the cap. A join: idempotent, commutative, associative (up to the
 * cap, which keeps the same newest entries whichever order it runs in). Never a sum (header, D3).
 */
export const mergeLedger = (a: Ledger, b: Ledger): Ledger => {
  const out: Ledger = {}
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k]
    const y = b[k]
    out[k] = !x
      ? { ...y }
      : !y
        ? { ...x }
        : { misses: Math.max(x.misses, y.misses), seen: Math.max(x.seen, y.seen), lastSeenAt: Math.max(x.lastSeenAt, y.lastSeenAt) }
  }
  return capLedger(out)
}

/** Stable serialisation (sorted keys), so equal ledgers are equal strings on every device. */
export const serialiseLedger = (ledger: Ledger): string => {
  const out: Ledger = {}
  for (const k of Object.keys(ledger).sort()) out[k] = ledger[k]
  return JSON.stringify(out)
}

// ----- newSeen (set union) -----------------------------------------------------------------------

export const parseSeen = (raw: string): string[] | null => {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!Array.isArray(parsed)) return null
  return [...new Set(parsed.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= MAX_KEY_CHARS))].sort()
}

export const mergeSeen = (a: readonly string[], b: readonly string[]): string[] => [...new Set([...a, ...b])].sort()

export const serialiseSeen = (ids: Iterable<string>): string => JSON.stringify([...new Set(ids)].sort())

// ----- one row's merge, whatever its kind ---------------------------------------------------------

/**
 * Combine two copies of one row: LWW for krea and meta, the joins for the ledger and newSeen. The
 * merged row's `savedAt` is the newer of the two. Both copies must carry their value (the caller loads
 * the small merged kinds' bodies; krea compares on `savedAt` alone).
 */
export const mergeRow = (a: ProfileItemRow, b: ProfileItemRow): ProfileItemRow => {
  if (a.kind === 'practice' && a.value !== null && b.value !== null) {
    const la = parseLedger(a.value) ?? {}
    const lb = parseLedger(b.value) ?? {}
    return { ...a, value: serialiseLedger(mergeLedger(la, lb)), savedAt: Math.max(a.savedAt, b.savedAt) }
  }
  if (a.kind === 'newSeen' && a.value !== null && b.value !== null) {
    return { ...a, value: serialiseSeen(mergeSeen(parseSeen(a.value) ?? [], parseSeen(b.value) ?? [])), savedAt: Math.max(a.savedAt, b.savedAt) }
  }
  return lwwPick(a, b)
}

// ----- reset & pruning (D5) ----------------------------------------------------------------------

/** The newest reset among these rows, or 0. */
export const resetAtOf = (rows: Iterable<{ kind: ItemKind; key: string; savedAt: number }>): number => {
  let t = 0
  for (const r of rows) if (r.kind === 'meta' && r.key === RESET_ROW_KEY && r.savedAt > t) t = r.savedAt
  return t
}

/** A row the reset erased. The reset row itself never is. */
export const erasedByReset = (row: { kind: ItemKind; savedAt: number }, resetAt: number): boolean =>
  row.kind !== 'meta' && row.savedAt < resetAt

export const filterReset = <T extends { kind: ItemKind; savedAt: number }>(rows: readonly T[], resetAt: number): T[] =>
  rows.filter((r) => !erasedByReset(r, resetAt))

export const prunableTombstone = (row: { value?: string | null; tombstone?: boolean; savedAt: number }, now: number): boolean =>
  (row.value === null || row.tombstone === true) && now - row.savedAt > TOMBSTONE_TTL_MS

// ----- budgets ------------------------------------------------------------------------------------

/**
 * Newest first, as many as fit `budget` (by `rowSize`). Used for the pull (a second device may have
 * less room — §4) and for choosing what to push after a 413 (D6: the oldest pieces stop being pushed).
 * Skips a row that alone is over `ROW_MAX_CHARS`; never stops at the first that doesn't fit, so a big
 * old piece can't block smaller newer ones.
 */
export const fitNewest = <T extends { key: string; value?: string | null; savedAt: number; size?: number }>(
  rows: readonly T[],
  budget: number,
): T[] => {
  const sorted = [...rows].sort((a, b) => b.savedAt - a.savedAt || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
  const out: T[] = []
  let used = 0
  for (const r of sorted) {
    const n = r.size ?? rowSize(r)
    if ((r.value?.length ?? 0) > ROW_MAX_CHARS) continue
    if (used + n > budget) continue
    used += n
    out.push(r)
  }
  return out
}

/** The manifest rows this device should fetch bodies for: newer than its copy, and not erased. */
export const needsFetch = (
  local: ReadonlyMap<string, number>,
  remote: readonly ManifestEntry[],
  resetAt: number,
): ManifestEntry[] =>
  remote.filter((m) => {
    if (erasedByReset(m, resetAt)) return false
    const mine = local.get(itemKey(m.kind, m.key))
    return mine === undefined || m.savedAt > mine
  })

// ----- the server's write plan --------------------------------------------------------------------

export type Refusal = 'invalid' | 'too_big' | 'over_cap'
/**
 * stored  — the incoming row is now the server's copy
 * merged  — ledger/newSeen joined with the server's; `value` is the joined copy to keep locally
 * kept    — the server's copy is newer (LWW); the client should pull it
 * erased  — older than the child's reset; the client must drop its local copy
 */
export type AckOutcome = 'stored' | 'merged' | 'kept' | 'erased'

export interface Ack {
  kind: ItemKind
  key: string
  savedAt: number
  outcome: AckOutcome
  value?: string | null
}

export interface PutPlan {
  /** Rows to insert-or-replace, complete. */
  upserts: ProfileItemRow[]
  /** itemKeys to delete (reset-erased, pruned tombstones). */
  deletes: string[]
  acks: Ack[]
  refused: { kind?: ItemKind; key?: string; reason: Refusal }[]
  /** The child's total after the plan. */
  usage: number
  overCap: boolean
}

/**
 * Everything `PUT /api/profile-data` decides, as data. `existing` is the child's manifest, with values
 * loaded for practice/newSeen/meta (they are tiny and merge); `incoming` is the raw body rows. The
 * endpoint only checks ownership, runs this, and applies `upserts`/`deletes` — so the rules are tested
 * here, not through a database.
 *
 * Over-cap rows are refused individually and the rest still apply (one fat piece must not freeze a
 * child's sync); `overCap` tells the endpoint to answer 413 with `usage`.
 */
export const planPut = (existing: readonly StoredRow[], incoming: readonly unknown[], now: number): PutPlan => {
  const byKey = new Map<string, StoredRow>()
  for (const r of existing) byKey.set(itemKey(r.kind, r.key), r)
  const acks: Ack[] = []
  const refused: PutPlan['refused'] = []
  const valid: ProfileItemRow[] = []
  for (const raw of incoming) {
    const v = validateRow(raw)
    if (!v.ok) {
      const r = (raw ?? {}) as Record<string, unknown>
      refused.push({
        kind: typeof r.kind === 'string' && ITEM_KINDS.includes(r.kind as ItemKind) ? (r.kind as ItemKind) : undefined,
        key: typeof r.key === 'string' ? r.key.slice(0, MAX_KEY_CHARS) : undefined,
        reason: 'invalid',
      })
      continue
    }
    const row = { ...v.row, savedAt: clampSavedAt(v.row.savedAt, now) }
    if ((row.value?.length ?? 0) > ROW_MAX_CHARS) {
      refused.push({ kind: row.kind, key: row.key, reason: 'too_big' })
      continue
    }
    valid.push(row)
  }

  const resetAt = Math.max(resetAtOf(existing), resetAtOf(valid))
  const upserts = new Map<string, ProfileItemRow>()
  const deletes = new Set<string>()

  // The reset erases what it predates, and stale tombstones go.
  for (const r of existing) {
    const k = itemKey(r.kind, r.key)
    if (erasedByReset(r, resetAt) || prunableTombstone(r, now)) deletes.add(k)
  }

  const current = (k: string): StoredRow | undefined => (deletes.has(k) ? undefined : byKey.get(k))
  let usage = 0
  for (const r of existing) if (!deletes.has(itemKey(r.kind, r.key))) usage += r.size

  for (const row of valid) {
    const k = itemKey(row.kind, row.key)
    if (erasedByReset(row, resetAt)) {
      acks.push({ kind: row.kind, key: row.key, savedAt: row.savedAt, outcome: 'erased' })
      continue
    }
    const prior = upserts.get(k) ?? current(k)
    let next: ProfileItemRow
    let outcome: AckOutcome
    if (!prior) {
      next = row
      outcome = 'stored'
    } else if (row.kind === 'practice' || row.kind === 'newSeen') {
      next = prior.value == null ? row : mergeRow({ ...prior, value: prior.value } as ProfileItemRow, row)
      // Devices decide whether to fetch a merged row by "did its savedAt move past the one I merged". So
      // a join that CHANGED the stored copy must move it, even when both writes share a millisecond.
      if (prior.value != null && next.value !== prior.value && next.savedAt <= prior.savedAt) {
        next = { ...next, savedAt: prior.savedAt + 1 }
      }
      outcome = next.value === row.value ? 'stored' : 'merged'
    } else {
      // A krea body isn't loaded server-side (only the manifest), so with an unknown prior value the
      // row must be STRICTLY newer: an equal `savedAt` is the same write pushed twice, kept as is.
      const rowWins = prior.value === undefined ? row.savedAt > prior.savedAt : lwwPick<{ value?: string | null; savedAt: number }>(prior, row) === row
      if (!rowWins) {
        acks.push({ kind: row.kind, key: row.key, savedAt: prior.savedAt, outcome: 'kept' })
        continue
      }
      next = row
      outcome = 'stored'
    }
    const before = upserts.has(k) ? rowSize(upserts.get(k)!) : (current(k)?.size ?? 0)
    const after = rowSize(next)
    if (after > before && usage - before + after > CHILD_MAX_CHARS) {
      refused.push({ kind: row.kind, key: row.key, reason: 'over_cap' })
      continue
    }
    usage += after - before
    upserts.set(k, next)
    deletes.delete(k)
    acks.push({
      kind: row.kind,
      key: row.key,
      savedAt: next.savedAt,
      outcome,
      ...(outcome === 'merged' ? { value: next.value } : {}),
    })
  }

  return {
    upserts: [...upserts.values()],
    deletes: [...deletes],
    acks,
    refused,
    usage,
    overCap: refused.some((r) => r.reason === 'over_cap'),
  }
}
