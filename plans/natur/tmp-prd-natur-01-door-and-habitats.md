# PRD — Natur 01: the "Natur og videnskab" door, the sort engine, and Hvor bor dyret?

Status: authored 2026-12-19. **NOT implemented.** Owner decision session; every question in §2 was
answered by the owner before this was written.

This is **PRD 1 of 4** in `plans/natur/`. Implement them in order, each in its own fresh session:

| PRD | Builds | Depends on |
|---|---|---|
| **01 (this)** | the 7th section `natur`, the 5th front-page door, the shared **sort engine**, and the first game **Hvor bor dyret?** | — |
| 02 `tmp-prd-natur-02-sort-games.md` | Sorter affaldet, Årstidstræet, Fra æg til frø, all on 01's sort engine | 01 |
| 03 `tmp-prd-natur-03-experiments.md` | Synker eller flyder?, Let eller tung, on a shared guess-then-test engine | 01 |
| 04 `tmp-prd-natur-04-plant-en-have.md` | Plant en have, plus **the release of the whole door** (owner-triggered) | 01–03 |

Supersedes nothing. It **extends** the four-door PRD (`plans/category-restructure/tmp-prd-category-restructure-01-four-doors.md`):
its D1 said four doors was "a judgement call set by the content", and this adds a fifth subject door.
Everything else in that PRD survives unchanged: D2 balanced rows, D6 labels under icons, D7 the
title-and-contents icon test, D9 the spoken door name, D10 one difficulty row per door, and D11 no door
may collide with the mascot. Grounding report: `docs/research/reports/new-category-analysis-2026-12.md`.

---

## 1. Why

