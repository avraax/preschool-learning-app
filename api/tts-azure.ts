import { VercelRequest, VercelResponse } from '@vercel/node'
import { buildSsml, synthesizeAzure, resolveVoice, lexiconUriForRequest } from '../shared-azure-tts.js'
import { TTS_CONFIG } from '../shared-tts-config.js'
import { logServerError, applyCors, isAllowedOrigin, rateLimit } from '../lib/server-utils.js'
import { requirePaidAccess } from '../lib/paid-guard.js'

const VOICE_TYPES = new Set(['primary', 'backup', 'male', 'english'])
// The longest narration line is far under this; VoiceLab/audit auditioning fits too.
const TTS_MAX_TEXT = 1000
// Per account per hour. Owner auditioning a whole clip set is a few thousand characters.
const TTS_CHARS_PER_HOUR = 20_000

export default async function handler(req: VercelRequest, res: VercelResponse) {
  applyCors(req, res)

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }
  if (!isAllowedOrigin(req)) {
    return res.status(403).json({ error: 'Forbidden origin' })
  }
  // HARD GATE (accounts PRD §4.6): Azure bills per character synthesized, so this route requires a
  // server-minted access JWT. 401 { code: 'need_access_token' } tells the client to mint-and-retry
  // once rather than to log the adult out. Note the PREBAKED narration under /sounds/tts/ stays
  // public and ungated — only this live fallback is gated.
  const access = await requirePaidAccess(req, res)
  if (!access) return
  // Billing guard, now keyed on the ACCOUNT rather than the IP. High ceiling: a fast-tapping game
  // session legitimately fires many short syntheses/minute (most are served from the client +
  // edge cache, not here).
  // 60/min, was 200: every line the app speaks is prebaked, so a game fires almost none of these.
  if (!rateLimit(req, res, { scope: 'tts', limit: 60, windowMs: 60_000, subject: access.sub })) {
    return
  }

  try {
    const {
      text,
      voiceType = 'primary',
      voiceName,
      lang,
      speed,
      pitch,
      useLexicon = true,
      ipa,
    } = req.body ?? {}

    // ---- input validation at the trust boundary (no `as any`) ----
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'Text is required and must be a string' })
    }
    if (text.length > TTS_MAX_TEXT) {
      return res.status(400).json({ error: `Text too long (max ${TTS_MAX_TEXT} characters)` })
    }
    // THE BILLING BOUND since sign-up opened to everyone (2026-12-12): until then the closed allowlist
    // WAS this endpoint's cost control. Azure bills per character, so the budget is in characters.
    // In-memory per instance (resets on a cold start), so it bounds a runaway account rather than
    // walling it — a durable per-day quota would need a table. Mirrored in dev-server.js.
    if (
      !rateLimit(req, res, {
        scope: 'tts-chars',
        limit: TTS_CHARS_PER_HOUR,
        windowMs: 3_600_000,
        subject: access.sub,
        weight: text.length,
      })
    ) {
      return
    }
    if (typeof voiceType !== 'string' || (!voiceName && !VOICE_TYPES.has(voiceType))) {
      return res.status(400).json({ error: 'Invalid voiceType' })
    }
    if (speed !== undefined && (typeof speed !== 'number' || speed < 0.25 || speed > 3)) {
      return res.status(400).json({ error: 'Invalid speed (0.25–3)' })
    }
    if (voiceName !== undefined && typeof voiceName !== 'string') {
      return res.status(400).json({ error: 'Invalid voiceName' })
    }
    if (pitch !== undefined && (typeof pitch !== 'string' || !/^[+-]?\d{1,3}%$/.test(pitch))) {
      return res.status(400).json({ error: 'Invalid pitch (e.g. "+20%" / "-25%")' })
    }
    if (ipa !== undefined && (typeof ipa !== 'string' || ipa.length > 200)) {
      return res.status(400).json({ error: 'Invalid ipa' })
    }

    // Resolve the voice: explicit (VoiceLab auditioning) or by type (the games).
    const resolved = voiceName
      ? { name: voiceName, lang: typeof lang === 'string' ? lang : 'da-DK' }
      : resolveVoice(voiceType)

    // Lexicon is da-DK only and opt-out-able (VoiceLab A/B "with/without lexicon").
    const isDanish = resolved.lang.startsWith('da')
    const proto = (req.headers['x-forwarded-proto'] as string) || 'https'
    const lexiconUri = useLexicon && isDanish ? lexiconUriForRequest(req.headers.host, proto) : null

    const ssml = buildSsml({
      text,
      voiceName: resolved.name,
      lang: resolved.lang,
      speed,
      pitch: typeof pitch === 'string' ? pitch : null,
      lexiconUri,
      ipa: typeof ipa === 'string' ? ipa : null,
    })

    const audioContent = await synthesizeAzure({
      key: process.env.AZURE_SPEECH_KEY,
      region: process.env.AZURE_SPEECH_REGION,
      ssml,
      outputFormat: TTS_CONFIG.outputFormat,
    })

    // NB: POST responses are NOT cached by browsers/edge, so a Cache-Control here does nothing
    // (PRD-06 §P1). The real shared warm cache is the prebaked static files under /sounds/tts/;
    // this endpoint only handles genuinely dynamic text. Be explicit that it isn't cacheable.
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', 'application/json')
    return res.status(200).json({ audioContent })
  } catch (error) {
    // Full detail goes to the server log only — never leaked to the client (PRD-03 §P3).
    await logServerError(req, 'TTS', error)
    return res.status(500).json({ error: 'Text-to-speech synthesis failed' })
  }
}

export const config = {
  runtime: 'nodejs',
  maxDuration: 10,
}
