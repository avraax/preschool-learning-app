# PRD — Professorterning 02: one camera game that also teaches you to solve it (Lær / Løs)

Status: authored 2026-12-29, **NOT implemented**. Owner decision session.

**Reverses, by name** (say so in the code comments and in `.claude/rules/games-cube.md` when you do it):
- PRD-01 (`tmp-prd-cube-01-professorterning.md`) **D1** (one tile, a choice screen, three parts), **D4** (Se → Sammen →
  Selv on a drawn cube), **D5** (the path of lessons) and **D12** where it pays the lessons. "Fri terning" is gone.
- Owner 2026-12-27, "no lessons on the own cube" and "remove the phases": **for Lær only.** Løs keeps both.
- Owner 2026-12-29, "nothing but the arrow on the real cube": **for Lær only**, one small dot is added.
- `games-cube.md` "held any way at all, so no line says op or ned": **for Lær only**, which asks for one hold.
- The owner's general "no adaptive difficulty": **an exception for this game's help**, his choice (D7).

**Survives unchanged:** everything PRD-01 §4.3–4.7 and §5 say about the camera, privacy, reading and following the cube;
D2 (never "Rubik"), D6 (tricks by name and rhyme), D8, D11, D13, D14. Løs is today's Min egen terning, as it is.

---

## 1. Why

The camera game now gets a child's own cube solved, but teaches nothing: it follows the shortest way (about 20 turns that
follow no idea a person could learn). The lessons that do teach stand apart, on a drawn cube, behind a menu.

The owner (2026-12-29): the tile opens the camera game directly; it has two modes, Lær is the default; the menu, "Lær
terningen" and "Fri terning" are removed. The goal is that a child can **one day solve their own cube without the app**.

**The method** is layer by layer, begun with the flower: the one nearly every beginner is taught, and the base of the
fast ones, so nothing has to be unlearnt. `methodSolver.ts` already solves any cube with it (PRD-01 §2.2).

