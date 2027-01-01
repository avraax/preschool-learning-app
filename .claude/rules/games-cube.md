---
paths:
  - "src/components/math/cube/**"
  - "src/config/cube/**"
---

# Professorterning — `math.cube` (`/math/terning`)

PRDs: `plans/cube/tmp-prd-cube-02-laer-og-loes.md` (now), `…-01-…` (the start). The tile leads straight to the child's OWN cube before
the camera. The menu, "Lær terningen", "Fri terning" and the drawn 3D cube are deleted (owner, 2026-12-29; guarded); the old
addresses lead here. Never say "Rubik" anywhere public (trademark; guarded).

- **Two solvers, two jobs.** `methodSolver.ts` solves the way the lessons teach (eight stages); it is the
  one whose steps a child can learn. `shortSolve.ts` (min2phase) is only the short way home; its tables
  freeze a screen, so only `shortSolve.worker.ts` imports it statically. One route first, then always one shorter; in tests on a
  COUNTED clock, or a busy machine gets another route.
- **One game, two modes (PRD 02): Lær is the default and teaches; Løs is the short way home.** The switch keeps the cube: another way, never
  another scan. In Løs the cube is held any way, so no line of `solveLines()` says "op" or "ned" of a turn (guarded); Løs is as the owner likes it.
- **Colours are not places.** A real cube may have another colour layout: `Layout` maps place → colour;
  a cube is always places, and what is said or shown of it goes through the layout.
- **Every line is built in `config/cube/cubePhrases.ts` and listed by `allCubeLines()`**, then baked. Adult
  text that is only read lives in `cameraConsent.ts`, because the PIN dialog is in the first load.
