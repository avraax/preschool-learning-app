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
- **Turns are said from the HELD cube.** A `Hold` (up + front) goes with every step. In Kamera the cube is held any way
  at all, so there no line says "op" or "ned". A turn is drawn by one path (`applyTurn`).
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
- Only the PREVIEW may be mirrored (CSS). A mirrored reading makes every side impossible.
- The preview carries `captureExcludeProps`, or a feedback screenshot would show the child.
- Every way in passes `useCameraGate` (adult gate → explanation → the system's question).
- StrictMode opens the camera twice: a cancelled opening may only clear `srcObject` if it is still its own.
- Six sides are read TOGETHER, first nine of each colour, then (`readWhole.ts`) by dealing out real PIECES: glare
  made a real cube unreadable by colour alone. Only `SURE_MARGIN` acts by itself; a twisted corner is never mended.
  A nearly solved cube fits several: two sides seen at once tell which.
- Any side, any order, held anywhere: `sideFinder` reads what faces the camera, a sticker lights up when read alike 4
  times, a side is taken when all nine are lit. A side that does not fit is SHOWN AGAIN (`redo`, then `restart`);
  nobody mends a scan by hand (owner). `CubeFill` is only for no camera.
- By a lamp one side soon looks like another: it was taken twice, the six never fitted, and good sides were thrown away.
  So a side keeps several looks (`views`), a paler copy is joined to it (`faded`), and the six are judged from ALL looks,
  each in its own light (`readViews`). `LAMP_SPOTS` is that scan; never average the looks into one before judging.
- Kamera (`CubeOwnRun` + `CubeMirror`): `TurnSeer` compares the picture with the cube after EVERY single turn, held in
  EVERY way. A shortcut that asks only "as it was held" takes L for R'; the last CERTAIN hold only breaks a tie. It answers
  `none` when two are alike: silence is mended by Næste, a false "done" is not. Try a change against all 18 × 18 pairs, a
  NEARLY SOLVED cube held straight, one that was away and came back upside down, and `realTry.ts`.
- A half turn is TWO events (`half`, then `done`), each with its own arrow: left half way it was "unknown" for a minute.
- Colours: ask what THIS colour would look like in that light (`closeness`: clipped at 1, plus the lamp's shine), never
  which one it is: near a lamp orange IS yellow. Learnt colours stay on a leash (`LEASH`), or the cube becomes a stranger.
- On the real cube lies ONE arrow (`cubeArrow.ts`) and nothing else: a painted cube over it was in the way (owner). Which
  way round the picture shows is being tried (DEV button "Spejl"). Geometry: copied onto the side the child sees, an arrow
  is right for the rows only when the picture is NOT mirrored, and right for the columns in neither.

## Trying it without a cube
`cube-camera-film.mjs` draws a film; `cdp.mjs --camera <film> --webgl` + `cube-camera-probe.js` play it
(rung 1: drawn stickers prove the logic, not a real lens). `cube-canvas-camera-probe.js` does it in WebKit too; there a WebGL canvas goes blank once
RESIZED (a bare red square does too: the Windows build, not Safari);
`cube-live-monitor.mjs` logs a person with a real cube (numbers, never pictures). Other probes: `cube-probe.js`,
`cube-lesson-probe.js`, `cube-own-probe.js`.
