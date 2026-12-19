// Runtime binding of the Natur gate (Natur PRD-01 §4.3). The RULE is pure in `config/naturGate.ts`;
// this file only supplies its inputs, the way `adultDevTools.ts` binds `showsDevTools`.
//
// `DEV` already ORs in the harness build (`devHarness.ts`), so it fills both the dev and the harness
// inputs. Not gated by `?hidetools=1`: that param forces the production shape of the ADULT tools only.
import { BL_TIER } from '../config/backendTarget'
import { DEV } from './devHarness'
import { showsNatur } from '../config/naturGate'

/** True on staging, in local dev and in a harness build; false on production until the release. */
export const naturShown = (): boolean => showsNatur(BL_TIER, DEV, DEV)