- Løs pays per cube that was mixed when it was read (`cubeSession.mixed`), Lær per piece that comes into place, never both.
- **The game is the camera and nothing else (owner, 2026-12-27)**: always mirrored, and always
  shows the next thing from what is held up NOW. No Næste/Tilbage, no tapping colours in, no Knap, no saved cube. Only the switch, "Hør igen" and silence can be pressed (and the goal's picture above, and Videre when a step is done; "Løs den" beside it was one too many, 2026-12-30). Don't put any of it back.

## Lær
`mirrorMethod` → `learnGuide` (the way as tasks) → `helpLadder` (how much help) → `teacher` → `useLesson` (cards, words, pay). All but the last are pure.
- **The method is solved for the cube IN THE MIRROR** (`mirrorMethod.ts`): given to the real cube, "Op, hen, ned, hjem" was seen backwards on
  the screen, with the wrong hand, and would fail without the app.
- **Held as people hold one up** (`cubeHold.ts`): one side straight to the camera, yellow on top through step 7, white in step 8. It was asked for
  tipped 45°; every hand sank back from there, and arrow and ring came in turns for half a minute (owner, SU7K9, 2026-12-31). For a piece between
  two middles a little round (`ASIDE`), so both are in sight, the front staying the nearer one.
- **The arrow lies on the side in front, always** (`learnAsks.ts`, not `cubeAsks.ts`, which is Løs): a row there, or ROUND on it (`wheel`) when it is the one that
  turns. A side beside it, as in Løs, turned what had just been named away. What makes the round arrow readable: `belief.stand(up)`, "nobody
  rolls the cube over to make a turn" (`ROLLED`); without it 38 of 40 front turns were never seen. But a cube turned over to look below (the game asks for it), or
  another way up after a new look, has to be believed all the same (`plain`, `begin`): it became another cube, for five minutes (2026-12-31).
- **The words name what is in FRONT, on the SCREEN, now**; a named colour has a swatch in the text (`ColorWords`), rings lie on the very middles the words
  name (`pointsOf`), and a piece on the far side is brought round once first. Step pictures show the cube as it is held: from below where the words
  say "under" (`kors`, `hjoerner`), white up in step 8 (`vendt`). A piece deep down is TWO tasks: bring it up, then its own question.
- The ring for the hold goes first about the top, then ROUND it like a carousel (`wayTo`), the way the cube really has to go; the drawn child follows ONLY the ring.
  Held right is loose once reached (`HELD`), and asked again only after 1.5 s far off. After 20 s in vain it goes on (`PATIENT_MS`, `gone`): then the ARROW COMES
  ALONE on what is seen, no rhyme, no word of a top that is not on top (`gaveUp`). While it is not known what to ask for nothing is drawn (`waits`).
- **A right turn is never blamed.** Seen straight on, near the end, "that one and a far side" got ahead of the asked turn: when the asked one fits as well it is
  the asked one (`simplest`, `unsure`, `trust`), and any cube off the way must stay likeliest 0.7 s before it is told of (`OTHER_MS`).
- **Nothing is decided in the first half second after a turn** (`FRESH_MS`): the cube is read as standing a quarter round, and that gave the wrong
  hold, a ring for nothing and "Drej den vej" instead of "ned". A question has ONE speaker (`speak`; the coach only reminds).
- **The person sees the BACK of the cube in the hands and the front on the screen.** Everything said is of what is on the SCREEN.
- **A word is said only when the arrow goes that way NOW** (`wordFor`, `headingOf`): the hold had been let go, and "Op" pointed to the side.
- **What for, always** (owner: "what did I learn, and why?"): the three layers once (`PLAN_LINE`), a goal says what is made and what it is good for, `done` what it
  leads to, and `GoalChip` shows it all the time. A piece is called by its own colours, never "its own middle".
- `guide.doubt` stops the help for 1.2 s only (`UNSURE_MS`): a side that cannot say whether the turn is made left him without anything for 24 s.
- **Ask → dot → arrow** (`cubeHelp.ts`), by how often THIS child has done THIS step (`StepMemory`, read when a cube begins, still until the
  next). The clock runs only while the child can use it: cube in sight, voice silent, held right. Three things in a row that needed the
  arrow: all help back for this cube, and one less remembered. Not Let/Normal/Svær. "Hør igen" is the next help at once, never over a rhyme.
- **Any turn that helps is right** (D9, D10): the child's own way is followed in silence, its piece is never taken out, only a finished part
  that breaks is told. The whole way is never planned again for every turn, or it wanders. `ASTRAY_TAUGHT`: one who tries is no stranger.
- **The flower is one white edge at a time** (`petalWay`), its white on the side in front until it is up; under the cube it is told so. The shortest way to four petals went
  to and fro between them: "Find en hvid kant" with no white in sight, and arrows that had nothing to do with it (owner, PA6AF, 2027-01-01). A piece on the far side "gemmer sig", without a dot (`outOfSight`).
- **Who is told to find something turns the cube over and about** (`Lesson.searching`): no help comes meanwhile and the hold is asked for late. `belief.stand` is given ONLY while
  the side in front is to be turned and the cube stands still (`AFOOT`), or the rolled cube is read as turns: 33 in 48 searches, and "four white petals" that were nowhere (N9WRT). Measure with `searches` in `drawnChild.ts`.
- The questions must be TRUE of this cube (`questionOf`): "find a corner in its place" when there is none is a lie. Said twice a game, then written.
- Steps can need no turns (step 5 in 13 % of cubes, 7 in 9 %), so a lesson can end at step 6 or 7. Yellow not opposite white: `canTeach` says no, and it is Løs.
- A test with one child from start to end soon has all the help back and sees nothing more: begin a fresh one at each step.

## How it looks
`CubeRoom` is the table seen close; `StepCard` is the one card (picture, words, buttons) for "you need a cube" and the whole cube.
The adult's code comes when "Brug kameraet" is pressed, never by itself: a child who is only curious lands here too.
Only ONE strong button per screen (two only when it is a choice); a resting one is white with faded words.
Step pictures are generated ON TOP of an exact drawing (`plans/cube/cube-02.art.mjs`), or the stickers come out wrong; grey = "does not matter yet".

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
  belief is thrown away; so it is when a cube that was "known again" is lost once more within 90 s (`TWICE_MS`). It walked from cube to cube, each fitting the two sides in sight, for four minutes.
- **`CubeWitness` keeps an account of every sticker**, wherever it is turned to: four that have another colour each time they are seen, and it is another
  cube. A whole picture's fit does not tell: one with 8 of 54 wrong was followed for 24 minutes (now 12 to 51 s, 31 on average).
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
  whole games (`drawnChild.ts`: sloppy hands, lamp, mixed out of sight; `CUBE_LEARN=0.6` learns, `CUBE_TIMES`, `CUBE_CHANGE`). 0 wrong cubes, 0 false homes. `realTurns.ts` and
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
  another side (Løs only; Lær has its round arrow, see above). In Løs a round arrow in front cost 9-19 s a turn: made there, it cannot be told from a cube held a quarter round. Drawn in the layer that is flipped with the picture, so it goes the way it is SEEN to go.
- **Never name a side by its colour here** ("Drej den gule side"): on a mixed cube there is none to see (owner, 2026-12-29).
  "Drej den vej, pilen peger"; the whole cube is "vend", a turn is "drej"; the scan asks for "siden, hvor midten er gul". What the
  drawing says too (`shown`) is spoken three times a game, then only to one who is stuck; it always stands in writing.
- **Steady before exact** (owner, 2026-12-29: everything jumped). Readings go through `SteadyPose` (one-euro filter, a
  thrown reading must last), arrow and ring change places only when it has stayed so (`SETTLED`), an arrow grows ONCE and then a
  light runs along it, and `CubeMirror` paints and zooms with the screen (`show`), not with the camera. Each picture is
  read once (`requestVideoFrameCallback`).

## Trying it without a cube
**Before a build goes to the owner: `cube-story.mjs`.** It plays Lær in the page as a newcomer (follows, does nothing, turns wrong, has done it before) and
writes every line beside what is on the screen and in the hands at that moment, with a picture, and marks a line UNTRUE when what it names is not in sight, the wrong way up, or not where the arrow is. READ it all the same: the tests and the drawn children were all
green while he reported nine things in a day that make no sense when seen (2026-12-30). Run it on a copy: an edit in `src` reloads the page.
`cube-camera-film.mjs` draws a film; `cdp.mjs --camera <film> --webgl` + `cube-camera-probe.js` play it
(rung 1: drawn stickers prove the logic, not a real lens). `cube-canvas-camera-probe.js` solves a whole drawn cube, also in
WebKit, with wrong turns (`__wrong`), mixed out of sight (`__mess`), another app (`__leave`), the iPad turned (`__flip`) or
pictures that throw (`__break`); Lær with `__learn` (`__from` step, `__times` done, `__stop` at a card, dot, rhyme or `help`, `__press` all buttons at random); two at a time at most, or it starves. In WebKit a WebGL
canvas goes blank once RESIZED (a bare red square does too: the Windows build, not Safari);
`cube-live-monitor.mjs` logs a person with a real cube (numbers, never pictures). `cube-stress-probe.js`: rough hands, broken saves.
