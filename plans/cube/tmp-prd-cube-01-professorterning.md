# PRD — Professorterning 01: learn the cube, free cube, and "my own cube" with the camera

Status: authored 2026-12-26, **implemented W0–W7 the same day** (see `.claude/rules/games-cube.md`). Owes the
owner's iPad check (§7 rung 3). Owner decision session.

**Reverses, by name:** the "no camera" claim (`legalContent.ts` "Appen bruger ikke mikrofon eller kamera",
its EN twin, `docs/app-store/listing.md`, and the guards in `capacitorConfig.test.ts` and
`legalContent.test.ts`). **The microphone half stays true and stays guarded.**

---

## Context — why

The owner's ~5-year-old has a physical 3×3×3 cube and finds it fun. The goal, in the owner's words: the
child should "at some point learn based on the easiest methods there is", with voice, animation and effects
guiding them, as simply as possible. **Assisting and learning is the main priority.**

What the research says (2026-12-26):
- Teaching guides mostly start a full solve at about 6 or later. For 4–6 they suggest turning and naming
  colours (mycubesolver.com, whewbiks.com). So the first win must be tiny: a cube **one turn** from solved.
- The easiest start is the **daisy, then the white cross**: no memorised sequence, visible progress
  (sarah.cubing.net). Kids learn sequences by **nickname**, not notation (Sarah's "right flick"; Sacha
  Chua's daughter called one "fish").
- Known failures: turning too fast, then frustration; solving one side and wrecking it with the next.
- App reviews: Rubik's Connected throws "a LOT of moves and algorithms" at beginners and its demos can't be
  slowed. Scan apps misread colours under lamps and force a full restart after one wrong side.
- Red and orange are the hardest colours to tell apart.

Measured in this session (own simulator, throwaway script):

| Question | Result |
|---|---|
| Full solve with the §2.2 method, 300 random cubes | 300/300 solved; **median 157 turns** (p10 132, p90 185) |
| Average turns per stage | daisy 5 · cross 6 · white corners 44 · middle 36 · yellow cross 10 · yellow edges 8 · place corners 12 · twist corners 37 |
| Shortest route (`min2phase.js` README) | ≤ 21 turns |
| Can six sides be scanned in ANY order and rotation? | 30-turn scramble: 150/150 had exactly one valid cube. 12 turns: 97%. 5 turns: 72%. 3: 39%. **1: 0%** |

---

## 1. What the child sees

One new tile, **Professorterning**, in **Tal og regning**. It opens a choice screen with three picture cards:

1. **Lær terningen** — a picture path of lessons.
2. **Fri terning** — turn and mix freely; "Løs den" plays the cube solving itself.
3. **Min egen terning** — scan the real cube, then **Løs den** (short route) or **Lær den** (the method).

## 2. Decisions — owner, 2026-12-26. Do not re-litigate.

- **D1** One tile, a choice screen, three parts. Lives behind **Tal og regning**.
- **D2** Name: **Professorterning**. Never "Rubik" anywhere the public sees it: UI, voice, listing, screenshots.
  - Den Danske Ordbog lists it as an ordinary noun, known from 1981.
  - DKPTO (incl. Madrid marks for Denmark; control "lego" = 51 hits): one hit, `VR 1981 02775`
    PROFESSORTERNINGEN, figurative, BR-Legetøj A/S, **"Udslettet registrering"** (deleted).
  - EUIPO: 0 hits (control "rubik's" = 23, Spin Master). WIPO: **UNKNOWN**, the site ignored the query.
- **D3** Learning goal: the **whole solve**, by the easiest method. Built in two steps: turn puzzles + white
  side first, the middle row and yellow side next.
- **D4** Every new thing is taught **Se → Sammen → Selv** (watch, together, yourself). At Let the arrow is
  always on. The child can never get stuck.
- **D5** Lessons sit on a path, the next one glows, **nothing is locked**.
- **D6** Tricks have a **name and a short rhyme**. The main trick is **Elevatoren: "Op, hen, ned, hjem"**.
  The owner approves the words by ear before release.
- **D7** ~~Own cube offers **both** routes after the scan: Løs den and Lær den (stop after any stage).~~ (Owner, 2026-12-27:
  the own cube is only the camera and the way home. It starts in the camera, and nothing has to be tapped.)
- **D8** The iPad stands on the table; **front camera**; both hands free.
- **D9** ~~A toggle switches between **Knap** (tap "Næste") and **Kamera** (the app watches). **Starts in Knap**
  and remembers the choice.~~ (Owner, 2026-12-27: Knap is gone, with Næste, Tilbage, tapping colours in and the saved
  cube. Whatever below still speaks of them is history; `.claude/rules/games-cube.md` is what holds.)
- **D10** ~~Unsure colours blink and are fixed by tapping.~~ (Owner, 2026-12-26: a scan is never mended by hand; the
  side is shown again.) With no camera, or permission refused, the whole cube
  can be filled in by tapping.
- **D11** Adult gate the **first time only**, with one line: the picture stays on the iPad and is never saved.
- **D12** Points: learning part and own cube, with a big celebration for a solved real cube. **Fri terning
  earns nothing** (like Fri Tegning).
- **D13** His cube is **black with stickers**. That is the type the scan is tuned for.
- **D14** **Straight to everyone** — no staging gate in code. See §6 for how the owner still tries it first.
- **D15** No commissioned art. Everything is drawn by code. *(Owner, 2026-12-26, after trying it: the tile, the
  three cards and a playroom behind the cube are renders now. The cube, arrows and lesson pictures stay code.)*

### 2.1 Decided by the author (change freely)
- `math.cube`; routes `/math/terning`, `/math/terning/laer`, `/math/terning/fri`, `/math/terning/egen`.
  Lesson deep link `?lektion=<id>`.
- **Say sides by centre colour, never left/right or R/U/F letters.** Centres never move, so "den røde side"
  is always true, and a 5-year-old doesn't reliably know left from right. The arrow carries the direction.
  "op" / "ned" are said for the two side faces only.
- Levels change the **Selv** step only:

  | | Arrow in Selv | Turn-puzzle depth |
  |---|---|---|
  | Let | always on | 1–2 |
  | Normal | after 1 wrong turn or 5 s | 1–3 |
  | Svær | after 1 wrong turn or 12 s | 2–5 |

- XP: one turn puzzle or one piece placed = one task, same constant at every level (`CUBE_TASKS`, start at 6,
  measured in W3 against the app's normal pace). "Løs den" on the real cube = one grant per finished solve
  (`tasksInRound: 1`). "Lær den" = one grant per finished stage. A scanned cube fewer than 4 turns from solved
  gives the celebration but no points.
- Own-cube progress (cube, route, step, mode) is saved **on the device per child**, not synced.
- Works on iPhone and in the browser too; the iPad is the design target.

### 2.2 The method (verified by the simulation above)

White cross is made on top via the daisy, then white goes **down** and stays there until stage 8.
Letters are for the developer only.

| # | Lesson (Danish name) | Goal | Turns |
|---|---|---|---|
| A | Lær den at kende | centres never move; turn each side | – |
| B1–B3 | Én / To / Tre drej | solve a cube 1, 2, 3 turns away | – |
| 1 | Blomsten | 4 white petals round the yellow centre | free, by looking |
| 2 | Det hvide kors | match each petal to its centre, turn that side twice | `X2` |
| 3 | De hvide hjørner | corner above its place, repeat **Elevatoren** until it is in (≤ 5) | `R U R' U'` |
| 4 | Det midterste lag | drop an edge in to the right or left | `U R U' R' U' F' U F` / `U' L' U L U F U' F'` |
| 5 | Det gule kors | **Åbn døren, elevatoren, luk døren**; 1–3 times | `F` + Elevatoren + `F'` |
| 6 | De gule kanter | edges match their centres; **Fisken** | `R U R' U R U2 R'` |
| 7 | Hjørnerne på plads | each corner in the right spot, maybe twisted; **Karrusellen** | `U R U' L' U R' U' L` |
| 8 | Den sidste drejning | turn the cube upside down; **Elevatoren** 2 or 4 times per corner, turning only the bottom between corners | (`R U R' U'`)×2 or ×4, then `D` |

**One trick carries stages 3, 5 and 8.** That is why this method was chosen: few things to remember.

**The rhyme.** "Op, hen, ned, hjem" is correctly spelled, and all four are ordinary Danish adverbs. They match
the hand movement: right side up, top away, right side down, top back. As a sentence it is clipped, which is
normal for a rhyme. **How the voice says it is UNKNOWN until heard**, "hen" on its own above all. W3 bakes it,
the owner listens, and the fallback wording is "Op, frem, ned, tilbage".

## 3. What changes in code

New code lives in `src/components/math/cube/` and `src/config/cube/`.

| File | What | |
|---|---|---|
| `cube/cubeModel.ts` | pure: 54 facelets (URFDLB order), turns, validity, scramble, "undo path" from history | new |
| `cube/methodSolver.ts` | pure: any cube → the stages and turns of §2.2 | new |
| `cube/lessons.ts` | pure: lesson list, start-state generators, Se/Sammen/Selv state machine | new |
| `cube/shortSolve.worker.ts` | `min2phase.js` in a worker; picks the hold (§4.3) | new |
| `cube/scan/facelets.ts` | pure: pixels → Lab samples → balanced colours + confidence | new |
| `cube/scan/assemble.ts` | pure: six sides in any rotation → the valid cube(s) | new |
| `cube/scan/cubeCamera.ts` | the ONLY `mediaDevices` call in the app | new (W7) |
| `cube/engine/CubeScene.ts` | three.js: 26 pieces, layer turns, arrows, view | new |
| `cube/CubeStage.tsx` | mounts the scene, drag + tap → one `applyTurn()` | new |
| `cube/CubeThumb.tsx` | small SVG cube for cards and the path (no WebGL) | new |
| `ProfessorterningGame.tsx`, `CubeLearn.tsx`, `CubeFree.tsx`, `CubeOwn.tsx` | choice screen + three parts | new |
| `src/config/cube/cubePhrases.ts` | every spoken line + `allCubeLines()` | new |
| `src/config/cube/cubeColors.ts` | cube colours: white↔yellow, green↔blue, red↔orange | new |
| `src/services/cubeSession.ts` | saved own-cube progress; cleared wherever `kreaSession` clears a child | new |
| `App.tsx` | four lazy routes | edited |
| `doors.ts`, `categoryThemes.ts`, `themes/icons/games/index.ts` | tile, order (last, after Vendespil), icon rendered from the engine | edited |
| `difficulty.ts` | `MATH_CUBE` in `TUNING`, reason in `TILE_AXIS_EXEMPT` | edited |
| `usageEvents.ts` | four routes, task events, `stay:` | edited |
| `newThisRelease.ts` | add `math.cube` while the version is 1.3.x | edited |
| `shared-narration-clips.js` | enumerate `allCubeLines()` | edited |
| `blocks.test.ts` | **two guards fail as written:** three is allowed only in `krea/blocks/engine/`, and only in a chunk named `ByggeklodserGame-`. Widen to the cube engine + the shared three chunk; keep "not in first paint" | edited |
| `pinReasons.ts`, `PinDialog.tsx`, `guestAdultGate.ts` | new reason `camera`, verified locally | edited |
| `Info.plist` | `NSCameraUsageDescription` (Danish) | W7 |
| `legalContent.ts` (DA + EN + dates), `listing.md`, `policy-verification.md`, both guards | §4.4 | W7 |
| `package.json` | `min2phase.js` 0.0.4, pinned | edited |

**Reuse:** `GameShell` (`fullBleed`), `useTaskRun` + `thenContinue`, `useDifficulty`, `useTransitionNav`,
`CelebrationEffect`, `mascotBus`, `sfx`, `RepeatButton`, `idleMotion.ts`, `HOLD_CONFIRM_MS` pattern. Copy the
renderer lifecycle rules at the top of `krea/blocks/engine/BlockScene.ts`; don't import that class.

## 4. The traps — read before writing any of it

### 4.1 The cube on screen
- **Render on demand.** No continuous loop; frames run only during a turn, a drag or an arrow pulse. The
  pulsing arrow is a **DOM/SVG overlay with CSS keyframes**, not a WebGL animation, so waiting costs nothing.
- One renderer per mount, `DPR_CAP` 1.5, dispose the DFG LUT, canvas to 0×0 on unmount, StrictMode safe.
- **One `applyTurn()`** for drag and tap. Drag a row to turn it. Or tap a side: two curved arrows appear, lying on it;
  tap one. A hint arrow is itself tappable. Ignore input during a turn except to queue at most one.
- Drag direction depends on the view; derive it from the projected face axes, never from screen left/right.
- Lessons spring the view back on release, or "op" and the arrows become false. Turn the view by itself when
  the taught side is hidden. In B1–B3 use only the three visible sides.
- "Solved" = every side one colour, **not** "the scripted turns were done": he may find another way.
- After a wrong turn, the hint is the **undo of his own history**, not the original script.
- Daisy goal accepts petals in any order.
- **Stage 8 looks broken until the last corner.** Say so in advance: "Det ser rodet ud nu. Bliv ved, så bliver
  den god igen." Between corners turn **only the bottom**, never the whole cube.
- Demo speed is slow with a replay button; speed was a top complaint elsewhere.
  *(Owner, 2026-12-26: 0.9 s a turn, and each next turn is shown a little way and back before its arrow.)*
- Bug-report screenshots need the `BEFORE_CAPTURE_EVENT` still, or the cube is blank.

### 4.2 Audio
- One audio at a time, **no queue**, never `await` a clip. The rhyme is paced by a fixed step per turn; one
  short clip per word, started with the turn.
- Lines are a closed set: colours × (op / ned / følg pilen / to gange), holds, stage lines, tricks, scan help.
  8-step protocol in `audio-system.md`. A line composed in a component is silent for guests.

### 4.3 The real cube
- **The front camera sees the side facing AWAY from the child.** While solving, he holds the front towards
  himself and the camera sees the back.
- So turns of the **front** side can't be seen, and turns of the **back** side are hard for small hands. For
  each scan, try all 24 ways to hold the cube and several solutions (≤ 22 turns), and take the one with the
  fewest front/back turns. The hold is told by two centres: "Hvid opad, grøn mod dig."
- Kamera mode compares the back side with the expected one. If the turn doesn't change that side, ask him to
  show the front or tap Næste. **Never wait silently.**
- If the camera sees the result of a different single turn: "Hov, den anden vej", with the undo shown. If it
  recognises nothing: offer "Tjek min terning".
- Knap mode can't see mistakes. The screen always shows how the cube should look, **Tilbage** repeats the last
  turn, and **Tjek min terning** rescans and solves from wherever the cube really is.
- A half turn is one step shown as two clicks, "to gange".

### 4.4 Camera and privacy
- **Nothing is recorded, saved or sent.** Frames go to one small canvas and are overwritten. No upload code
  may import from `cube/scan/`.
- **The preview must carry `data-capture-exclude`.** Bug reports upload a screenshot, so without it a child's
  face could leave the device.
- Stop the tracks on leaving, on hide, and when switching to Knap.
- Missing `NSCameraUsageDescription` **crashes** the iOS app. Capacitor's `WebViewDelegationHandler.swift`
  already grants the web-layer prompt, so iOS should ask once. In Safari it may ask every visit.
- Order: adult gate (`requirePin('camera')`) → the one-line explanation → system prompt. Apple's 2019 Kids note
  says parents expect a gate before permission requests. Store "gate passed" per device.
- `getUserMedia` with **video only**. On iOS it can disturb the audio session: prove that narration still plays
  while the camera runs, on the real iPad.
- The privacy manifest gets **no** photo/video entry: nothing is collected. The mic guards stay.
- Camera capture needs HTTPS or localhost.

### 4.5 Reading the colours
*(2026-12-27: where this differs from `.claude/rules/games-cube.md`, the rule is right: `readTogether.ts`, nothing seen is
thrown away, and no side is mended by hand.)*
- **Mirror only the preview (CSS). Analyse the raw frame.** A mirrored side gives an impossible cube.
- No square to hold it in: the cube is turned round anywhere in the picture, and `scan/sideFinder.ts` reads whatever
  side faces the camera. No capture button; his hands are busy.
- Don't classify one side at a time. Collect all 54, then assign **exactly 9 per colour**, anchored on the six
  centres. That is what separates red from orange in lamp light. Each sticker lights up
  when it has been read alike several times; the side is taken when all nine are lit. Nothing is asked for in any
  order; a missing side is named only when nothing new has come for a while.
- **Any order, any rotation**, side identified by its centre. Try 4⁶ rotations, keep the valid cubes.
  Several valid (common on a nearly solved cube, §Context): two sides seen AT ONCE tell which. Never guess.
- None valid: ask again for the side that the other five fit best without. Still none after two: start over.
- A non-standard colour layout gives zero valid cubes too. Try other layouts before blaming the scan.
- Each side can be redone alone; never restart the whole scan.

### 4.6 The solver package
- `min2phase.js` is "(MIT or GPL-3.0)"; its author confirmed the MIT option. **We use MIT**: ship its notice.
- ~40 KB, first solve ~0.2–0.35 s on a laptop, slower on the A10X → worker, warmed when the scan starts.
- Its `.d.ts` is malformed (default values in a declaration); write our own type shim if `tsc` complains.
- Validate the cube ourselves before calling it.

### 4.7 Following a cube held any way (Kamera)
*(2026-12-27: Min egen terning is only the camera, always mirrored, without Næste. `CubeGuide`, `CubeBelief` and `CubeAsks` as in
`.claude/rules/games-cube.md`; the notes on a DEV button, `LOST_LINE` and `HELD` below are history.)*
*(Owner, 2026-12-26: the camera picture takes the drawn cube's place, with arrows on the real cube, help all the way
and an easy mute.)*
- `scan/stickerBlobs.ts` finds sticker-shaped spots (even, darker all round, a parallelogram) and lays 3×3 grids on
  them; `scan/cubePose.ts` makes a grid into the 24 × 2 ways a cube could be held and settles the best on the spots;
  `scan/cubeEyes.ts` says how well each cube, held each way, has the colours that are seen. Every picture is searched from
  nothing, so a cube that left and came back is simply found again.
- The whole picture is read at 320 × 240 (`grab`), on the same one canvas; nothing is kept.
- `scan/cubeBelief.ts` follows the turns *(2026-12-27, instead of `turnSeer.ts`, which decided turn by turn: one it missed
  was made four times, and two quick ones in the wrong order lost the cube)*. All cubes within two turns are believed in
  a little, each held some way, and every picture speaks for or against them; what is ahead by enough is what happened.
- `cubeArrow.ts` lays ONE arrow on the row to turn, on the side the camera sees, and nothing else is drawn *(owner,
  2026-12-27: a second cube painted over the real one was disturbing, "I liked just the arrows better")*. The picture is
  shown un-mirrored while solving, to try whether that is easier for the hands; a DEV button turns it round, and the
  owner decides. The scan stays a mirror.
- One arrow is one quarter turn and one less in the count *(owner, 2026-12-27)*; the same arrow again: `MORE_LINE`.
- Near a lamp the camera clips: orange is seen as yellow, yellow as white. So a colour is compared with how it WOULD look
  in the light of that side, and the colours learnt on the way stay near the ones from the scan.
- `LOST_LINE` is said twice in a step at most.
- A side that faces the child or the camera turns like a wheel, which one of them cannot see: then the whole cube is
  asked round a little first (`wantsRound`, a flat arrow under or over the cube, `ROUND_LINE`), and it is a row.
- Straight at the camera, one side in sight, is the normal way to hold it. Then a turn can look like another turn with the
  cube upside down: it is taken to be held as it was last CERTAIN to be, unless it was out of sight since (`HELD`).
  What is still open is not decided: the child is asked for two sides at once, or one that shows it, and Næste works.
- A step is said once when it is seen how the cube is held, reminded of twice, and then the voice is quiet.

## 5. What must NOT change
- No emoji, no "Færdig!", no stars, no counts of mistakes, no grading words for a wrong turn.
- XP independent of level; Fri terning grants nothing; the ceremony waits for the seam.
- No adaptivity: the arrow timing is fixed per level.
- The microphone stays unused. No other game may touch the camera.
- 44 px touch targets; Safari 17 floor; works with no network inside the iOS app.

## 6. Work stages — one commit each, green on its own

- **W0** `cubeModel`, `methodSolver`, colours, tests. No UI.
- **W1** `CubeScene` + `CubeStage`; choice screen; Fri terning; the `blocks.test.ts` guards widened. The tile is
  **not** added to the door yet.
- **W2** Lesson engine; lessons A, B1–B3.
- **W3** Lessons 1–3; narration baked; XP pace measured; owner hears the lines (incl. the rhyme). **Tile goes
  live** with two cards. First release.
- **W4** Lessons 4–8. Second release: the full solve.
- **W5** Scan logic + short solver, tested on still images. No camera call yet.
- **W6** Own-cube screens with colour entry by tapping, Løs den / Lær den, Knap mode, saved progress. The card
  stays hidden from the choice screen (no route link).
- **W7** Camera capture, Kamera mode, adult gate, Info.plist, privacy policy, listing, guards, third card.
  **All in one commit**, because the policy and the feature must become true together.

**D14 in practice:** commit on `master` and push after every stage (standing owner rule, 2026-12-13: the website
has no real users, and unpushed work never reaches a Codemagic build). What families get is decided by the
**`ios-release`** build. So at W3, W4 and W7: push, stop, and ask the owner to run **`ios-staging`** and try it on
the iPad before any `ios-release`. The push does put W7 and its new privacy text on the website at the same
moment, which is why they share one commit. The W7 release also needs the App Store text synced
(`npm run desc:sync`).

## 7. Verification

**Rung 1–2 (Chrome + WebKit, whole device matrix, both orientations):** layout; drag and tap; frame counter
0 at rest; `--audio-report` on each lesson; Chrome's fake video capture with a filmed scan for W7.

**New guards, each re-broken with `/re-break`:**
1. `cubeModel`: every turn ×4 = identity; Elevatoren ×6 = identity; invalid cubes rejected.
2. `methodSolver`: 1,000 seeded scrambles solved, and each stage leaves earlier goals intact at its end.
3. `lessons`: every generated start state needs its lesson and is reachable; Let ≠ Normal ≠ Svær.
4. `assemble`: seeded scrambles with random side rotations return the right cube; near-solved ones return
   **several**, not a guess; a mirrored side is rejected.
5. `facelets`: fixture photos incl. warm lamp light; balanced assignment beats per-side reading on red/orange.
6. Short route: ≤ 22 turns and it really solves the scanned cube.
7. One `applyTurn(` call site per gesture path; no rAF loop.
8. `mediaDevices` appears in `cubeCamera.ts` only, video only; preview is capture-excluded; no network import
   in `cube/scan/`.
9. Policy says camera yes (on device, never saved), microphone no; plist has the camera string and no mic string.
10. All cube lines enumerated and prebaked; none contains "Rubik".

**Rung 3 — only the owner's iPad (17.7) and the real cube:** the voice and rhyme, scan in daylight and lamp
light, voice while the camera runs, permission asked once, whether the front/back hold makes sense to the
child, and a full real solve.

## 8. Out of scope
2×2 or 4×4 cubes, timers and speed solving, back camera, AR arrows on the video, Bluetooth cubes, syncing the
own-cube state, tuning for stickerless cubes (tapping still works for them).

## 9. Kickoff prompt

> Implement `plans/cube/tmp-prd-cube-01-professorterning.md`, starting at W0 (the pure cube model and method
> solver: everything else renders against them). Read §4 first, then `.claude/rules/games-krea.md`
> (Byggeklodser section), `games-math.md`, `game-development.md`, `audio-system.md` and
> `rewards-and-progression.md`. One commit per stage. Re-break every guard in §7 and name the rung for every
> claim. Push every stage. After W3, W4 and W7, stop so I can try an `ios-staging` build on the iPad.
