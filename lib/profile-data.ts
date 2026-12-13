// `/api/profile-data` — the device-data side store (accounts PRD-03): Krea pieces, the practice ledger
// and newSeen for a SIGNED-IN child. Never the v4 progress document; that stays in `/api/progress`.
//
// The whole request logic lives HERE, behind a small `ProfileDataStore` interface, and both
// `api/profile-data.ts` and the `dev-server.js` mirror call `handleProfileData` — so the two can't drift
// in behaviour (the mirror rule in `.claude/rules/api-endpoints.md`), and the ownership / `deletedAt` /
// cap rules are tested against an in-memory store (`profile-data.test.ts`) rather than through Neon.
// Every DECISION about rows is `planPut` in the pure `src/config/profileItems.ts`.
//
// FAIL-SOFT ON A MISSING TABLE. A push to `master` deploys this to production immediately, while the
// `profileItem` table exists only where `auth:migrate --apply` has run (staging first; production is an
// owner step). Until then every call answers 503 `not_migrated` — the client treats that as "offline",
// which the app already is, by design, for every endpoint (local-first) — and the child-delete cleanup
// in `api/profiles.ts` swallows it so a delete never fails for want of this table.
//
// `.js` specifiers: Vercel ships the compiled sibling and rewrites nothing (lib/serverImports.test.ts).

import type pg from 'pg'
import {
  MAX_KEYS_PER_GET,
  MAX_PUT_CHARS,
  MAX_ROWS_PER_PUT,
  itemKey,
  parseItemKey,
  planPut,
  resetAtOf,
  type ItemKind,
  type ProfileItemRow,
  type StoredRow,
} from '../src/config/profileItems.js'

export const PROFILE_DATA_TABLE = 'profileItem'

export interface ProfileOwner {
  userId: string
  deletedAt: Date | string | null
}

/** Everything the handler needs from a database. `pgStore` is the real one. */
export interface ProfileDataStore {
  ownerOf(profileId: string): Promise<ProfileOwner | null>
  /** Every row of one child: no krea values (they can be large), values for the small merged kinds. */
  manifest(profileId: string): Promise<StoredRow[]>
  bodies(profileId: string, itemKeys: string[]): Promise<ProfileItemRow[]>
  /** One transaction. Upserts only land over an OLDER-or-equal stored copy (a concurrent PUT can't regress it). */
  apply(profileId: string, upserts: ProfileItemRow[], deletes: string[], now: number): Promise<void>
  deleteAll(profileId: string): Promise<void>
}

export interface ProfileDataRequest {
  method: string
  query: Record<string, unknown>
  body: unknown
}

export interface ProfileDataResponse {
  status: number
  json: unknown
}

/** Postgres `undefined_table` — the endpoint shipped before this tier was migrated. */
export const isMissingTable = (err: unknown): boolean =>
  !!err && typeof err === 'object' && (err as { code?: unknown }).code === '42P01'

const NOT_MIGRATED: ProfileDataResponse = { status: 503, json: { error: 'Ikke tilgængelig', code: 'not_migrated' } }

const str = (v: unknown): string | undefined => (Array.isArray(v) ? str(v[0]) : typeof v === 'string' ? v : undefined)

/**
 * The request, after `isAllowedOrigin` + `requireSession` + `rateLimit` have run in the caller (that
 * triple is `VercelRequest`/Express-shaped, so it stays at the edge). Throws only for a real fault;
 * the caller logs it and answers a generic 500.
 */
export async function handleProfileData(
  req: ProfileDataRequest,
  userId: string,
  store: ProfileDataStore,
  now: number,
): Promise<ProfileDataResponse> {
  try {
    const body = (req.body ?? {}) as { profileId?: unknown; rows?: unknown }
    const profileId = req.method === 'GET' ? str(req.query.profileId) : body.profileId
    if (typeof profileId !== 'string' || !profileId || profileId.length > 100) {
      return { status: 400, json: { error: 'profileId is required' } }
    }

    // Ownership: a profile id is not a capability. A soft-deleted child is gone. Same 404 for both, and
    // for "doesn't exist", so the answer never says whose ids exist.
    const owner = await store.ownerOf(profileId)
    if (!owner || owner.userId !== userId || owner.deletedAt) {
      return { status: 404, json: { error: 'Ukendt profil' } }
    }

    if (req.method === 'GET') {
      const keysParam = str(req.query.keys)
      if (keysParam !== undefined) {
        const keys = keysParam.split(',').filter(Boolean)
        if (keys.length > MAX_KEYS_PER_GET) return { status: 400, json: { error: 'too many keys' } }
        const parsed = keys.map(parseItemKey)
        if (parsed.some((k) => !k)) return { status: 400, json: { error: 'bad key' } }
        const rows = await store.bodies(profileId, keys)
        return { status: 200, json: { rows } }
      }
      const rows = await store.manifest(profileId)
      return {
        status: 200,
        json: {
          resetAt: resetAtOf(rows),
          usage: rows.reduce((n, r) => n + r.size, 0),
          rows: rows.map((r) => ({ kind: r.kind, key: r.key, savedAt: r.savedAt, size: r.size, tombstone: r.tombstone })),
        },
      }
    }

    if (req.method === 'PUT') {
      if (!Array.isArray(body.rows)) return { status: 400, json: { error: 'rows must be an array' } }
      if (body.rows.length > MAX_ROWS_PER_PUT || JSON.stringify(body.rows).length > MAX_PUT_CHARS) {
        return { status: 413, json: { error: 'request too large' } }
      }
      const existing = await store.manifest(profileId)
      const plan = planPut(existing, body.rows, now)
      if (plan.upserts.length || plan.deletes.length) await store.apply(profileId, plan.upserts, plan.deletes, now)
      return {
        status: plan.overCap ? 413 : 200,
        json: { acks: plan.acks, refused: plan.refused, usage: plan.usage },
      }
    }

    return { status: 405, json: { error: 'Method not allowed' } }
  } catch (err) {
    if (isMissingTable(err)) return NOT_MIGRATED
    throw err
  }
}

