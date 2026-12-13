// `/api/profile-data` — a signed-in child's Krea pieces, practice ledger and newSeen (accounts PRD-03).
// All logic is in lib/profile-data.ts, shared verbatim with the dev-server.js mirror; this file is the
// Vercel edge: origin allow-list → session → per-ACCOUNT rate limit, in that order, like api/progress.ts.

import type { VercelRequest, VercelResponse } from '@vercel/node'
import { randomUUID } from 'node:crypto'
import { applyCors, isAllowedOrigin, logServerError, rateLimit } from '../lib/server-utils.js'
import { requireSession } from '../lib/session.js'
import { getPool } from '../lib/db.js'
import { handleProfileData, pgStore } from '../lib/profile-data.js'
import { PROFILE_DATA_RATE_PER_MIN } from '../src/config/profileItems.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  applyCors(req, res)
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (!isAllowedOrigin(req)) return res.status(403).json({ error: 'Forbidden origin' })

  const session = await requireSession(req, res)
  if (!session) return
  if (!rateLimit(req, res, { scope: 'profile-data', limit: PROFILE_DATA_RATE_PER_MIN, windowMs: 60_000, subject: session.userId })) {
    return
  }

  try {
    const out = await handleProfileData(
      { method: req.method ?? 'GET', query: req.query, body: req.body },
      session.userId,
      pgStore(getPool(), randomUUID),
      Date.now(),
    )
    return res.status(out.status).json(out.json)
  } catch (error) {
    await logServerError(req, 'ProfileData', error)
    return res.status(500).json({ error: 'Synkronisering mislykkedes' })
  }
}