**What others found** (searched 2026-12-29; anecdotes and small studies, not proof for 5-year-olds):
- Parents and teachers: many short sittings, no letters for the turns, stories and nicknames for the tricks; the flower
  needs no trick at all ([speedsolving.com](https://www.speedsolving.com/goto/post?id=997587),
  [Art of Memory](https://forum.artofmemory.com/t/teaching-a-6-year-old-a-3-x-3-rubik-cube/79416)).
- GoCube's lessons are liked because they **ask questions** and show the way back after a mistake; the complaints are lost
  tracking and right moves called wrong ([App Store](https://apps.apple.com/us/app/gocube/id1451476777),
  [GeekDad](https://geekdad.com/2020/07/review-gocube/)).
- Fading help: much help first and then less gave fewer errors than the other way round; the danger is a child who waits for
  the prompt ([PMC4893031](https://pmc.ncbi.nlm.nih.gov/articles/PMC4893031),
  [PMC2846579](https://pmc.ncbi.nlm.nih.gov/articles/PMC2846579)). Mostly children with autism, so a hint, not a law.

**Measured in this session** (150 mixed cubes, the real `methodSolver`, throwaway scripts):

| What | Result |
|---|---|
| Whole method, in quarter turns (one arrow each) | median 159, 10 % under 132, 10 % over 184 |
| Per stage, median | flower 5, white cross 11, white corners 41, middle 36, yellow cross 12, yellow edges 9, corners placed 16, last twist 28 |
| The cube is taken in another way (new front) | median 15 times a solve, at most 21 |
| Turns with **no side in sight to lay the arrow on**, held straight at the camera | 17 % |
| The same, held with the top tipped 40–50° towards the camera | 0 % for want of a side; 3.6 % because nothing in sight changes colour |
| Time to plan a whole solve on this PC | 3 ms; the flower's table, once, 143 ms |
| A wrong turn: is planning again shorter than undoing it? | flower 17 % of the time, cross 3 %, white corners 8–14 %, later 0–4 %; there it is typically 40–130 turns LONGER |

---

## 2. Decisions — owner, 2026-12-29. Do not re-litigate.

- **D1** The tile **Professorterning** in Tal og regning opens the camera game directly. No menu.
- **D2** Two modes, **Lær** and **Løs**. **Always starts in Lær**, also for one who used Løs last.
- **D3** A small switch, always in sight at the top. Changing mode **keeps the cube**: nothing is shown to the camera again.
- **D4** "Lær terningen" and "Fri terning" are deleted, with their code, pictures, lines and probes.
- **D5** Without a cube, a camera or permission: **one friendly screen** that says what is needed, with the camera button.
- **D6** Lær teaches **all eight steps**. **The cube decides** which one: the game goes on from how it looks when shown.
- **D7** **The help fades, per step and per child, by itself.** The first times the arrow comes at once; when a step has been
  done a few times the game asks first and waits longer; it comes quickly to one who is stuck. The Let/Normal/Svær level
  has no say in this game.
- **D8** The help comes in three rungs: **ask → point out → arrow.** The question is spoken; then a soft dot marks the piece
  and the place where it belongs; then the arrow.
- **D9** The child **answers by turning the cube**. Any turn that helps is right, not only the one we had in mind.
- **D10** Another turn than planned: the game **follows along silently** and finds the way on from there. Only when a finished
  part is broken does it say so and show the way back.
- **D11** New tricks are taught **straight on the real cube**, arrow by arrow with the rhyme. No drawn demonstration.
- **D12** Lær asks for **one hold**, so "Op, hen, ned, hjem" is true and can be learnt by heart. Løs is held any way.
- **D13** Lær shows **the number of turns left for the whole cube** (about 150 at the start) **and no other progress**: no pieces,
  no dots, no list of steps.
- **D14** A step is done: a small celebration, then ~~two buttons, **Videre** and **Løs den**~~ only **Videre** (owner, 2026-12-30: Løs is in the switch above). A natural place to stop.
- **D15** The cube shown is already whole: the child is asked to mix it, any way they like.
- **D16** Lær pays **per piece in place**, Løs per whole cube as today, the same with or without help.
- **D17** The whole cube solved in Lær: **its own ending**, picture, line and bigger celebration; without one single arrow the
  line says that the child did it alone.
- **D18** How well each step sits is kept **on this device only**, per child.
- **D19** All the art it needs is made with the `new-art` skill (Gemini): the eight steps, "you need a cube", the solved cube,
  a new tile, and whatever else turns out to be needed.
- **D20** **Straight to everyone**, the old parts removed first. Each stage is committed; **a push needs the owner's yes, every
  time**, and an `ios-release` build as well.
- **D21** The same quality as Min egen terning has now: measured before he tries it, Danish checked by ear-by-machine (§4.7),
  the whole device matrix.

### 2.1 Decided by the author (change freely, but say so)

- The game is called "Professorterning" on its own screen too; "Min egen terning" disappears as a name.
- The number is today's pill (`TurnsLeft`, "N drej tilbage" with its bar), the same in both modes.
- **Lær shows a picture of the step** when it begins and when it is done, never while it is being worked on (D13).
- "Hør igen" brings the **next rung at once** in Lær, so a stuck child is never without a way on. No new button.
- **Løs den** after a step simply changes to Løs. Nothing continues by itself there; the screen waits.
- "Din terning har andre farver": a cube where white is not opposite yellow can't be taught in these words. It is
  solved in Løs, and Lær says so once and changes over.
- The 3D cube is deleted with the lessons. It was left only on the "no camera" and "solved" screens, which get pictures.

---

## 3. What the child sees in Lær

1. **Shows the cube**, all sides, as today. The switch stands at the top; the voice says once, the first time only:
   "Her lærer du at løse din egen terning."
2. **A step begins**: its picture lies large over the camera for as long as the line lasts ("Vi laver en blomst. …"), then goes.
3. **The hold**: "Hold terningen, så den gule midte er øverst. Vip den lidt frem mod skærmen." A ring shows the way until it is so.
4. **One small task at a time** (a petal, a corner), by D8's rungs. A tick when it is done. The number falls by one per turn.
5. **The step is done**: its picture, its line, a small celebration, a sticker if one is due, **Videre** and **Løs den**.
6. **The whole cube**: the big ending, then "En til".

### 3.1 The rungs

One **task** is one thing to find and bring home, not one turn: the turns of `MethodStep`s up to the next piece in place.

| Rung | Spoken and written | Drawn |
|---|---|---|
| Ask | "Find en hvid kant. Den skal op til den gule midte." | nothing |
| Point out | silent | a dot on the piece's stickers, a ring of the same kind on its place |
| Arrow | "Drej den vej, pilen peger.", as today | the arrow; the dot goes |

How long each waits depends on how often this child has finished this step (`LEARN_HELP`, a table in
`src/config/cube/cubeHelp.ts`; the numbers are a start, tune them by measurement and by the owner's tries):

| Times done | Point out after | Arrow after | In a trick |
|---|---|---|---|
| 0–1 | at once | at once | every turn's arrow at once, its word with it |
| 2–3 | 4 s | 10 s | the trick's name and rhyme, each arrow after 4 s |
| 4 and more | 10 s | 25 s | the name only, each arrow after 12 s |

- The time only runs while the cube is in sight, no hands are over it, the voice is silent and no sheet is open.
- A turn that does not help brings the next rung at once; two in a row bring the arrow.
- Three tasks in a row that needed the arrow: one row up for the rest of this cube. Remembered: one less, never below 0.
- A step counts as done once per cube, and only if it was not done already when the cube was shown.

### 3.2 The words

Drafts. Each one goes through §4.7 before it is final. The existing `LESSON_WORDS` (goal, done, warn), `TRICK_LINES` and
`TURN_WORDS` for the eight steps are kept: they have been checked, and "blomst" to "sidste" are the step ids.

| Step | Asks |
|---|---|
| blomst | Find en hvid kant. Den skal op til den gule midte. |
| kors | Find et hvidt blad. Drej toppen, til bladets anden farve møder sin egen midte. |
| hjoerner | Find et hvidt hjørne i det øverste lag. Drej det hen over sin plads. |
| midte | Find en kant øverst uden gult på. Drej toppen, til farven møder sin egen midte. |
| gulkors | Se på toppen. Er der en gul streg, en krog eller kun en prik? |
| gulkanter | Drej toppen. Hvor mange kanter passer med deres midte? |
| plads | Find et hjørne, der er på sin plads. Farverne skal passe, også hvis det vender forkert. |
| sidste | Vend hele terningen, så den hvide midte er øverst. Se på det gule hjørne forrest til højre. |

Also new: the hold ("Hold terningen, så den gule midte er øverst. Vip den lidt frem mod skærmen."), a new front ("Vend hele
terningen, så den røde midte er forrest.", four colours), a broken part ("Hovsa, nu gik noget i stykker. Følg pilen
tilbage."), the two endings ("Du har løst hele terningen." / "Du løste den helt selv."), the odd colours, the greeting,
and the no-cube screen ("Du skal bruge en rigtig professorterning. Spørg en voksen, om vi må bruge kameraet.").
**"højre" is on the list of forbidden words** (`cubePhrases.test.ts`): reword the last question, don't loosen the test.

---

## 4. The traps — read before writing any of it

### 4.1 The mirror turns every trick round ← the one that would silently ruin the lesson
The child looks at the screen, which is mirrored, and the camera sees the side facing AWAY from the child. A trick given to the
real cube as `R U R' U'` is seen on screen as `L' U' L U`, with the wrong hand. The child would learn it backwards and it would
fail the first time they try without the app.

So **the method is solved in the mirror**: mirror the cube, run `solveMethod` on that, and turn the answer back for the
real one (`R` ↔ `L`, and every direction reversed). What is SEEN on the screen is then the ordinary right-hand trick, the
same picture the child sees when looking straight at the cube without the app. Checked: 150 of 150 cubes come out solved,
turns and hold both mapped back.
- Mirroring a cube moves every sticker to the mirrored place **and** renames the colour by the mirrored side.
- Do it in ONE pure module (`mirrorMethod.ts`), tested both ways. **Never mirror the picture that is read** (PRD-01 §4.5).
- "Op/ned" and "forrest" are said of the picture on the screen, which is what the child looks at. The edge nearest the child
  goes the other way at that moment (the front goes up, so the back goes down). The picture is what carries over to solving
  without the app; whether it confuses the hands is a question for rung 3, and the first thing to ask the owner after W4.

### 4.2 The hold has to be tipped, or a sixth of the arrows can't be drawn (superseded 2026-12-31, see §10)
A turn of the side facing the camera has no arrow (rules: "a RING asks for another side"). Straight at the camera that is 17 %
of the method's turns: the whole door trick begins and ends with one. With the top tipped towards the camera, front and top are
both in sight and **every** turn has a side to lie on. The hold says so in words and with the ring, and it is asked for again
only when it has been off for a while (start with: more than 55° from it for 1.5 s, never in the middle of a turn).
- The flower and the yellow steps are only VISIBLE on the top, so the tip is needed for looking as well.
- The 3.6 % where nothing in sight changes colour: today's `CHECK` and `sideToShow` ask for a side. Keep that, then the hold again.
- In the flower and while lining up the top, any front will do: ask only for "yellow on top". A front is asked for before a trick.
- Step 8 is the one with **white** on top, and the cube looks wrecked until its last corner: keep the `warn` line.

### 4.3 "Follow along" is right in the flower and wrong nearly everywhere else
Take whichever is shorter: undo the turn and go on, or a new plan (`solveMethod` from the cube as it is). In the
flower that often follows the child. From the white corners on, a turn in the middle of a trick breaks finished parts and a new
plan is 40–130 turns longer: there it becomes "way back" by itself, which is D10. **Don't write two rules.**
- Never plan again while the child is ON the plan: the solver picks the shortest piece first and may change its mind, so the
  number would jump and the dot would move to another piece.
- "Something broke" is said only when a step that was done isn't any more **and** it was not the plan's own trick that did it.
- A piece put in by the child's own way counts and is never undone (`lessons.ts` `take()` has this logic: move it, don't rewrite it).

### 4.4 The tracker was built for a child who follows arrows
Today's tracker, unchanged, was tried on the whole method: 12 drawn children (rough 0.3 and 0.6, 25 turns mixed, one side
straight to the camera). 7 came home in 8–15 minutes of play, 4 were cut off by the test's own time limit, 1 crashed (below).
0 wrong cubes, 0 false endings, one cube given up without cause, 8–18 turns a game seen later than 4 s. So length is not the problem;
the points here are. None of those children tried things of their own as Lær invites them to.
- **A live bug, found here and left alone** (this was a planning session): `CubeBelief.follow` sets `judged` to null when it has
  met 6,000 cubes, and `CubeGuide.watch` → `simplest` then calls it (`this.judged is not a function`). It is rare (one of
  12 such games): it also needs a cube one turn past the one asked for to be the likeliest just then. `CubeMirror` catches it, so
  mostly a few pictures are lost; from reading the code (not seen), a cube that goes out of sight at that moment could make 40 in a row,
  and then the camera closes with the "no picture" screen. It is in Løs today too, but a long Lær game gets there
  more often. In the code since `8faca721`. Mend it first in W2, with a test.
- One such game takes about four minutes to simulate. Split the seeds over several commands, at most half the cores in all.
- `ASTRAY` in `cubeGuide.ts`: a net of five turns nobody asked for makes the cube a stranger, and all sides are shown
  again. A child trying things in the flower does that in ten seconds. In Lær a turn after which the new plan is no
  longer than before must not count. **Measure it** (§7): the guard exists because it once followed a wrong cube for four minutes.
- `MORE = 6` asks the short solver again. In Lær the plan comes from the method instead.
- `CubeGuide.take` only takes a plan in the phase `wait`. Changing mode needs a way to ask again for the SAME cube, without a scan.
- Half turns are two quarters, one arrow each (`quartersOf`), in Lær too. The word for `U2` in Fisken is "hen, hen": one word each.
- A nearly ordered cube looks alike from many sides (after the flower, after two layers), and Lær lives there.

### 4.5 The words
- One audio at a time, no queue: a quick child cuts the rhyme off. Say the whole rhyme once before the trick; single words only
  in the first row of §3.1.
- The coach (`CubeCoach`) goes quiet after two reminders and says a `shown` line three times a game. Keep both.
- Never name a side by its colour: "den røde midte", never "den røde side".
- The voice off: every line also stands in writing (`setWords`), long enough to read.

### 4.6 Smaller ones
- **The flower's table takes 143 ms on this PC** and perhaps a second on the floor device (UNKNOWN). Build it in small slices while the
  sides are being shown, or the picture stands still just when the first question comes.
- **The privacy policy becomes false** the moment Fri terning is gone: "resten af Professorterning virker uden kamera", and
  "hvilke lektioner barnet har prøvet". Both languages, `policy-verification.md`, the store text; same commit (W1).
- `Løs den` pays for a whole cube only if it was mixed when shown (`cubeSession.mixed`): a cube with one step left must not pay
  twice, so pieces paid in Lær and the whole-cube task never both count for the same last piece.
- `math.cube` has to go into `EXEMPT` in `difficulty.ts` in the same commit as its table goes, or `difficulty.test.ts` is red.
- An installed iOS app keeps sending old route events: the old names stay known in `usageEvents.ts`, as with `/math/boat`.
- Old saves hold `lessons`. `read()` must ignore them and never throw.
- A line that is removed takes its mp3 and its row in `docs/audit/` with it: `tts:prebake`, `audit:approve-all`, `audit:check`.
- The step picture covers the camera, but the tracker goes on under it. A turn made there is simply planned from afterwards.

### 4.7 How Danish lines are checked here
Every clip is played to a speech recogniser and compared with its text; the wordings it could not understand are listed at the
top of `cubePhrases.ts` with the reason. Read that list before writing a line, do the same for each new one, and add what was
rejected. Then `npm run audit:approve-all` and tell the owner how many clips are new. A machine that understands it is not
proof that it sounds natural: that is the owner's ear (rung 3).

---

## 5. What must NOT change

- **Løs.** Its arrows, words, zoom, waiting times and count stay exactly as on build 79, which the owner is happy with.
- The camera: one `getUserMedia`, video only, always mirrored on screen, nothing recorded, saved or sent, never part of a
  screenshot (`captureExcludeProps`), closed on leaving. PIN first (the owner's explicit choice), then the explanation, then the system.
- Nothing has to be tapped while the cube is in the hands. During play only: the switch, "Hør igen", the voice.
- The arrow lies still and grows once; no border, no second cube, no side called by its colour, the zoom goes in once.
- One arrow = one quarter turn = one less in the number.
- XP never depends on help or level. No stars, grades, "Færdig!", no counting of mistakes, no emoji, never "Rubik".
- Navigation through the transition system. The diary (`cubeDiary.ts`) is staging only: words, never pictures.
- The mic stays unused; no other game may touch the camera; `cube/scan/` imports only itself, the model and `config/cube/`.

---

## 6. What changes in code

`D/` = `src/components/math/cube/`.

| File | Change | |
|---|---|---|
| `src/App.tsx` | `/math/terning` → `CubeOwn`; `/laer`, `/fri`, `/egen` → `<Navigate to="/math/terning" replace />`; the lazy imports go | edited |
| `D/ProfessorterningGame.tsx`, `CubeFree`, `CubeLearn`, `CubePath`, `CubeThumb`, `CubeStage`, `useCubePlayer`, `useCubeCoach`, `coachLines` (+test), `engine/*`, `cubeView` (+test) | nothing needs them any more | deleted |
| `D/lessons.ts` + test | the parts worth keeping (`piecesPlaced`, `take`'s "own way counts", the stage marks) move to `learnGuide.ts`; the rest goes | deleted |
| `D/CubeOwn.tsx` | pictures instead of `CubeStage`; holds the mode; the ending of each mode | edited |
| `D/CubeLive.tsx` | takes the mode; over 300 lines already, so Lær's part goes into its own hook or component | edited |
| `D/ModeSwitch.tsx`, `StepCard.tsx` | the switch; the step's picture with its line and buttons | new |
| `D/mirrorMethod.ts` | mirror a cube, the method's plan for the real one: turns, hold, words, stage, piece and place (pure) | new |
| `D/learnGuide.ts` | the plan as tasks; what is asked now; follow or go back; pieces placed (pure) | new |
| `D/helpLadder.ts`, `src/config/cube/cubeHelp.ts` | the rungs on a clock that is passed in (pure); the table | new |
| `D/scan/cubeGuide.ts` | a plan from outside instead of the short one; the same cube asked for again; `ASTRAY` as in §4.4 | edited |
| `D/cubeAsks.ts`, `cubeArrow.ts`, `scan/scanMarks.ts` | "hold it like this"; nothing drawn while asking; the dot and its ring | edited |
| `D/CubeScreen.tsx` | room for the switch in both orientations, reserved; back goes to `/math` | edited |
| `D/CubeRoom.tsx`, `src/assets/games/cube/` | only `near` is used: the far pictures and `laer`/`fri`/`egen` go, `art-src` keeps the room it is made from | edited |
| `D/drawnChild.ts`, `cube-many-solves.mjs` | a child that learns (§7) | edited |
| `src/services/cubeSession.ts` + test | `lessons` → how often each step was done; `mixed` and `quiet` stay | edited |
| `src/config/cube/cubePhrases.ts` + test, `shared-narration-clips.js`, `SimplifiedAudioController.ts` (`cube`, `cubelearn`, `cubefree` welcomes) | old lines out, new in | edited |
| `src/config/difficulty.ts` | `MATH_CUBE` goes, `math.cube` to `EXEMPT` with the reason (D7) | edited |
| `src/config/usageEvents.ts` | `/math/terning` is a game now, so it leaves `NOT_A_GAME`; old names stay known | edited |
| `src/config/legalContent.ts` + test, `docs/app-store/listing.md`, `policy-verification.md` | §4.6 | edited |
| `src/components/rewardSurfaces.test.ts`, `krea/blocks/blocks.test.ts`, `D/cubeGuards.test.ts` | the lists that name deleted files; the "one renderer per engine" count | edited |
| `scripts/optimize-theme-art.mjs`, `src/assets/themes/icons/games/math.cube.webp` | the new pictures and tile | edited |
| `.claude/skills/ui-screenshot/` | `cube-probe.js`, `cube-lesson-probe.js` go; `race` and `stress` lose the deleted parts; the camera probes use the new address | edited |
| `docs/ui-reference/`, `.claude/rules/games-cube.md`, `audio-system.md` | new pictures; the rule rewritten for one game with two modes | edited |

---

## 7. Work stages — one commit each, green on its own

Commit every stage; **push only when the owner says yes.** Stop after W1, W4 and W6 and tell him what to try.

- **W0 — the art.** `plans/cube/cube-02.art.mjs` for the `new-art` skill: `icon`, `mangler` (a child's hands holding a cube up
  to a tablet on a table), `loest` (a solved cube, celebrating) and the eight steps. The clay style and the cream cube of
  `professorterning-art-prompts.md`: the black cube with those stickers is a protected look, and still is. Eleven pictures, about
  $0.35. **A step picture must be right to the sticker** (four white petals round a yellow middle): a picture model often
  gets that wrong. Look at each one at full size; if a step is not right after three tries, draw it in code (SVG in the clay
  colours) and say so.
- **W1 — one game.** The menu, both old games and the 3D cube go; the tile opens the camera; redirects; the friendly screen; policy
  and store text; lines and clips. The game is Løs alone, and no switch is shown yet.
- **W2 — the brain.** `mirrorMethod`, `learnGuide`, `helpLadder`, the changes to `cubeGuide`, and the drawn child that
  learns. No screen. **Measured before anything is drawn** (§8).
- **W3 — Lær, steps 1 and 2** (flower, white cross), whole: the switch, the hold, rungs, dot, step card, number, pieces paid. Only
  in DEV (`import.meta.env.DEV`), so a push shows families nothing half made.
- **W4 — steps 3 to 8**, tricks and rhymes, both endings; the DEV condition goes and Lær is the default. The help stands on
  the first row of the table.
- **W5 — the fading**, remembered per child, and "Hør igen" as the next rung.
- **W6 — finish.** Iterate on the look (dot, card, switch) from screenshots until satisfied; the device matrix; the rule, the
  probes, the pictures in `docs/ui-reference/`; every guard re-broken.

---

## 8. Verification

**Rung 1–2, without the owner:**
- `cube-many-solves.mjs` with a learning child: holds it roughly as asked, tries turns of its own in the free steps, goes
  wrong in a trick, waits for the dot or the arrow, changes mode in the middle. Whole games of ~150 turns, `rough` 0.3 and 0.7,
  `CUBE_EVERY=20` and `300`, `CUBE_FAR=3`. Wanted: **0 wrong cubes, 0 false endings, no cube given up without cause**, and the same
  numbers as before for Løs.
- `cube-canvas-camera-probe.js` through a whole Lær solve in Chrome and in WebKit with an iPad UA: each step's card, both
  buttons, the switch in the middle, the voice off.
- Screenshots of every state on the whole matrix (iPads, iPhones, Android, desktop, both orientations, both engines), and
  looked at. `--audio-report` on the first step.
- Old addresses, an old save, no camera, refused, no cube at all.

**The guards, each re-broken with `/re-break`:**
1. `mirrorMethod.test.ts` — *the trick seen on the screen is the right-hand one, and the real cube comes out whole.*
2. `mirrorMethod.test.ts` — *held as asked, every turn of the method has a side in sight to lie on.*
3. `learnGuide.test.ts` — *on the plan the number falls by one for every turn and never jumps.*
4. `learnGuide.test.ts` — *from any wandering it finds the way, and never undoes a piece the child put in.*
5. `learnGuide.test.ts` — *"something broke" is never said of the plan's own trick.*
6. `helpLadder.test.ts` — *ask, dot, arrow, in that order; the clock stands while hands, voice or a sheet are in the way.*
7. `helpLadder.test.ts` — *nobody is left without an arrow for longer than the table says.*
8. `cubeGuide.test.ts` — *a child who tries things in the flower is not a stranger; a cube that was swapped still is.*
9. `cubeGuards.test.ts` — *Lær is the default; the switch, "Hør igen" and the voice are all there is to press while playing.*
10. `cubeGuards.test.ts` — *nothing under `math/cube/` loads three, and none of the deleted files is back.*
11. `cubeSession.test.ts` — *per child, on this device, and an old save with lessons opens.*
12. `legalContent.test.ts` — *no sentence says a part of Professorterning works without a camera.*
13. `cubePhrases.test.ts` — *no line that Løs can say gives a turn's direction as "op" or "ned"* ("Hold
    terningen op foran kameraet" is not one).

**Rung 3, only the owner's iPad:** whether the tipped hold is comfortable for small hands; whether the rhyme sounds
natural and keeps pace; whether a 5-year-old understands the questions; whether the waiting times fit; heat and pace over a
long sitting.

---

## 9. Out of scope

- Other methods, faster tricks, timing, or a drawn cube to play with.
- Syncing what the child has learnt (D18). New usage events for the two modes.
- A diploma, a map of the steps, or a way to choose a step.
- An App Store release, screenshots for the store, and the camera game on Android.

---

## 10. Built 2026-12-29/30 (W0–W6), and what was decided on the way

The owner asked for all of it without stops, and for open questions to be settled and written down:

- **The adult's code comes with "Brug kameraet"**, not by itself: the tile leads here now, and a curious child met a code.
- **How the hold is said:** "Den gule midte skal være øverst. Vip terningen lidt frem mod skærmen." and "Den røde midte skal være forrest."
- **Step pictures are grey where it does not matter yet**, generated on top of an exact drawing. One card for all of them.
- **Step 6 lines the top up first.** The carousel got a real rhyme, the fish was reworded (the recogniser misheard both).
- **A question is said twice in a game**, then only written; the coach says it to one who is stuck.
- **A child's own right beginning is followed**; a half-made cross is never taken apart.
- **The chosen mode stays for "En til"**; opened anew it is Lær. A cube whose yellow is not opposite white changes to Løs by itself.
- **"Du løste den helt selv."** only for a mixed cube, without one arrow, and never after Løs.
- **What is remembered:** a step counts once for each cube. One it was too hard for gets one less, and that has the last word. The help
  stands still until the next cube.
- **"Hør igen"** never lays an arrow over a rhyme: the rhyme first, then the arrow.
- **Usage:** `route:math_cube`; the old names stay known.
- **Nobody is asked for ever:** a hold that does not succeed in 20 s is let go, and the arrow finds its own side as in Løs.
- **Found on the way, in the live game too:** a wrong cube could come back after "known again" (now thrown away the second time), and the tracker threw in a long game, when it forgot old cubes (`cubeBelief.ts`, `judged`). Mended.

**After the owner's first try of Lær (2026-12-30, six reports, build 80):**

- **Why and what for.** He did not know what a flower is good for, nor that the white cross had been the goal. Now: the whole way in three
  pictures before the first step (once while the app is open, until the flower is done three times), a goal that says what it is for, a
  done line that says what it leads to, and the goal's picture above the camera all the time (pressed, it is told again). That picture is no
  count and no score, so it does not break D13.
- **"Find et hvidt blad. Drej toppen, til den anden farve møder sin egen midte."** was not to be understood. Pieces are called by their colours
  now, and half of the petals were over their middle already, so "drej toppen" was untrue as well.
- **"Løs den"** is off the card. **"Op"** is said only when the arrow goes up. **The ring** leads there (72 of 300 before, 300 of 300 now).
- **Two faults nobody reported**, found in the diary: no help for 24 s and more while it was in doubt, and an arrow that went away while its own word was said.

**After three more reports, and then all of Lær played through as a newcomer (2026-12-30, build 82; `cube-story.mjs`):**

- **Colours that are not there** (WJ47S, B83FS): the middle that is spoken of is in front already while the top is turned, in steps 2 to 4; for a corner
  the cube stands a little round, so both middles are seen. Once it is said that the colours are those on the screen.
- **How to hold it** (VNYQ6): "Vip terningen frem, så du kan se den gule midte på skærmen."
- **The cube that was another one**: found out in half a minute, by an account of every sticker (`cubeWitness.ts`).
- **Found by ourselves:** a question said twice in five seconds; "hold den gule midte øverst" cut off by "den blå midte"; "Drej den vej, pilen peger" in the
  middle of a rhyme; a ring for half a second after a turn; ring and hold taking turns for ten seconds; a ring to the white side while yellow should be on
  top; asked for the same hold again after a wrong turn; the card's text flashing by below; twenty seconds of talk before the first turn;
  a piece on the far side brought round, and the front asked for a second later, and round again (30 s: now it is brought round ONCE and looked at for 4 s);
  a ring to a side that was in front already, only held a little steep.
- **Known and left:** whoever makes the last turn and one more in the same go, on a side out of sight, can hear that it is whole (1 of 60 rough drawn
  children, before and after this). The cure is to wait longer before "whole", and that was the worse fault ("told to go on, so he turned past it").

**After the owner's next try (2026-12-31, SU7K9, build 83: "a lot of things mentioned doesn't add up with what I was looking at", and the arrow flickered):**

- **How it is held (replaces the tip in §4.2; D12, one hold, stands):** straight to the camera with the right side on top, as he held it by himself all the time. Tipped 45° no
  hand stayed, and everything that jumped came from there.
- **The arrow is always on the side in front**, round on it when that side is the one that turns. It lay on a side beside the one just named.
  So Lær has its own `learnAsks.ts`; Løs is untouched.
- **What is said, pointed at and pictured is the same thing:** swatches in the words, rings on the middles that are named, step pictures the way up the cube is
  held (the white cross and the corners seen from below, the last step with white on top).
- **A piece deep down is two tasks**, or the question was about a place it could not go to yet.
- **After 20 s in vain the arrow comes alone**, without a word about a top that is not on top.
- **The story player judges by itself now**: a line that is untrue of what is on the screen is marked, and so is an arrow that changes its mind.
- **Known and left:** a turn on the far side that nobody asked for is seen only when that side comes round (an experienced child, 1 of 40 turns); by a very bad
  lamp near the end a drawn game can still lose the cube and look again.

Not known until the owner's iPad (rung 3): the list at the end of §8.

**After the owner's next try (2027-01-01, build 84: PA6AF "the help doesn't have a hvid kant", N9WRT "fire hvide blade … I can't find that on any of the sides"):**

- **PA6AF.** The flower was planned as the fewest turns to four petals, so about half of the turns had nothing to do with the edge that was named, and the first edge of his
  cube had its white UNDER the cube. Now one white edge at a time, nearest first, its white on the side in front; seven lines that say where the white is, whether the top has to make room, or that it
  is under the cube. Hidden pieces in steps 2 to 4 are said to be on the other side. The flower costs a few turns more.
- **N9WRT.** He turned the cube over to look for the edge, and `belief.stand(up)` ("nobody rolls the cube over to make a turn") read that as turns: the flower was done on a cube that was not his.
  Drawn children who search: 33 invented turns in 48 searches before, 1 in 61 after. An ordinary child: as before. Løs: untouched.
- Left: one who tumbles the cube about while an arrow for the side in front is shown can still, rarely, have a turn invented; it is found out within a minute (`CubeWitness`: 12 wrong cubes took 12 to 51 s).

---

## 11. Kickoff prompt

> Implement `plans/cube/tmp-prd-cube-02-laer-og-loes.md`, starting at W0 (the art), because W1 deletes the 3D cube those pictures
> replace. Read §4 first, then `.claude/rules/games-cube.md`, `audio-system.md`, `game-development.md` and
> `rewards-and-progression.md`. One commit per stage; push only when I say yes. Measure with drawn children before
> you ask me to try anything. Re-break every guard in §8 and name the rung for every claim. Stop after W1, W4 and W6 so I
> can try it.