**There is no nature or science in the app at all.** It is a whole kompetenceområde in børnehaveklassen
("Naturfaglige fænomener", BEK 1716/2024) and a whole læreplan theme in dagtilbud ("Natur, udeliv og
science", BEK 968/2018 §11 + Bilag 5). The daycare law names the content directly:
- the habitats skov, strand, mose and å
- animals and plants, food chains and "årets gang"
- reuse ("genanvende og reparere")
- sorting by opposites such as "tung/let"

The June-2026 draft fagplan for børnehaveklassen merges plants, animals, weather, seasons and
"varm/kold, let/tung" into one area. 11 of 15 multi-subject kids' apps have a nature/science area. In
Danish it is the biggest gap in the market: only DR's free entertainment titles and one tiny app.

**The risk is that knowledge content becomes quizzes, and quizzes lose children.** Since 28 Nov (production
`usage_counter`, visits ≥30 s active):

| Kind of game | Stay rate |
|---|---|
| Guided creation (Tegn med Mig, Farvelæg) | 55% |
| Open creation | 53% |
| Manipulative drag in an object world (Farvejagt, Fyld Båden, Ram Farven, Stav Ordet) | 40% |
| Multiple-choice quizzes and "Lær …" browses | 30% |

So **every Natur game puts the learning act inside a drag-into-a-world mechanic.** Sorting animals into
habitats *is* the classification skill. Saçkes 2013: classifying before school predicts grade-3
science. The market does it the same way:
- Toca Nature: plant a habitat and its animal appears.
- Bimi Boo: drag the sea animal to its house.
- Tinybop: one gesture, a visible consequence, nothing to fail.

**Feedback must say why, not just right or wrong.** Tenenbaum & Van Herwegen 2023 ran a randomised study
of a touchscreen app with 3–5-year-olds. The app taught living things and buoyancy, and the authors name
"why" feedback as the missing lever. Alfieri 2011 (meta-analysis): guided discovery with feedback beats
pure discovery. Hence §2 D6: a short spoken *why* after the second miss.

**The bar is Fyld Båden** (`plans/harbour-game/tmp-prd-harbour-game-01-fyld-baaden.md`): a full-bleed
painted scene and rich sound. It must look and feel better than the quiz games on the iPad, not merely
work.

## 2. Decisions — owner, 2026-12-19. Do not re-litigate.

### 2.1 The door and the program
- **D1 Seven games, a 5th door.** The door is labelled **"Natur og videnskab"** (owner's own wording,
  chosen over "Natur"), **last** on home, after Farver og Krea. Its name is spoken on arrival from home
  (four-door D9), and the spoken text equals the label.
  The games, in menu order:
  1. Hvor bor dyret?
  2. Fra æg til frø
  3. Årstidstræet
  4. Plant en have
  5. Synker eller flyder?
  6. Let eller tung
  7. Sorter affaldet

  The order was decided by the author: living things, then the year and plants, then physics, then
  sustainability.
- **D2 Not chosen: "Klæd på til vejret"** (dress a child for the weather). Don't re-propose it in this
  program.
- **D3 Four PRDs, each implemented in its own session** (owner). Each PRD must be implementable cold.
- **D4 Gated until everything is flawless.** Owner: *"When released all games will be available and we
  will ensure every single one of them are production ready and flawless before doing so."* The door,
  its menu and every route are visible on **staging, dev and the harness only**. Production is
  byte-identical (four doors) until the owner triggers the release stage in PRD-04. **No partial
  release, no door with only some games.**
- **D5 Door icon: a clay magnifying glass over a green leaf with a ladybird.** The leaf says *natur* and
  the magnifier says *videnskab* (four-door D7 title-and-contents test). No other tile uses a magnifier.

### 2.2 Shared rules for every Natur game
- **D6 Wrong move:** the item **springs back** with the house `spring-back` sound.
  - First miss: sound only.
  - **Second miss on the same item:** the narrator speaks a short **why** line ("Fisken skal have vand"
    shape) and the correct target glows.
  - No sound or line on a correct move beyond the game's own success moment. The owner rejected a fact
    on every correct move as too chatty.
- **D7 Each game paints its own full-bleed scene** (the Fyld Båden bar), not a board over the blurred
  world.
- **D8 XP pace equals the rest of the app** (owner: *"calibrate earned xp to have the same speed as other
  games … so they dont get too many stickers too fast"*). §2.5 is the rule every Natur PRD follows.

### 2.3 Hvor bor dyret? (`natur.dyr`)
- **D9 Danish nature habitats.** The scene is one wide painted landscape with habitats side by side, in
  this fixed left → right order (land to sea): **skov · mose · sø · bondegård · strand · hav**. Each
  level shows a subset:

  | Level | Habitats shown |
  |---|---|
  | Let | skov · bondegård · hav (3) |
  | Normal | skov · sø · bondegård · hav (4) |
  | Svær | all six |

  Only Danish animals are used. An animal is dealt only if it has a clear home; ducks are banned
  because they live on both lake and farm.
- **D10 Real animal sounds** when an animal lands in the right place, plus the animal comes alive there.
  The sounds are CC0 recordings with licences recorded.
- **D11 One animal = one task.** A tray holds 3–5 animals. Each correct placement is one task with live
  XP. When the tray is empty, the placed animals wander off and a new tray comes.

### 2.4 Decided by the author (the owner would not care; change freely)
- **Tap parity: one active animal at a time.** The front animal in the tray is the active one, drawn
  bigger and lifted. It is the only draggable, and **a tap on a habitat places it** (the Hvilken Farve?
  pattern, `drag-and-drop.md`'s table: the habitat is the child's choice, so the tap goes there).
  - When an animal becomes active, its **name is spoken** with its article ("Et egern", "En ræv"). This
    is vocabulary (rådyr, grævling, strandskade), and the name does not restate the habitat.
  - A tap on the active animal repeats its name, and so does the Hør igen button.
- **Multi-home animals accept every true home.** Data carries `homes: Habitat[]`. A drop is correct if
  the zone is in `homes`, and an animal is dealt only if at least one of its homes is shown at the level.
  Example: a frog at Svær is right in both sø and mose, because both are true.
- **Animal sound where the animal has one, else a habitat sound.** Silent animals get a soft habitat
  sound: forest rustle, water splash, bubbles or waves. One press = one sound: the animal sound *is* the
  correct verdict and replaces the marimba.
- **No ambience loop** (Krea precedent). The menu music fades on game routes as usual.
- **Accent colour:** an earthy colour per skin, distinct from Engelsk's green (`#2E7D32`) and Ordleg's
  teal. Start from a warm moss/ochre. It must pass `onTileColor` AA on white and be visibly different
  from the other five door accents on every skin (§4.5).
- **Placed animals sit in their habitat** until the tray empties, then all leave together (a CSS fade
  and slide), and the next tray of 3–5 slides in. Nothing accumulates across trays (the "progress only
  as ambient density" invariant).

### 2.5 XP pace — the rule all four Natur PRDs follow (D8)
How XP works today (`src/config/progression.ts`):
- XP is `taskXp(tasksInRound, firstTry) = ceil(40 / tasksInRound) + (firstTry ? 1 : 0)`.
- `tasksInRound` is **not** a length. It is the normaliser that makes one "notional round" worth one
  reward (`REWARD_XP = 40`).
- The quizzes use 8, so 8 quick answers ≈ one sticker early on. Farvejagt uses 5, because a board is a
  bigger task. Krea uses 2: one finished piece is half a round, damped on purpose.

**Rule:**
- A Natur **task is one decision the child gets right**: one animal placed, one stage placed, one object
  tested, one need met.
- Its `tasksInRound` is set so that **XP per minute of real play matches a quiz**:
  `tasksInRound ≈ 8 × (seconds per Natur task) / (seconds per quiz task)`, rounded to an integer.
- It is **one exported constant per game in its content module, identical at every level**. XP never
  depends on difficulty, and a harder level must never cost rewards. So a level that makes each task
  longer must make the task count proportionally larger (more decisions per board), never fewer.
- `xpToNext`, `REWARD_XP` and `FAST_SLOTS` are **never** touched (rewards-and-progression.md).
- Starting value for Hvor bor dyret: **8**. One drag plus a ~1.2 s come-alive is about one quiz answer
  plus its echo. Measure it and adjust (§7 rung 3).

## 3. What changes in code

Identifiers: section **`natur`**, door id **`natur`**, gameId **`natur.dyr`** (letters only, §4.2). Routes:
door menu **`/natur`**, game **`/natur/dyr`**. Usage events: **`route:door_natur`** for the door (follow the
existing `route:door_*` names) and **`route:natur_dyr`** for the game.

| Path | Change | |
|---|---|---|
| `src/config/progressSchema.ts` | `SectionId` (:45) + `SECTION_IDS` (:50) += `'natur'`; `emptyExplored` etc. follow. **`SCHEMA_VERSION` stays 4** | edit |
| `src/config/progressMerge.ts` | **The old-client difficulty fix (§4.1)**: in `pickSide`'s value tie-break, for `difficulty.perSection.*` paths prefer the non-null side; + tests | edit |
| `api/progress.ts`, `dev-server.js` | No logic change (they follow `SECTION_IDS`); verify with the §4.1 tests | verify |
| `src/services/progressStore.ts` `sectionForGameId` (:871) | Test that `natur.*` → `'natur'`, not the silent `'alphabet'` fallback | test |
| `src/config/progressBlobCap.test.ts` | Confirm headroom under `PROGRESS_MAX_BLOB_CHARS` with a 7th section filled | verify |
| `src/config/naturGate.ts` (+test) | Pure `showsNatur(tier, isDev, isHarness)` — the `showsDevTools` shape (`adultSettingsIa.ts:384`), truth-tabled | new |
| `src/utils/naturShown.ts` | Runtime binding, like `fourDoors.ts`; bind tier/isDev/isHarness the way `showsDevTools`' caller does | new |
| `src/config/doors.ts` (+ `doors.test.ts`) | `DoorId` += `'natur'`; `DOORS` += `{ id:'natur', label:'Natur og videnskab', route:'/natur', primary:'natur', members:['natur'], games:[…built games…] }`; `SECTION_MENU_ROUTE.natur = '/natur'`; **new `doorsFor(naturShown: boolean)`** returning DOORS without natur when false. `doorOf`/`menuRouteFor` keep reading the full list | edit |
| Every consumer of `DOORS` for *display* | Switch to `doorsFor(naturShown())`: `HomePage.tsx`, `adultSectionLabels.ts` `difficultyRows` (:35), `LaeringPane.tsx` (:47), `BoernSection.tsx` (:149 + its own local `SECTION_IDS` :54), `newThisRelease.ts` | edit |
| `src/theme/tokens/types.ts` | `CategoryTokens.natur` (`SceneSectionId` follows) | edit |
| All six `src/theme/tokens/*.tokens.ts` (`kidTheme`, `dino`, `ocean`, `space`, `jungle`, `candy`) | `natur` palette; `sectionFocus.natur` in the four authored skins; **new `homeAnchorsDoors5`** (5 anchors) in the four authored skins — `homeAnchorsDoors` (4) stays untouched for production | edit |
| `src/theme/tokens/helpers.ts` | `SCENE_SECTION_ORDER` += natur; `defaultSectionFocus` natur; `defaultHomeAnchorsDoors5()`; `homeAnchorsFor(scene, fourDoors, naturShown)` picks 5 when shown | edit |
| `src/theme/tokens/homeArc.test.ts` | Add the 5-door assertions (count, order = `doorsFor(true)` primaries); keep the 4-door ones | edit |
| `src/components/home/HomePage.tsx` | `HomeCardId`, `SECTION_ROUTES`, `allHomeCards` += natur; doors from `doorsFor`; rows: landscape seats 5 on the arc; portrait/phones `balancedRows(n, 3)` when 5 (→ 3+2), unchanged `…, 2` when 4 (§4.4) | edit |
| `src/config/categoryThemes.ts` | `categoryContent.natur`: name "Natur og videnskab", tile `{ id:'dyr', title:'Hvor bor dyret?', route:'/natur/dyr', … }` (`title` directly above `route` — sweep.mjs regex) | edit |
| `src/App.tsx` | Lazy routes `/natur` (door menu) and `/natur/dyr`; **both gated** — production renders `<Navigate to="/" replace>` | edit |
| `src/components/natur/NaturSelection.tsx` | The door menu, via `GameSelectionLayout` with the door (as the other door menus) | new |
| `GameSelectionLayout.tsx` (:47), `RepeatButton.tsx` (:22, + `NaturRepeatButton`), `GameShell.tsx` | `categoryId`/`category` unions += natur | edit |
| `src/utils/menuPaths.ts`, `src/config/routeDepth.ts`, `scene/PersistentWorld.tsx` `BLOOM_SECTIONS` (:17) | add natur | edit |
| `src/assets/themes/icons/index.ts` | `SectionIconId`/`sectionIconImages` + `DoorIconId`/`doorIconImages` += natur (same `natur.webp`) | edit |
| `src/assets/themes/icons/games/index.ts` + `natur.dyr.webp` | the game tile icon (`gameIcons.test.ts`) | edit/new |
| `scripts/optimize-theme-art.mjs` `ICON_ROLES` (:160) + reuse map | door/game icons; reuse of the existing reward animal renders (§4.6) | edit |
| `src/assets/games/index.ts` `GameSection` (:14) + `src/assets/games/natur/` | habitat panels, animals | edit/new |
| `src/config/difficulty.ts` (+test) | `NATUR_DYR: Record<DifficultyLevel, { habitats: Habitat[] }>` per D9; `TUNING['natur.dyr']`; `TILE_AXIS_EXEMPT` entry with reason (no answer tiles) | edit |
| `src/config/adultSectionLabels.ts` (+test) | `SECTION_LABELS.natur = 'Natur og videnskab'`; 5th row when shown | edit |
| `src/config/usageEvents.ts` (+test) | `ROUTE_EVENTS` `/natur` → `route:door_natur`, `/natur/dyr` → `route:natur_dyr`; `TASK_EVENTS` += `natur.dyr`; `USAGE_EVENTS` follows | edit |
| `src/config/natur/habitats.ts` (+test) | **Pure** data: `Habitat` union, display order, Danish names + prepositions (§3.1), the animal table (§3.2) | new |
| `src/config/natur/naturPhrases.ts` (+test) | `animalNameLine(a)`, `animalWhyLine(a)` built from the table; exported for the enumerator | new |
| `src/components/natur/sort/sortModel.ts` (+test) | **Pure** sort engine (§3.3) | new |
| `src/components/natur/sort/SortBoard.tsx` | The generic board: DndContext, zones, tray, active item, hint glow, come-alive slots (§3.3) | new |
| `src/components/natur/dyr/HvorBorDyretGame.tsx` + `HabitatPanorama.tsx` | The game and its scene | new |
| `src/hooks/useNeverFailHint.ts` | reuse as is, threshold 2 | — |
| `src/config/hintLines.ts` (+test `SPEAKERS`) | `'natur.dyr'` → the active animal's why line | edit |
| `shared-narration-clips.js` | enumerate `animalNameLine`/`animalWhyLine` for every animal; "Hvor bor dyret?" in `WELCOME_TITLES` (:58); the door name comes free via `allDoorNameLines()` | edit |
| `src/utils/SimplifiedAudioController.ts` `GAME_WELCOME_MESSAGES` (:387) | `naturDyr` → "Hvor bor dyret?" | edit |
| `src/components/audit/auditClips.ts` | `AuditGroup` += `'natur'`, `GROUP_ORDER`, `GROUP_LABELS` | edit |
| `src/config/prebakedTts.ts` + `public/sounds/tts/`, `docs/audit/narration-audit.json` | prebake + `audit:approve-all` output | regenerated |
| `src/services/sfxClient.ts` + `public/sounds/ui/animals/*.mp3` | an `animal:<id>` / `habitat:<id>` cue family (`CUE_FILES`, `CUE_VOLUME`) via `scripts/transcode-sfx.mjs` | edit/new |
| `art-src/sfx/SOURCES.md` | source, licence (CC0), URL per sound | edit |
| `src/components/promptDraw.test.ts` (:20), `src/config/hintLines.test.ts` (:31) | add `natur` to their `SECTIONS` directory lists | edit |
| `src/components/rewardSurfaces.test.ts` `SEAM_GAMES` | add `natur.dyr` | edit |
| `src/components/doorWiring.test.ts` | extend its regexes/lists to the natur menu | edit |
| `src/components/dev/DevRoutes.tsx` (:59) | `?section=natur` | edit |
| `.claude/skills/ui-screenshot/sweep.mjs` (:68 routes), `music-fade.mjs` (:14) | add `/natur`, `/natur/dyr` | edit |
| `.claude/rules/games-natur.md` | new, scoped `src/components/natur/**` + `src/config/natur/**`, ≤ 4 KB (§4.8) | new |
| `docs/ui-reference/` | home (5 doors), `/natur`, `/natur/dyr` shots | edit |

### 3.1 Habitats

| id | Name | Preposition | Panel art |
|---|---|---|---|
| `skov` | skoven | i skoven | Danish beech forest, ferns, a stump |
| `mose` | mosen | i mosen | wet bog, reeds, tussocks, dark water patches |
| `soe` | søen | i søen | a lake edge with water lilies and reeds |
| `bondegaard` | bondegården | på bondegården | red farm buildings, fence, hay bale, a field |
| `strand` | stranden | på stranden | sand, dune grass, stones, shells |
| `hav` | havet | i havet | open sea, waves, a view under the surface at the bottom |

### 3.2 Animals (★ = a render already exists in `src/assets/rewards/`, reuse it, §4.6)

Lines are built from this table: the name line is `{Article} {name}` and the why line is
`{Definite} bor {prep(home 1)}[ og {prep(home 2)}]. {reason}`. The why line names **every** home in
`homes`. Gender: `en`/`et`.

| id | Name (art.) | Definite | homes | reason (the why) | Sound |
|---|---|---|---|---|---|
| egern | et egern | Egernet | skov | Det klatrer i træerne og gemmer nødder. | chatter |
| pindsvin | et pindsvin | Pindsvinet | skov | Det sover i bladene under buskene. | snuffle |
| raadyr | et rådyr | Rådyret | skov | Det gemmer sig mellem træerne. | bark |
| raev ★ | en ræv | Ræven | skov | Den graver sin hule mellem træerne. | bark |
| graevling | en grævling | Grævlingen | skov | Den graver lange gange under skoven. | habitat:skov |
| ugle ★ | en ugle | Uglen | skov | Den sidder i træerne og jager om natten. | hoot |
| spaette | en spætte | Spætten | skov | Den hakker huller i træerne. | drumming |
| ko ★ | en ko | Koen | bondegaard | Landmanden malker den og passer den. | moo |
| gris ★ | en gris | Grisen | bondegaard | Landmanden giver den mad i stalden. | oink |
| faar ★ | et får | Fåret | bondegaard | Landmanden klipper dets uld. | baa |
| hest ★ | en hest | Hesten | bondegaard | Den står i stalden, og landmanden passer den. | neigh |
| hoene ★ | en høne | Hønen | bondegaard | Den lægger æg i hønsehuset. | cluck |
| ged | en ged | Geden | bondegaard | Den bor i en fold, og landmanden passer den. | bleat |
| hval ★ | en hval | Hvalen | hav | Den er så stor, at den kun kan svømme i havet. | whale song |
| delfin ★ | en delfin | Delfinen | hav | Den svømmer hurtigt i de store bølger. | clicks |
| torsk | en torsk | Torsken | hav | Den svømmer i det salte vand. | habitat:hav |
| vandmand | en vandmand | Vandmanden | hav | Den flyder rundt i det salte vand. | habitat:hav |
| blaeksprutte ★ | en blæksprutte | Blæksprutten | hav | Den gemmer sig på havets bund. | habitat:hav |
| sael ★ | en sæl | Sælen | hav, strand | Den svømmer i havet og hviler på stranden. | bark |
| soestjerne | en søstjerne | Søstjernen | hav, strand | Den kravler langsomt på bunden. | habitat:strand |
| krabbe ★ | en krabbe | Krabben | hav, strand | Den kravler sidelæns mellem stenene. | habitat:strand |
| musling ★ | en musling | Muslingen | hav, strand | Den sidder fast på stenene i vandet. | habitat:strand |
| maage | en måge | Mågen | strand, hav | Den flyver over vandet og fanger fisk. | gull call |
| strandskade | en strandskade | Strandskaden | strand | Den leder efter muslinger i sandet. | call |
| svane ★ | en svane | Svanen | soe | Den svømmer på søen og spiser planter i vandet. | trumpet |
| gedde | en gedde | Gedden | soe | Den svømmer i det ferske vand i søen. | habitat:soe |
| haletudse | en haletudse | Haletudsen | soe, mose | Den svømmer i vandet, til den bliver en frø. | habitat:soe |
| froe | en frø | Frøen | soe, mose | Den lægger sine æg i vandet. | croak |
| guldsmed | en guldsmed | Guldsmeden | soe, mose | Den flyver over vandet og fanger myg. | buzz |
| trane | en trane | Tranen | mose | Den går på lange ben i den våde mose. | call |
| salamander | en vandsalamander | Vandsalamanderen | mose, soe | Den lægger sine æg i små vandhuller. | habitat:mose |

**Pools:** an animal is in a level's pool when at least one of its homes is shown at that level. Let
has skov 7, bondegård 6, hav 10 (counting the hav/strand animals and the gull), and every pool is ≥ the round
constant 8 (`games-catalog.md`'s pool rule). `froe`, `haletudse` and the stage art are shared with PRD-02's Fra æg
til frø, so render them once at a size both can use.

### 3.3 The sort engine (`src/components/natur/sort/`), reused by PRD-02 and partly by PRD-03

`sortModel.ts`, pure, no React:
- **Types:**
  - `SortItem { id; homes?: string[] }`
  - `SortZone { id }`
  - `accepts(item, zone, placed): boolean`. The default is `item.homes.includes(zone.id)`. PRD-02's
    life cycle passes an order-aware version.
- **`createRun({ pool, zones, traySize, rnd, accepts })`.** It deals trays from a `usePromptBag`-style
  pass (window = the game's round constant, clamped below the pool) and only deals items with at least
  one accepting zone. **The test pins this.**
- **`resolve(state, itemId, zoneId)`** returns `{ verdict: 'correct'|'wrong', state, hintNow: boolean }`.
  - A wrong move bumps a per-item miss count, and `hintNow` is true exactly at the 2nd miss (D6).
  - A correct move places the item, advances to the next active item, and marks the tray empty when
    done.
  - **Tap and drag both call this one function.**
- `firstTry(state, itemId)` reports whether the item had no misses.

`SortBoard.tsx` is generic over render props:
- **Props:** `renderZone(zone, { glowing, placedItems })`, `renderItem(item, { active })`, `onCorrect`,
  `onWrong`, `onHint`.
- **Drag setup:**
  - `DndContext` with `kidCollision` and `useDragOnlySensors()`, measuring
    `{ droppable: { strategy: MeasuringStrategy.Always } }` (the zones may sway).
  - Each zone is a `DroppableZone` with `onActivate` = place the active item (tap parity).
  - The active item is the one `DraggableItem` with `lift={{ scale, rotate }}`.
  - `!over` springs back silently: no score, no first-try break.
- **Guards:** a synchronous `isAdvancing` ref guards the come-alive dwell, and nothing scores while the
  tray swaps. Input is gated on `gameReady`.
- **Layout by reserved space** (§4.4): a zones row (flex columns) above a tray row, below the header.

## 4. The traps — read this before you write any of it

### 4.1 A 7th section, and sync with old clients (verified by reading the code 2026-12-19)
- **`sectionForGameId` silently falls back to `'alphabet'`.** Pin `natur.dyr → 'natur'` with a test and
  re-break it.
- **gameIds are letters only.** `hintLines.test.ts` parses `'([a-z]+\.[a-z]+)'`. Use `natur.dyr`, never
  `natur.hvor-bor` or æøå.
- **`SCHEMA_VERSION` stays 4.** A bump wipes every child's book.
- **Old clients outlive this release.** iOS ≤ 1.3.4 bundles its web client, and a long-lived PWA tab
  does too. Sync has been live since 1.3.4. An old client's `normalize` drops every `natur` key it
  doesn't know:
  - **Bloom and explored are safe.** The server merges per-device bloom with `max` and explored as a
    union, so stored natur values survive.
  - **A natur difficulty override does not survive.** `normalizeSettingsMeta` copies the
    `difficulty.perSection.natur` **stamp** through while the value is dropped. Both sides then carry
    an identical stamp, so `pickSide` (`progressMerge.ts:79–90`) falls through to comparing JSON. There
    `'null' > '"svaer"'`, so the empty side wins and `writeSetting` deletes the override.
  - **Fix:** in the equal-stamp tie-break, **for `difficulty.perSection.*` paths prefer the non-null
    value**. It stays deterministic and commutative, and a genuine clear always carries a *newer*
    stamp, so it still propagates.
  - Write tests for: (a) an old-client doc (no natur value, copied stamp) merged with a stored
    `natur: 'svaer'` keeps `'svaer'`, in **both** merge orders; (b) a newer-stamped clear still
    clears; (c) commutativity over random docs (the existing property test).
  - Scope the change to those paths so `themeId` and other unstamped-default ties keep their current
    order.
- **The server must know `natur` before any client writes it.** Server and web deploy together from
  master, so that holds. On production the gate means nothing writes natur until release.
- **`BoernSection.tsx:54` has its own local `SECTION_IDS`**, and `PersistentWorld.tsx:17`
  `BLOOM_SECTIONS` and `helpers.ts:191` `SCENE_SECTION_ORDER` are further hand copies. A missed copy
  type-checks and silently drops natur. Grep `'krea'` after you finish: every non-game hit should have
  a natur sibling.

### 4.2 Registration (each one fails a test or silently degrades)
- **`WELCOME_TITLES` in `shared-narration-clips.js` is hand-copied.** Forget it and the welcome plays
  through live Azure with nothing failing. If no guard already matches `GAME_WELCOME_MESSAGES` titles
  ⊆ `WELCOME_TITLES`, add one and re-break it.
- **Usage counters are an allow-list.** `api/usage.ts` rejects unknown events. Add the route **and** the
  `TASK_EVENTS` gameId, or production counts nothing after release and nothing fails.
- **The icon key is `<section>.<tile.id>` = `natur.dyr`** (`gameIcons.test.ts`).
- **`newThisRelease.test.ts` reads `package.json` and pins literal lists.** Don't touch the glow now. The
  release stage (PRD-04) decides it.

### 4.3 The gate
- **`BL_TIER` defaults to `'production'` under `npm run dev`**, so a tier-only gate hides Natur from the
  owner's own dev machine. Use the `showsDevTools` shape (`tier === 'staging' || isDev || isHarness`).
- **Gate four surfaces:** the home door, the `/natur` menu route, every `/natur/*` game route (a deep
  link on production redirects to `/`), and the 5th Indstillinger difficulty row.
- **`doorOf('natur')` must still resolve while hidden** (back routes, palette alias). So filter for
  *display* with `doorsFor()`, never by deleting from `DOORS`.
- **The prebake enumerator walks the full `DOORS`**, so "Natur og videnskab" is baked while gated. That's
  fine and wanted.

### 4.4 Home with five doors (owner rule D11: no door or label may ever touch the mascot)
- **Production must stay byte-identical.** Leave `homeAnchorsDoors` (4) alone and add
  `homeAnchorsDoors5` per authored skin. The four-door PRD did the same with `homeAnchorsKrea`.
- **Landscape iPad seats five on the arc.** The pre-v1.3 five-section arc proved five fit, so start from
  `defaultHomeAnchors()`'s 16/33/50/67/84 xPct. Anchors are a share of the **mascot-reserved field**
  (four-door T4), never the viewport.
- **Portrait and phones flow.** `balancedRows(5, 2)` gives **2+2+1, an orphan**, which four-door D2
  forbids. Use a cap of 3 when there are five doors, which gives **3+2**. Measure that three fit at 375
  wide and in phone landscape. If five don't fit in one row in phone landscape, use 3+2 there too.
- **"Natur og videnskab" is the longest label.** Check it wraps to at most two lines under its icon and
  never widens its cell into a neighbour.
- **Sweep every skin:** kidTheme, dino, ocean, space; jungle and candy fall back to the defaults. Do it in
  both orientations at 1024×768, 768×1024, 1366×1024, 844×390 and 390×844, with the door-vs-mascot rect
  check, in **WebKit** (rung 2 settles layout; Chrome sizes flex differently).

### 4.5 Theming
- `getCategoryTheme('natur')`, never `categoryThemes.natur`. Accent text on white uses `onTileColor`.
- **Six token files** need the natur palette, including the unregistered `jungle` and `candy`, or
  `CategoryTokens` fails to type-check.
- Pick the accent per skin, then **compare it against the other five door accents on that skin**: no two
  doors may read as the same colour. Engelsk's green is the near miss to avoid.

### 4.6 Art
- **The implementer writes the prompts and the owner generates** (`scene-assets.md`). W0 produces
  `plans/natur/natur-01-art-prompts.md`, batched four per message with that file's exact opener.
- **Reuse before commissioning:** 14 of the 31 animals (★) exist as reward renders. Copy them through
  `optimize-theme-art.mjs`'s reuse map: re-trim only, never re-key, because they have real alpha.
  **New renders:**
  - **Animals (17):** egern, pindsvin, rådyr, grævling, spætte, ged, torsk, vandmand, søstjerne,
    strandskade, måge, gedde, haletudse, frø, guldsmed, trane, vandsalamander.
  - **Habitat panels (6):** opaque, not keyed.
  - **Icons (2):** the door icon and the `natur.dyr` game icon.
  - Grep the label set of `stickers.ts` first, so a new render doesn't collide with a reward subject's
    label.
- **Green subjects need a keying override:** frø, guldsmed, vandsalamander, and the door icon's leaf. The
  owner rule is `FARVER_KEY_OVERRIDES`-style per-file overrides, with `darkScreenMax` for green subjects.
  Say "a DEEP green, not yellow-green" inside each numbered prompt line.
- **Water and sky subjects make Gemini paint a setting.** Vandmand, torsk, hval, måge and guldsmed need
  the anti-scene rule stated **twice**: in the preamble and in their own line.
- **Habitat panels are scene art, not keyed 1:1 subjects.** Follow the scene-layer convention:
  - portrait 2:3, full-bleed, opaque
  - the **left and right 12% of each panel fade to a neutral shared horizon colour**, so any adjacent
    pair blends into one landscape at every level's subset
  - one shared horizon height and one light direction across all six, so specify both in every prompt
- **Child safety:** no teeth on the fox, a smiling jellyfish without long-stinger menace, a friendly
  pike.
- **Silhouette test** (`scene-assets.md`): every animal must read at tray size. Check the ★ reuses too.
  They were judged at ring size, which is smaller, so they pass.

### 4.7 Audio
- Follow the **8-step protocol** in `audio-system.md` for the name lines, the why lines and the
  welcome. Run `audit:approve-all` and report them as "approved-but-unheard".
- **Never `await` narration in a drop handler.** Resolve synchronously:
  1. the verdict
  2. the come-alive
  3. `void audio.speak(…)` where a line is due
  4. advance on a tracked fixed dwell, then hold once for `speechHoldMs(audio)`
- **The active animal's name** is spoken when it becomes active, **after** the welcome on the first
  tray. A new active animal cancels the previous name (no queue, one audio at a time).
- **The why line (2nd miss) cancels the name line** if it is still playing. The hint glow and the line
  start together.
- **Animal sounds are SFX** (`sfxClient`, Howler), never through `SimplifiedAudioController`:
  - MP3 only, never Ogg (17.7 floor).
  - Trim each to ≤ 1.5 s and loudness-match them to the house cues.
  - Record every licence in `art-src/sfx/SOURCES.md`, from CC0 sources only (freesound's CC0 filter
    and the like). An unverifiable licence is not used.
- **Danish pronunciation risks:** vandsalamander, strandskade, grævling. Listen in `/voicelab` before the
  prebake, and use the PLS lexicon if Azure stumbles (`reference_danish-tts-voices`).

### 4.8 Guardrail budget
- `npm run context:check` is at **47,901 / 48,000** for the worst-case component edit, which is a math
  component.
- **Do not add `natur` paths to `game-development.md` or `games-catalog.md`** (that grows every game
  edit's load). Put Natur's own rules in a new `games-natur.md` scoped only to `src/components/natur/**`
  and `src/config/natur/**`, ≤ 4 KB, then run `context:check`: a natur edit must stay under the cap too.
- Game detail lives in this PRD and in code comments.

### 4.9 Motion and performance (the A10X iPad Pro 2017 is the floor)
- Continuous motion (grass sway, water shimmer) is **CSS keyframes only** (`idleMotion.ts`),
  transform/opacity, never a framer `repeat: Infinity`.
- Measure the steady state with `perf.mjs` against Fyld Båden: six panels with moving layers is exactly
  what once burned 40% of every idle second.
- One-shot motion (come-alive hop, tray swap) uses `motion.ts` presets with a tween exit
  (`EXIT_FAST`). **The come-alive is on a sibling layer, never a transform on a drag ancestor**
  (`drag-and-drop.md`: even an identity transform drifts the drag in WebKit).
- `content-visibility` is banned (Safari 18). Check every new CSS/API against Safari 17.
- **Reduced motion:** no sway, come-alive becomes a fade, tray swap becomes a crossfade.
- `useOccludeWorld()`: the panorama covers the world, so stop drawing it underneath.

## 5. What must NOT change
- Production home, menus, Indstillinger and routes stay **byte-identical** (four doors) until PRD-04's
  release stage.
- `SCHEMA_VERSION` 4. Existing section ids, gameIds, routes and usage event names.
- XP never depends on difficulty. `xpToNext`/`REWARD_XP`/`FAST_SLOTS` are untouched. Use
  `rewardNumber()`, never `globalLevel()`. The header is back left, ring + pill right. Rewards come only
  from the ceremony at the seam.
- One audio at a time, no queue. SFX never go through the narration controller. No emoji. No
  mic/camera. Endless play: no "Færdig!", stars, timers, streak counters or currency. Static difficulty.
- No board restates its own answer. **The habitat panels must not carry the animals that belong
  there**: a farm panel with a painted cow lets the child match cow to cow without knowing anything.
  Paint the places empty of the dealable animals.
- Navigation only through `useTransitionNav()`.

## 6. Work stages (one commit each, each green on its own)

- **W0: Art and sound brief.**
  - `plans/natur/natur-01-art-prompts.md`: paste-ready four-per-message Gemini batches for the 17
    animals, 6 habitat panels (scene convention, §4.6) and 2 icons, plus the reuse map for the 14 ★.
  - A sound list per animal with candidate CC0 sources.
  - Hand it to the owner. *The owner generates the art.*
- **W1: Section and sync, no UI.**
  - The `SectionId`, every hand copy (§4.1), and the `progressMerge` fix with its tests.
  - `naturGate` with its truth table, and `doorsFor`.
  - `categoryThemes`, the token palettes, focus and difficulty plumbing.
  - `adultSectionLabels`, usage events and the audit group.
  - Everything is plain-node green, and production is unchanged (gate off).
- **W2: Door and home.**
  - `/natur` menu (gated) and `homeAnchorsDoors5` per skin.
  - 3+2 flow in portrait and on phones, with the label-wrap check.
  - The spoken door name through the prebake protocol, and a placeholder icon until W4.
  - Mascot-collision sweep in WebKit on every skin.
  - The Indstillinger 5th row on staging.
- **W3: Sort engine and data.**
  - `sortModel.ts` and its tests.
  - `habitats.ts`, `naturPhrases.ts` and the names and why lines through all 8 prebake steps.
  - `NATUR_DYR` in `difficulty.ts` with the sampling tests.
  - The welcome title, the `HINT_LINES` entry and the transcoded animal SFX.
- **W4: Art in.**
  - Key and trim, including the reuse copies.
  - A **contact sheet** of every asset on light and dark ground → **owner sign-off (a)**. Nothing wires
    art the owner has not approved.
- **W5: Vertical slice.**
  - Hvor bor dyret? at Normal on iPad landscape: the panorama, tray, drag + tap, spring-back, 2nd-miss
    why + glow, come-alive + animal sound, tray swap, ceremony at the seam.
  - Verified to rung 2 and `perf.mjs`.
  - Push to staging → **owner sign-off (b) on the iPad.** Rework until approved, and don't start W6
    before.
- **W6: Complete.**
  - Let and Svær, iPad portrait, phone landscape and portrait (panels go into a balanced grid, 3+3 for
    six), reduced motion, dark skins.
  - **The XP-pace measurement** (§7) and the constant set from it.
- **W7: Verify and document.**
  - The full §7 sweep and `docs/ui-reference/` shots.
  - `games-natur.md` (≤ 4 KB, `context:check` green).
  - Append a §10 progress log to this file for PRD-02's session.

There is no release stage here. Release is PRD-04's last stage, after all seven games pass.

## 7. Verification

**Rung 1–2** (headless Chrome, and real WebKit with an iPad UA; layout is settled at rung 2):
- Home on staging:
  - 5 doors on every skin and reference viewport, landscape arc, portrait/phone 3+2.
  - No door or label rect intersects the mascot rect.
  - "Natur og videnskab" ≤ 2 lines.
- Home on a production-tier build: **4 doors, pixel-equal to today** (screenshot diff), `/natur` and
  `/natur/dyr` redirect to `/`, and Indstillinger shows 4 rows.
- `/natur/dyr` at every level, size, skin, dark mode and reduced motion:
  - no scroll or overflow, 44 px targets
  - zones never overlap the tray
  - the ring stays legible over the panorama
- **Drag and tap probes** (`ui-screenshot` dnd recipe, `webkit.mjs`):
  - Abort: release in empty space → nothing scored and the first-try flag is intact.
  - Positive control: drop on the right zone → it lands.
  - A wrong zone springs back.
  - A tap on a zone places the active animal.
  - A drag never also registers a tap.
- `--audio-report`: the name line, why line, welcome and an animal SFX actually produce sound; the why
  line cancels the name line.
- `perf.mjs`: the board's idle cost is not materially above Fyld Båden's.
- `sweep.mjs` XP probe on `/natur/dyr`.

**New guards, each re-broken with `/re-break`:**
1. `progressMerge.test.ts`: the old-client tie (§4.1 a–c). Re-break by reverting the tie rule and watch
   (a) go red.
2. `sectionForGameId('natur.dyr') === 'natur'`.
3. `naturGate.test.ts`: the truth table (staging / dev / harness shown; production hidden).
4. `doors.test.ts`: `doorsFor(false)` equals today's four exactly; `doorsFor(true)` appends natur last;
   `doorOf('natur')` resolves in both.
5. `homeArc.test.ts`: the 5-anchor arc is in `doorsFor(true)` order in every authored skin.
6. `sortModel.test.ts`:
   - a wrong move never places
   - `hintNow` is true at exactly the 2nd miss of an item and never at the 1st
   - a multi-home item is accepted in each home
   - an item with no shown home is never dealt (sampled over thousands of seeds per level)
   - **tap and drag reach the same `resolve`** (a source-read guard on `SortBoard.tsx`, comments
     stripped, exactly one `resolve(` call site)
7. `difficulty.test.ts`: `NATUR_DYR` literal pin; levels differ; every level's pool ≥ 8.
8. `naturPhrases.test.ts`:
   - exact strings for three animals, including a multi-home one ("Sælen bor i havet og på stranden.
     …")
   - every line is enumerated
   - every animal has a definite form and a gender
9. Art coverage: every animal id has a WebP, and no orphans (the `rewardArtCoverage.test.ts` shape:
   read the directory, not the Vite manifest).
10. The welcome-title match guard (§4.2), if it doesn't already exist.
11. Existing guards must go green, not be bypassed: `gameIcons`, `usageEvents`, `hintLines`,
    `promptDraw`, `rewardSurfaces`, `doorWiring`, `idleMotionBudget`, `noEmoji`, `contextBudget`,
    `auditClips`, `progressBlobCap`.

**XP pace (D8), measured in W6:**
- On rung 2, play scripted runs of Hvilken Farve? and Hvor bor dyret? at Normal with the same think
  time per decision (2.5 s), and read the XP gained per minute from the store.
- Set `tasksInRound` so the two are within ±15%, and record both numbers in §10.
- Rung 3 confirms it with a child: three minutes of each at Normal should fill a similar share of the
  ring.

**Rung 3** (owner's iPad, 17.7.11), UNKNOWN until he plays it:
- the drag feel
- whether a 5-year-old reads each habitat panel
- the animal sounds' level against narration
- the Danish of the names and why lines
- safe-area insets and the real frame rate on the A10X
- the ring pace against a quiz
- whether it's fun

The vertical-slice sign-off is this rung.

## 8. Out of scope
- The other six games (PRD-02–04) and the release (PRD-04's last stage).
- An ambience loop, exotic habitats (savanne, Arktis), pets, and a "Lær Natur" browse.
- Following the real calendar season.
- New reward chapters or stickers (Natur XP feeds the one shared track).
- The "Vægten" idea from the analysis's Tal list is absorbed by PRD-03's Let eller tung. Don't build it
  in Tal.
- App Store listing changes (game count, screenshots): at the release.

## 9. Kickoff prompt for a fresh session

> Implement `plans/natur/tmp-prd-natur-01-door-and-habitats.md`, stage by stage, one commit per stage.
> Read first: `CLAUDE.md`, `.claude/rules/working-in-this-tree.md`, `drag-and-drop.md`, `game-development.md`,
> `games-catalog.md`, `audio-system.md` (the 8-step protocol), `scene-assets.md` and `rewards-and-progression.md`.
> Start with W0 (the art brief, so the owner can generate in parallel), then W1. The sync tie-break fix in §4.1
> is the one change that can damage real children's settings, so test it first. Re-break every guard in §7
> with `/re-break`, name the verification rung behind every claim, and stop at W4 and W5 for the owner's
> sign-offs.

---

## 10. Progress log (hand-off, 2026-12-19 — read this before W6)

**Done and pushed: W0–W5, plus a series of owner decisions that CHANGE this PRD** (they win over §2–§6):

- **The door is THIRD on home** (between Tal and Engelsk), not last (D1 changed). 5-door arc seats it in
  the centre; Engelsk sits at 70 so the wide centre label clears it.
- **New-stars:** the whole Natur section sparkles (`NEW_SECTIONS = ['natur']` in newThisRelease.ts — every
  present and future Natur game, and the door). Fyld Båden's stars are OFF (so Tal no longer sparkles);
  Farver og Krea unchanged.
- **Habitats are FRAMED PICTURE CARDS, not a panorama** (owner tried the stitched panorama and a shared-sky
  layered version; both rejected). `HabitatCard` crops the panels' flat edge bands by zooming;
  `cardGrid.ts` (pure) picks the grid with the largest shortest side and no orphan row (Let 3×1, Normal
  2×2, Svær 3×2 on a landscape iPad; stacked on phones). The board shows the skin's own world under a
  ~90% wash of that skin's background colour (calm, themed on all four skins). Batch J's sky/grounds and
  batch K were generated; the grounds and sky are RETIRED (not shipped), the whole swan + seal are in.
- **Tray:** every animal one size (as large as the band allows). **No active/waiting animal**: every
  unplaced animal can be dragged, in any order; a tap on one selects it (spotlight) so a card tap can
  place it. Misses count per animal; the 2nd miss on one animal shows its help, which fades after 6 s.
  A card tapped with nothing selected says its place ("Skoven").
- **Narration:** arrival AND every Hør igen = "Hvor bor dyret? Træk dyret hen til det sted, hvor det bor."
  (`HVOR_BOR_DYRET_INTRO`); a tap on a tray animal asks "Hvor bor grisen?"; a tap on a placed animal says
  "Grisen bor på bondegården." (and never also places); the 2nd miss speaks the why line. The bare name
  line ("En gris") is no longer spoken.
- **Animals: 35** — + ulv, myre, kylling, haj (reused art). Musling is a new blue-mussel render; svane and
  sæl are new whole-body renders (the stickers were cut at a waterline). In the landscape each animal has
  a compressed real-world scale (`WORLD_SCALE`, 0.7–1.3); the tray ignores it.
- **Sounds:** `scripts/fetch-natur-sfx.mjs` (Freesound API, CC0 filter, key in `.env.local`) + a local CLAP
  scorer + a TITLE CHECK (the model alone picked a creaking tree for the woodpecker and a torch button for
  the dolphin). Strandskade uses the beach sound (no CC0 call found). Owner confirms by ear in
  `Downloads/sfx-natur/picker.html` (re-apply with `--apply <picks.json>`). Weakest picks: delfin, sæl, ræv.
- **Bugs found by probes and fixed:** a release inside the tray scored a miss (tray-aware collision); the
  welcome's late follow-up cut the why line; the next animal's question landed on the animal sound; white
  name pill on a light scene (ProfileChip honours `lightScene` now — also fixes Krea on dark skins).

**2026-12-20 — THE GATE IS GONE (owner: "Just show it. no conditions on that. keep it simple").**
`naturGate.ts`, `naturShown.ts` and `doorsFor()` are deleted; Natur shows on every tier, every build,
via `DOORS` directly. §4.3 (the gate) and PRD-04's release stage are void. The unused 4-door home arc
(`homeAnchorsDoors`) went with it — home always seats `homeAnchorsDoors5`.

**Still owed:**
- Owner sign-off (b) on the iPad (rung 3): drag feel, sound levels, the Danish (vandsalamander,
  strandskade, grævling), whether it is fun.
- **W6:** the XP-pace measurement (§7) — `HVOR_BOR_DYRET_TASKS` is still the starting 8; a full layout
  sweep of the card board on every skin × viewport × level; reduced motion; dark skins.
- **W7:** `games-natur.md` (≤ 4 KB), `docs/ui-reference/` shots, `context:check`.
