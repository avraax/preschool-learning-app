---
paths:
  - "src/components/math/cube/**"
  - "src/config/cube/**"
---

# Professorterning — `math.cube` (`/math/terning` → `/laer`, `/fri`, `/egen`)

PRD: `plans/cube/tmp-prd-cube-01-professorterning.md`. Three cards, nothing locked. Never say "Rubik"
anywhere public (trademark; guarded).

- **Two solvers, two jobs.** `methodSolver.ts` solves the way the lessons teach (eight stages); it is the
  one whose steps a child can learn. `shortSolve.ts` (min2phase) is only the short way home; its tables
  freeze a screen, so only `shortSolve.worker.ts` imports it statically.
- **Turns are said from the HELD cube.** A `Hold` (up + front) goes with every step, and the front is chosen
  so that the back, which the camera sees, changes. A turn is drawn by one path (`applyTurn`).
- **Colours are not places.** A real cube may have another colour layout: `Layout` maps place → colour;
  cubes are stored as places, painted stickers as colours (`ownCube.inColors`).
- **Every line is built in `config/cube/cubePhrases.ts` and listed by `allCubeLines()`**, then baked. Adult
  text that is only read lives in `cameraConsent.ts`, because the PIN dialog is in the first load.
- Fri terning pays nothing. Min egen terning pays per solve, and only from `MIN_PAID_TURNS` turns away.

## How it looks
The cube hovers just over the table in the middle of the SCREEN, on every screen (owner, 2026-12-26), with a shadow
CAST by its pieces (`floorShadow.ts`). `CubeRoom near` is the same room seen from the table; never blurred.
An arrow is a slim ribbon LYING on its side (`cubeView.ribbon`), tail fading; a half turn is one longer sweep, never two
heads (owner). Only ONE strong button per screen (two only when it is a choice); a resting one is white with faded
words. A faded sticker is plain grey: half-faded colours read as new ones. Tipped to show its underside, the cube keeps its
shadow: the table never moves. Each step the side sets off and goes back first (`CubeStage preview`), and that is not a turn.

## The camera — the only one in the app, video only
- `scan/cubeCamera.ts` holds the one `getUserMedia` call. The policy, the store text, `Info.plist` and
  `policy-verification.md` describe it, so a change there is a change to all four. Guards:
  `capacitorConfig.test.ts`, `legalContent.test.ts`, `cubeGuards.test.ts`.
- `cube/scan/` may import only itself, the cube model and `config/cube/`; no picture leaves it.
- Only the PREVIEW is mirrored (CSS). A mirrored reading makes every side impossible.
- The preview carries `captureExcludeProps`, or a feedback screenshot would show the child.
- Every way in passes `useCameraGate` (adult gate → explanation → the system's question).
- StrictMode opens the camera twice: a cancelled opening may only clear `srcObject` if it is still its own.
- Six sides are read TOGETHER, first nine of each colour, then (`readWhole.ts`) by dealing out real PIECES: glare
  made a real cube unreadable by colour alone. Only `SURE_MARGIN` acts by itself; a twisted corner is never mended.
  A nearly solved cube fits several cubes, so one side is asked for again.
- A sticker lights up when read alike 4 times, a side is taken when all nine are lit (`ScanSession.lit`). A side that
  does not fit is SHOWN AGAIN (`redo`, then `restart`); nobody mends a scan by hand (owner). `CubeFill` is only for
  no camera.
- `findSide` looks for the cube a little beside the drawn square; a hand never fits it exactly.
- Some turns do not change the back: `sideToWatch` says so, and the child is told what to show or to tap.

## Trying it without a cube
`cube-camera-film.mjs` draws a film; `cdp.mjs --camera <film> --webgl` + `cube-camera-probe.js` play it
(rung 1: drawn stickers prove the logic, not a real lens). `cube-canvas-camera-probe.js` does it in WebKit too;
`cube-live-monitor.mjs` logs a person with a real cube (numbers, never pictures). Other probes: `cube-probe.js`,
`cube-lesson-probe.js`, `cube-own-probe.js`.
