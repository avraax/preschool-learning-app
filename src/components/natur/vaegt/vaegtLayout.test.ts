// Let eller tung's stage over the device matrix (one-tap rebuild 2026-12-20): it fits; held level by the
// stand alone (nothing under the plank to hide the tip, nothing on it but the two objects); tipped, the heavy end TOUCHES the ground (a
// real seesaw doesn't stop halfway) and the heavy side is the one that goes down; a raised object (the
// biggest size) stays inside the stage; every object is a touch target; and the sounds come before the voice.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import ffmpeg from 'ffmpeg-static'
import {
  TIP_DELAY_MS, CONTACT_AT, DUNK_SFX_MS, PIVOT_Y, RESOLVE_MS, TIP_MS, TILT_CAP_DEG, endPoint, seatPoint, seesawGeometry, sizeScale, vaegtLayout,
} from './vaegtLayout.ts'
import { tiltSide } from '../../../config/natur/vaegt.ts'

// Zone fields (under the header, above the Hør igen band) for the matrix sizes.
const FIELDS: Array<[string, number, number]> = [
  ['iPad Pro 12.9 landscape', 1326, 820],
  ['iPad landscape 1024×768', 984, 590],
  ['iPad split view', 638, 820],
  ['iPad portrait', 728, 880],
  ['phone landscape 844×390', 804, 290],
  ['phone landscape 667×375', 627, 275],
  ['phone portrait 375×667', 335, 520],
  ['desktop 1440×900', 1400, 750],
]

for (const [name, w, h] of FIELDS) {
  test(`${name}: fits, tips to the ground, objects stay inside, ≥ 44 px`, () => {
    const L = vaegtLayout(w, h)
    assert.ok(L.w <= w && L.h <= h, 'the stage fits its field')
    const g = seesawGeometry(L.w, L.h)
    assert.ok(g.base * sizeScale(1) >= 44, `smallest object ${g.base * sizeScale(1)}`)
    // Tipped: the heavy end touches the ground (not above it, not through it), within the cap.
    assert.ok(g.contactDeg >= 12 && g.contactDeg <= 21, `contact ${g.contactDeg}° — a real seesaw tips ~15–20°`)
    assert.ok(g.contactDeg <= TILT_CAP_DEG)
    for (const side of [-1, 1] as const) {
      const down = endPoint(g, side, side * g.contactDeg)
      assert.ok(Math.abs(down.y - g.groundY) < 1 || g.contactDeg === TILT_CAP_DEG, `the end meets the ground (${down.y} vs ${g.groundY})`)
    }
    // The biggest object on the RAISED seat stays inside the stage, and sideways too.
    const big = g.base * sizeScale(5)
    for (const deg of [-g.contactDeg, 0, g.contactDeg]) {
      for (const side of [-1, 1] as const) {
        const p = seatPoint(g, side, deg)
        assert.ok(p.y - big >= -0.5, `a raised rank-5 object leaves the stage at ${deg}°`)
        assert.ok(p.x - big / 2 >= -1 && p.x + big / 2 <= g.w + 1, `an object pokes out sideways at ${deg}°`)
      }
    }
    assert.ok(g.pivotY - PIVOT_Y * g.plankH > 0, 'the plank is inside the stage')
  })
}

test('the heavy side goes DOWN on screen, for every pair the data can produce', () => {
  const g = seesawGeometry(800, 420)
  for (const [l, r] of [[1, 6000], [6000, 1], [100, 300], [600, 150]]) {
    const deg = tiltSide(l, r) * g.contactDeg
    const left = seatPoint(g, -1, deg), right = seatPoint(g, 1, deg)
    if (r > l) assert.ok(right.y > left.y, `${l} vs ${r}: the right (heavier) seat must be lower`)
    else assert.ok(left.y > right.y, `${l} vs ${r}: the left (heavier) seat must be lower`)
  }
  assert.equal(tiltSide(5, 5), 0)
})

// The owner's order (2026-12-20, flyder): the experiment's sounds first, THEN the voice. The voice is the
// hit's, at RESOLVE_MS; the thunk (MEASURED from the shipped file) must be over by then.
test('the creak and the thunk come before the voice', () => {
  const file = new URL('../../../../public/sounds/ui/natur-vaegt-dunk.mp3', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
  const r = spawnSync(ffmpeg as unknown as string, ['-i', file, '-f', 'null', '-'], { encoding: 'utf8' })
  const [, mm, ss] = r.stderr.match(/Duration: \d+:(\d+):([\d.]+)/) ?? []
  const ms = (Number(mm) * 60 + Number(ss)) * 1000
  assert.ok(ms > 0 && ms <= DUNK_SFX_MS + 20, `the thunk is ${ms} ms, longer than DUNK_SFX_MS`)
  assert.ok(TIP_DELAY_MS + TIP_MS * CONTACT_AT + DUNK_SFX_MS <= RESOLVE_MS, 'the voice must come after the thunk')
  assert.ok(RESOLVE_MS <= 1800, 'the result never waits long enough to feel slow')
})
