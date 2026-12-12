// "May the guest book be handed to the child about to be created?" — one pure predicate.
//
// PURE AND NODE-IMPORTABLE by design: no `window`, no `localStorage`, no `Date.now()`, no `crypto`. The
// caller reads the state (the claimed flag, the guest document, the roster) and passes it in, so the
// decision can be unit-tested exhaustively without a DOM. Explicit `.ts` extensions for the same reason.
//
// WHY THE ANSWER IS ALMOST ALWAYS "NO" (adult-login-visibility PRD §6):
//
// The only safe adoption is a COPY onto a brand-new child with no server row. `api/progress.ts` stores a
// first PUT for a child that has no `profileProgress` row verbatim — no merge, no `baseRev` check, no
// anti-rollback — so the guest document simply BECOMES the child's first server version and no CRDT join
// ever runs. Every hazard is avoided rather than handled:
//
//   • `getDeviceId()` is per DEVICE, not per profile, so the guest book and any child book on this iPad
//     key their G-Counter ledger entry identically. `mergeLedger` takes a per-device `max`, so merging a
//     guest doc at 200 XP into a child at 300 XP yields 300, not 500 — silently. Copying onto an empty
//     target joins nothing, so it cannot fire.
//   • Re-keying the ledger under a synthetic device id to dodge that trips `wentBackwards` on the server
//     (any device entry that disappears or decreases is rejected) — a permanent 409 after three retries,
//     then a quiet, permanently dirty profile.
//
// Hence `rosterCount === 0`: an account that already has children is outside the free window, and we
// cannot know WHICH of those children the guest was anyway. That is a reasoned no, not a gap.

import { totalSlots, totalXp, type PersistedProgress } from './progressSchema.ts'
import { rewardNumber } from './progression.ts'

export interface GuestAdoptionInput {
  /** `guestBookClaimed()` — the device-scoped one-way flag. */
  claimed: boolean
  /** The guest book, already through `normalizePersisted` (a non-v4 blob arrives here as `null`). */
  guestDoc: PersistedProgress | null
  /** How many children the account has. Only ZERO is eligible — see the header. */
  rosterCount: number
  /**
   * Has a roster refresh ANSWERED yet? "No children" and "we haven't asked yet" are different states
   * (`.claude/rules/auth.md`), and reading `profiles.length === 0` directly has already shipped one bug.
   */
  rosterSettled: boolean
  /** A real session exists. Without one there is no account to adopt INTO. */
  hasSessionToken: boolean
  /**
   * The guest's unfinished Krea pieces on this device (`kreaSession.count(GUEST_PROFILE_ID)`). Krea free
   * play earns NO XP, so a guest who only built or drew had an "untouched" book and was never asked —
   * and their pieces stayed behind under the guest key. They count as something to ask about.
   */
  kreaPieces?: number
}

export interface GuestAdoptionOffer {
  offer: boolean
  /**
   * The child-facing number of rewards in the guest book, for the hint copy. Derived through the pure
   * `rewardNumber()` — never `collectedFromLevel` recomputed inline, and never `globalLevel()`.
   */
  stickers: number
  /** Unfinished Krea pieces that move with it, for the hint copy. */
  kreaPieces: number
}

const NO_OFFER: GuestAdoptionOffer = { offer: false, stickers: 0, kreaPieces: 0 }

/** The caption under the checkbox: what actually moves. Pure, so every combination is testable. */
export function guestOfferHint(stickers: number, kreaPieces: number): string {
  const book = stickers === 1 ? '1 klistermærke følger med' : `${stickers} klistermærker følger med`
  if (kreaPieces <= 0) return `${book}.`
  if (stickers <= 0) return 'De påbegyndte tegninger og byggerier følger med.'
  return `${book} — og de påbegyndte tegninger og byggerier.`
}

export function guestAdoptionOffer(input: GuestAdoptionInput): GuestAdoptionOffer {
  const { claimed, guestDoc, rosterCount, rosterSettled, hasSessionToken } = input
  const kreaPieces = Math.max(0, input.kreaPieces ?? 0)

  if (claimed) return NO_OFFER
  if (!hasSessionToken) return NO_OFFER
  if (!rosterSettled) return NO_OFFER
  if (rosterCount !== 0) return NO_OFFER
  const played = !!guestDoc && totalXp(guestDoc) > 0
  // An untouched guest book with no unfinished Krea piece is worth nothing; asking is pure noise.
  if (!played && kreaPieces === 0) return NO_OFFER

  return { offer: true, stickers: played && guestDoc ? rewardNumber(totalSlots(guestDoc)) : 0, kreaPieces }
}