/**
 * Remove one child's side data — the soft delete in `/api/profiles` calls this (D5). Never throws for a
 * tier whose table doesn't exist yet: the delete itself must not depend on this table. Any other
 * failure is reported to the caller to LOG, and the delete still succeeds — the `deletedAt` check above
 * already hides the rows, and account deletion cascades them away.
 */
export async function deleteProfileData(store: ProfileDataStore, profileId: string): Promise<'deleted' | 'not_migrated' | Error> {
  try {
    await store.deleteAll(profileId)
    return 'deleted'
  } catch (err) {
    if (isMissingTable(err)) return 'not_migrated'
    return err instanceof Error ? err : new Error(String(err))
  }
}

// ----- the Postgres store --------------------------------------------------------------------------

interface ManifestRow {
  kind: ItemKind
  key: string
  savedAt: string | number
  size: number
  tombstone: boolean
  value: string | null
}

const T = `"${PROFILE_DATA_TABLE}"`
const rowKeyOf = (profileId: string, kind: ItemKind, key: string): string => `${profileId}|${itemKey(kind, key)}`

/** Raw SQL over the shared pool: the manifest must not drag krea bodies along, and the upsert is one statement. */
export function pgStore(pool: pg.Pool, newId: () => string): ProfileDataStore {
  return {
    async ownerOf(profileId) {
      const r = await pool.query<ProfileOwner>('select "userId", "deletedAt" from "childProfile" where id = $1', [profileId])
      return r.rows[0] ?? null
    },

    async manifest(profileId) {
      const r = await pool.query<ManifestRow>(
        `select kind, key, "savedAt", size, (value is null) as tombstone,
                case when kind <> 'krea' then value end as value
           from ${T} where "profileId" = $1`,
        [profileId],
      )
      return r.rows.map((x) => ({
        kind: x.kind,
        key: x.key,
        savedAt: Number(x.savedAt),
        size: Number(x.size),
        tombstone: x.tombstone,
        ...(x.kind !== 'krea' ? { value: x.value } : {}),
      }))
    },

    async bodies(profileId, itemKeys) {
      if (!itemKeys.length) return []
      const r = await pool.query<ManifestRow>(
        `select kind, key, value, "savedAt" from ${T} where "profileId" = $1 and "rowKey" = any($2::text[])`,
        [profileId, itemKeys.map((k) => `${profileId}|${k}`)],
      )
      return r.rows.map((x) => ({ kind: x.kind, key: x.key, value: x.value, savedAt: Number(x.savedAt) }))
    },

    async apply(profileId, upserts, deletes, now) {
      const c = await pool.connect()
      try {
        await c.query('begin')
        if (deletes.length) {
          await c.query(`delete from ${T} where "profileId" = $1 and "rowKey" = any($2::text[])`, [
            profileId,
            deletes.map((k) => `${profileId}|${k}`),
          ])
        }
        if (upserts.length) {
          const at = new Date(now)
          await c.query(
            `insert into ${T} (id, "profileId", "rowKey", kind, key, value, "savedAt", size, "updatedAt")
             select u.id, $1, u."rowKey", u.kind, u.key, u.value, u."savedAt", u.size, $2
               from unnest($3::text[], $4::text[], $5::text[], $6::text[], $7::text[], $8::bigint[], $9::int[])
                 as u(id, "rowKey", kind, key, value, "savedAt", size)
             on conflict ("rowKey") do update
               set value = excluded.value, "savedAt" = excluded."savedAt", size = excluded.size, "updatedAt" = excluded."updatedAt"
               where ${T}."savedAt" <= excluded."savedAt"`,
            [
              profileId,
              at,
              upserts.map(() => newId()),
              upserts.map((u) => rowKeyOf(profileId, u.kind, u.key)),
              upserts.map((u) => u.kind),
              upserts.map((u) => u.key),
              upserts.map((u) => u.value),
              upserts.map((u) => u.savedAt),
              upserts.map((u) => u.key.length + (u.value?.length ?? 0)),
            ],
          )
        }
        await c.query('commit')
      } catch (err) {
        await c.query('rollback').catch(() => {})
        throw err
      } finally {
        c.release()
      }
    },

    async deleteAll(profileId) {
      await pool.query(`delete from ${T} where "profileId" = $1`, [profileId])
    },
  }
}
