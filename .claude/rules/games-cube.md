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
  freeze a screen, so only `shortSolve.worker.ts` imports it statically. One route first, then always one shorter; in tests on a
  COUNTED clock, or a busy machine gets another route.
- **Turns are said from the HELD cube.** A `Hold` (up + front) goes with every step in the lessons and in Fri terning. In
  Min egen terning the cube is held any way at all, so there no line says "op" or "ned". A turn is drawn by one path
  (`applyTurn`).
- **Colours are not places.** A real cube may have another colour layout: `Layout` maps place → colour;
  a cube is always places, and what is said or shown of it goes through the layout.
- **Every line is built in `config/cube/cubePhrases.ts` and listed by `allCubeLines()`**, then baked. Adult
  text that is only read lives in `cameraConsent.ts`, because the PIN dialog is in the first load.
- Fri terning pays nothing. Min egen terning pays per cube that was mixed when it was read (`cubeSession.mixed`).
- **Min egen terning is the camera and nothing else (owner, 2026-12-27)**: it starts there, always mirrored, and always
  shows the next thing from what is held up NOW. No Næste/Tilbage, no tapping colours in, no Knap, no saved cube, no
  lessons on the own cube. Only "Hør igen" and silence can be pressed. Don't put any of it back.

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
- `cubeDiary.ts` writes sides, arrows, turns and pace for the feedback report, STAGING only (`gameDiary.ts`): words, never spots or pictures.
- `cube/scan/` may import only itself, the cube model and `config/cube/`; no picture leaves it.
- Only the PREVIEW may be mirrored (CSS). A mirrored reading makes every side impossible.
- The preview carries `captureExcludeProps`, or a feedback screenshot would show the child.
- Every way in passes `useCameraGate` (adult gate → explanation → the system's question).
- StrictMode opens the camera twice: a cancelled opening may only clear `srcObject` if it is still its own.
- Six sides are read TOGETHER as one cube (`readTogether`: guess the cube, take each look's own lamp off by it
  (`lampLight`), deal out real PIECES again (`dealPieces`)). Only `SURE` acts by itself; a twisted corner is never mended.
  A nearly solved cube fits several: two sides seen at once tell which.
- Any side, any order, held anywhere: `sideFinder` reads what faces the camera, a sticker lights up when read alike 4
  times, a side is taken when all nine are lit. A side that does not fit is SHOWN AGAIN (`redo`, then `restart`);
  nobody mends a scan by hand (owner). Without a camera (refused, none, or no picture after 9 s) there is one calm screen, with a line
  for the adult: refused once, iOS never asks again, so in the shell the one (gated) button opens its settings; let in, it starts by itself. Cut short (`AbortError`, iPadOS while the sound starts) it is opened again by itself (`openAgainIn`). After a turn the wrong way a half turn is asked for BACK (`backAgain`), or arrow and voice disagree.
- A picture that STANDS STILL (the same numbers again; iPadOS pauses the video when a sound starts, and says nothing) is noticed
  by `StillPicture`: the video is told to go on after half a second, the camera is opened again after three. Under a dialog nothing is read (`idle`).
- **Held far away** (over 45 cm; a guest at arm's length was in sight 10–50 % of the time, 2026-12-28) the game helps itself first:
  a small cube is read through a loupe (`closeLook.ts`: half the picture each way, twice as fine, as quick; `inWhole` puts the
  spots back), and the picture on the screen comes nearer (`viewZoom.ts`, video and arrow together, 2.5 times at most) ONCE, and then
  stands still: it moves only when the cube is out of the picture, and waits 8 s for a lost one (owner, 2026-12-29: in and out disturbed). Only when that is not enough does it ask for the cube to be held nearer (`Nearer`: twice at most; four corners
  to fill and a pale cube that grows into them; the zoom stands still meanwhile, or the real one would not be seen to grow). Drawn children held it at 20 cm for weeks, so nobody knew: measure with `CUBE_FAR=3` too.
- By a lamp one side soon looks like another. So NOTHING seen is thrown away: a side keeps several looks (`views`), a second
  look at one is a `spare`, and any six of all of them may be the cube. Never average the looks into one before judging.
- `CubeGuide` holds the whole way: look → wait (solver) → turn → home. Every turn made goes in front of the way home and is
  shortened away; six more than the way had asks the solver again. `CubeAsks` (pure) decides what is asked and where it is
  drawn; `CubeLive` draws and says it; `CubeCoach` when a line is said (quiet after two reminders).
- The ring for another side comes 1.3 s after the hands were at it, else after 5 s: it must not replace the arrow while
  the child thinks. A turn that is seen gets a tick before the next arrow; no cube in sight for 5 s (`HERE_MS`)
  gets a drawing of one with "hold it up" in writing, and by voice after 9. Not sooner: it is nearly always the hands that make the very
  turn, and the drawing got in their way (owner, 2026-12-29); the arrow stays a second and a half where the cube was. For the same reason
  a view that is not WHOLE (`wholeOf`) says only a quarter as much about fitting badly: hands made it "another cube", all sides to be shown again. First the arrow has to be
  seen, then whether the turn is made is asked: two sides are never named after each other (`SAME_SIDE_MS`).
- Under a sheet (feedback, PIN) the game waits and is quiet (`covered`); a glimpse of a shelf is nobody coming back (`HERE`).
- **Never follow a stranger**: a cube over three turns away, or a net of five turns nobody asked for (`ASTRAY`), is `lost` and the
  belief is thrown away. It walked from cube to cube, each fitting the two sides in sight, for four minutes.
- **A turn that was made must not be asked for again** (owner, 2026-12-29: whole, and told to go on, so he turned past it). When the
  side that was asked for has come round, nothing is asked until it is plain that the turn is not made (`CHECK`). Of cubes that look alike from
  here the one asked for wins (`simplest`), and all equally good ways of holding it are kept (`BEST`: a side of one colour has four).
- One arrow = one QUARTER = one less in "drej tilbage" (owner): a half turn is two arrows, never "to gange".
- `CubeBelief` decides nothing picture by picture: every cube within two turns is believed in a little, each held some way,
  and every picture speaks for or against. Turn-by-turn decisions missed a turn (he made it four times) and took two quick
  ones in the wrong order (cube lost). A view that stands still counts once (`STALE`), a turn costs `TURN` stickers, and
  nothing is learnt about colours on the way: a wrong cube taught itself right.
- A cube that fits clearly better in this picture is always let in (`LET_IN`): the top turned twice and shown from behind was
  never found. A picture nothing fits (`CLEAR`) changes nothing. Whole has to stay so, with none fitting better (`WHOLE`).
- A cube a few turns wrong can fit as well as the right one by a bad lamp. So `lost` also compares with how THIS cube
  usually fits (`WORSE`), and a jump of several turns needs a usual fit. The belief goes on during the new scan (`again`).
- The lamp's shine is taken off sides of ANY number of colours: near the end, one odd sticker beat the right cube.
- **Measure before and after any change here**, never ask the owner to try first: `cube-many-solves.mjs` lets drawn children play
  whole games (`drawnChild.ts`: sloppy hands, lamp, mixed out of sight). 0 wrong cubes, 0 false homes. `realTurns.ts` and
  `realTry.ts` are the owner's own tries. Everything was tuned at ten pictures a second and his iPad gave fifty, so its
  smoothing forgot in a blink (turns nobody made, new scans; 2026-12-28): judge by the CLOCK (`JUDGE_MS`, `NOTE_MS`), never
  by counting pictures, and measure with `CUBE_EVERY=20` too.
- Nobody touches the screen, so `stayAwake.ts` holds the wake lock: WebKit lets an iPad lock during a silent camera picture.
- A scan with other colours opposite each other is believed only when two sides seen at once look like it (`ODD`).
- Colours: ask what THIS colour would look like in that light (`closeness`: clipped at 1, plus the lamp's shine), never
  which one it is: near a lamp orange IS yellow.
- The belief starts from colours halfway between the scan's and the plain ones: the scan's alone were too pale (37 → 80 %).
- On the real cube lies ONE arrow (`cubeArrow.ts`): a painted cube over it was in the way (owner). Nothing but
  the arrow: an edge of light round the part was "too much" (2026-12-29). It lies on a row where the turn is SEEN
  (`sidesThatTell`). A turn of the side in front, or on the child's side, has no arrow: a RING round the whole cube asks for
  another side. A round arrow in front cost 9-19 s a turn: made there, it cannot be told from a cube held a quarter round. Drawn in the layer that is flipped with the picture, so it goes the way it is SEEN to go.
- **Never name a side by its colour here** ("Drej den gule side"): on a mixed cube there is none to see (owner, 2026-12-29).
  "Drej den vej, pilen peger"; the whole cube is "vend", a turn is "drej"; the scan asks for "siden, hvor midten er gul". What the
  drawing says too (`shown`) is spoken three times a game, then only to one who is stuck; it always stands in writing.
- **Steady before exact** (owner, 2026-12-29: everything jumped). Readings go through `SteadyPose` (one-euro filter, a
  thrown reading must last), arrow and ring change places only when it has stayed so (`SETTLED`), an arrow grows ONCE and then a
  light runs along it, and `CubeMirror` paints and zooms with the screen (`show`), not with the camera. Each picture is
  read once (`requestVideoFrameCallback`).

## Trying it without a cube
`cube-camera-film.mjs` draws a film; `cdp.mjs --camera <film> --webgl` + `cube-camera-probe.js` play it
(rung 1: drawn stickers prove the logic, not a real lens). `cube-canvas-camera-probe.js` solves a whole drawn cube, also in
WebKit, with wrong turns (`__wrong`), mixed out of sight (`__mess`), another app (`__leave`), the iPad turned (`__flip`) or
pictures that throw (`__break`); two at a time at most, or it starves. In WebKit a WebGL
canvas goes blank once RESIZED (a bare red square does too: the Windows build, not Safari);
`cube-live-monitor.mjs` logs a person with a real cube (numbers, never pictures). Other probes: `cube-probe.js`,
`cube-lesson-probe.js`.
