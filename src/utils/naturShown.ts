// Runtime binding of the Natur gate (Natur PRD-01 §4.3). The RULE is pure in `config/naturGate.ts`;
// this file only supplies its inputs, the way `adultDevTools.ts` binds `showsDevTools`.
//
// `DEV` already ORs in the harness build (`devHarness.ts`), so it fills both the dev and the harness
// inputs. Not gated by `?hidetools=1`: that param forces the production shape of the ADULT tools only.
import { BL_TIER } from '../config/backendTarget'
import { DEV } from './devHarness'
import { showsNatur } from '../config/naturGate'

/**
 * Staged roll-in: W1 lands the section and its data with NO UI; the door, its menu and the 5th
 * Indstillinger row arrive together in W2, which deletes this constant. Until then nothing shows,
 * on any tier.
 */
const NATUR_UI_BUILT = false

/** True on staging, in local dev and in a harness build; false on production until the release. */
export const naturShown = (): boolean => NATUR_UI_BUILT && showsNatur(BL_TIER, DEV, DEV)
