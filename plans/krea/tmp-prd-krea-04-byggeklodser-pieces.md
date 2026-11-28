# PRD — Krea 04: Byggeklodser pieces (smart doors/windows, tap to turn, roof, nature, animals, tiles)

**Status:** authored 2026-11-28; **IMPLEMENTED the same day** (W0 013cad9, W1+W2 1f196be, W3 e1176ef,
window ac9536f). The owner reviewed it live on localhost while it was built; those answers are §2c and
WIN over anything above them. Source: staging feedback HFXG8 (build 144bac4,
`/krea/klodser`) + three rounds of owner answers the same day.
**Supersedes, in `tmp-prd-krea-03-byggeklodser.md`:** §2.2.7 / §4.6 "there is never a rotate step" (now:
tap the same piece again turns it), §8 "more specials (trees, flowers, figures, props)" out of scope (now
in), and the 2026-11-07 "no roof" (J8PYR) — the roof returns in a new, one-tap shape because the old one
"wasn't intuitive, I didn't even know it was meant for the roof". **Survives unchanged:** one resolver,
nothing REPLACES a block (QHYV8), the door is 2×3 (6BC2N), render on demand, hold 450 ms to move,
`MAX_BLOCKS`, session-only storage, free build earns nothing, every level outdoors.

## 1. Why

HFXG8, the owner on the iPad (screenshot: a 4×4 ring of red cubes, a door standing outside it, two
windows standing ACROSS the inner wall):

> "The door snaps a bit weird to the surrounding blox and I had to put it on the row outside the square
> I did to make it look like it was part of the structure. Also it shouldn't be possible to snap windows
> the wrong way on the bloc or at least make it easy to change direction of it. Also make the windows
> larger just like we did with the doors. … We need more elements … What do other similar games have …
> Also think about adding nature, trees, bushes, animals etc."

**Root cause (read in code, `blockWorld.ts`):**
1. On the plate or a TOP face a window/door faces `towardsCamera` — the camera's nearest axis. It never
   looks at the wall beside it, so in a 2-wide gap between two walls the door turned ACROSS the gap.
2. Panels hang at the BACK of their cell (`PANEL_OUT`), right for "hung on a wall face", but half a cell
   off the wall line when the panel stands IN the line.
3. The door always grows to the anchor's right; a gap whose right cell was tapped can't fit it.

**Research (2026-11-28).** Minecraft orients a door from the player and picks its hinge from the
neighbouring solid blocks; glass panes connect to neighbours automatically. Townscaper's whole appeal is
that the game shapes the piece from its neighbours ("kids just click and things pop up"; Screenwise:
4–6-year-olds). Toca Blocks/Builders and LEGO DUPLO World pair building with gardens, ponds, animals and
props. Preschool block-play research (Stanford Bing School; prekindergarten programme reports): adding
small animal and people figures turns building into storytelling. Hence: **the game decides the fit;
the child's only correction is "tap it again".**

## 2. Decisions — 2026-11-28, do not re-litigate

1. **Doors, windows and fences fit the wall themselves** (§4.2): lined up with the wall/row beside them,
   centred IN the wall line; a door fills a 2-wide gap exactly; tapped onto a wall's side they still hang
   on it.
2. **Tap to turn — for every piece except cubes, material boxes and tiles.** Tapping a placed piece with
   the SAME piece picked turns it a quarter (panels/fence/roof swap plane; animals, trees, stairs step
   round). One undo step. A turn that doesn't fit is a soft bounce.
3. **Window = 2 wide × 2 tall.**
4. **Roof: whole roof in one tap.** The chip shows a little house with a roof. Tapped anywhere on a
   building, ONE gable roof covers the connected top of that building; it takes the picked colour, erases
   whole, turning swaps the ridge.
5. **New pieces, all clay models built in code:**
   - Hus: **tag, hegn, trappe** (+ the 5 material boxes, vindue, dør move here)
   - Natur: **æbletræ, grantræ, busk, blomst** (picked colour), **klippe**, tiles **vand, sti**
   - Dyr: **ko, gris, får, hest, høne, hund, kat, kanin, and, frø, barn, voksen**
6. **Stacking: only on tiles.** Anything can stand on vand/sti. Nothing attaches to a tree, bush, flower,
   rock, animal, person, fence or roof (a tap there = soft no — except repaint and turn, below).
7. **Four folder tabs on top of the panel:** Klodser · Hus · Natur · Dyr. The tools (Viskelæder, Fortryd,
   Ny) stay below, always visible.
8. **Tiles: one tap, one tile**, neighbours melt into one rounded pond/path. One finger still turns the view.
9. **Tapping a roof or flower with a colour cube repaints it** (one undo step). The roof and flower chips
   show the current colour.
10. **Animals: the spoken name on pick only**, no animal sounds this round.

## 2c. Owner's live review, 2026-11-28 — overrides §2/§2b/§4 where they differ, do not re-litigate

- **People get their own tab, Folk** ("a man, a woman, a girl, a boy and a baby"): mand, kvinde, dreng,
  pige, baby (sitting, 1 cell), bedstemor, bedstefar; barn/voksen left Dyr. Tab spoken "mennesker". People
  chips share ONE camera distance so they are to scale, centred in the chip.
- **Nothing may look like it hovers**: every model gets a contact shadow sized to it; door/window feet are
  flush with the floor; models stand only on ground, a tile or a BOX top (never a door's edge or a stair).
- **The pond must look watery**: a bank rim, a depth-shaded colour per build, two drifting ripple layers
  (moving only on frames drawn anyway — still 0 frames at rest), more sky at a low angle; animals in the
  pond sink to the waterline with a ring that spreads as they land.
- **Arms** hang from the shoulders, touching the body. **The horse** got a forward neck and long head (it
  read as a llama).
- **Fences join** their neighbours: a post per cell, a half rail to each neighbouring fence (or box wall)
  — real corners and crossings; a lone fence keeps its facing's line.
- **Window glass is see-through** like the glass box: the window is code (frame + cross + sill + a glass
  pane in a transparent layer); `face-window.webp` left the set.
- **Roof**: rests on the building's highest BOX; a door/window taller than the walls runs up under the
  eaves and keeps its cells (§4.4's "lift over it" was tried and floated). Roof-tile rows on the slopes.
  The roof chip shows the roof over a FAINT ghost of a house (a solid house read as "place a house"); the
  Hus tab is a drawn house. Stairs show tread vs riser and are rendered from the side.
- **Panel**: three chips wide in landscape (a four-wide tray made it "take quite a bit of space"); the five
  tabs stand in two rows (3 over 2) there, one row on phones. Selected ring stays inside the 6 px gap.
- Polish (no art): tab content eases in; a bounced tap wiggles the chip in hand.
- **No grooves between stacked blocks** ("the gap between the rows … fix it all over"): material boxes are
  near-sharp (radius 0.01), clay cubes softly rounded (0.035, was 0.08). Tabs and chips all WHITE.
- **Stacking on a hung window/door** goes into the wall line behind it; a roof ignores hung panels.
- **Round 2 pieces, NO catch-all tab** ("meaningful categories"): seven tabs — Klodser, Hus (building parts),
  Legeplads (gynge, rutsjebane, sandkasse, trampolin, telt, bænk, lygtepæl; hegn, postkasse, flagstang went to
  Hus — "fence and bench don't fit" a tab whose picture is a swing: ONE theme per tab), Natur (+
  solsikke, svamp), Dyr (+ fisk), Folk, Køretøjer (bil, traktor, cykel, båd). Båd and fisk on water only. No
  chimney (it would need something on a roof). Tabs 3+2+2 in landscape, 4+3 on a phone.
- **The pond and the flag move ALWAYS while in view** (20 fps), nothing when out of view or the app is hidden —
  owner: "only move when in frame but then always — I don't mind the battery … he might soon get a new one".
  (A 20-s awake window was tried first; it read as freezing.)
- **Coming back restores the view** (camera, tab, piece) once anything was done; session only, like the build.
- **Roof**: overhangs 0.34 at the eaves / 0.3 at the gables, closed underneath. Door/window fill their
  cells exactly and stand flush with the wall's front. Chips, tabs, panel: sharp corners, light shadow.
- **Swimming ducks/frogs: skipped** (owner: "rather skip than unnatural") — it needs a frame every tick.

## 2b. The UX rules (owner asked for these to be thought through — they are part of the spec)

A non-reader of 5 must find ~45 pieces and predict what a tap does. Every rule below exists for that.

- **The chip IS the piece.** Every new chip (and window/door) is a small render of the actual 3D model,
  made by the scene's one renderer at a 3/4 front view, the piece filling the chip. What the child sees in
  the tray is what lands. Roof chip: the roof on a small white house (a bare prism doesn't read as a roof
  — the original failure).
- **The ghost IS the piece.** While a finger is down (tap or drag from the tray) a see-through copy of the
  real shape shows where it lands: the whole roof over the house, the door already in the gap, the cow
  facing the child. Not cubes. The eraser's ghost is the piece in white; the move halo is the piece.
- **Names are spoken**, on picking a piece (as today) and on picking a tab ("klodser", "hus", "natur",
  "dyr") — a tab is a picture, not a word.
- **Something visible happens on every successful tap**: a 160 ms scale pop on the placed piece; a
  160 ms quarter-spin on a turn; a repaint is instant (the colour change is the feedback). Bounded frames
  only (render on demand); reduced motion → no pop/spin, the change just appears.
- **Tabs never move the build.** The panel reserves the tallest tab's height in every orientation, so a
  tab switch never changes the stage insets (else the camera re-fits and the plate jumps).
- **Switching tabs keeps the pick.** The held piece stays held; its chip shows the selected ring inside
  its own tab. (A dot on the holding tab was tried and dropped — owner 2026-11-28: "not relevant".)
- **Tabs look like tabs, not pieces**: folder tabs on the panel's top edge, the active one merged with
  the panel, a picture each (a stack of cubes / a house / a tree / a cow's head), ≥ 44 px.
- **The default is unchanged**: entering opens Klodser with the red cube held.
- **Bounce stays soft** (`block-back`, the world unchanged, the ghost simply doesn't show).

## 3. What changes in code

| File | Change | |
| --- | --- | --- |
| `src/components/krea/blocks/blockKinds.ts` (+test) | PURE kind table: group/tab, footprint `w×h`, `shape` (`box`·`panel`·`object`·`stairs`·`roof`·`tile`), `attach`, `turns`, `tinted`, `support` (needs ground/block under) | new |
| `blockWorld.ts` | `BLOCK_KINDS` += 22; footprints generic (`blockCells`); panel wall-fit (§4.2); `hung` flag; turn + repaint inside `plan`/`resolvePlacement`; roof region + `span`; tiles at `y = -1`; `support` rule; session format v2 | edit |
| `blockWorld.test.ts` | the HFXG8 gap door, window on a wall top, backed window, turn, repaint, roof over a ring, tile stacking, no-attach, session v2 | edit |
| `engine/models.ts` | clay models from primitives (sphere/cylinder/cone/box), merged per part with vertex colours; roof prism; tile quarters; stairs; fence | new |
| `engine/BlockScene.ts` | a Layer per (kind, part); `blockMatrix(cell, block)` shared by instances, ghost, halo; panels centred unless `hung`; multi-cell pick by hit point; ghost = the piece's shape; pop/spin; `thumbnails()`; Layer hidden at count 0 | edit |
| `BlockStage.tsx` | handle: `setGhostBlock`, `thumbnails`, `animate(cell, 'pop'|'spin')` | edit |
| `ByggeklodserGame.tsx` | tabs, chips from thumbnails, tile erase, roof/flower chip colour, reserve panel height, probe attrs | edit |
| `src/config/kreaPhrases.ts` (+test) | `BLOCK_PIECE_NAME` (15 + 12), `BLOCK_TAB_NAME` (4), enumerated in `allKreaLines` | edit |
| `public/sounds/tts/*` + `prebakedTts.ts`, `docs/audit/*` | prebake + bulk approve (owner's standing rule) | edit |
| `.claude/rules/games-krea.md`, PRD-03 §10 | the new invariants, net-zero bytes where possible | edit |

## 4. The traps — read this before you write any of it

### 4.1 The one resolver stays one
Turn and repaint are NOT new paths: they are branches of `plan()` reached through `resolvePlacement`
(the guard `blocks.test.ts` counts its call sites). `moveBlock` re-plans through the same `plan`.

### 4.2 Panel wall-fit (window, door, fence) — the exact rule
For a target on the plate/ground or a TOP face, with base cell `b` = `targetCell(t)`:
- Candidates: every facing `f` of the four × every width offset `o ∈ [0, w)` (anchor = `b − o·widthDir(f)`),
  footprint = `blockCells`. Drop any with a cell out of bounds or occupied.
- Score: **+4 per flank** — a solid cell directly beyond each END of the bottom row along the width axis
  (a gap between walls scores 8); **+3 if backed** — every bottom cell has a solid cell behind it
  (opposite `f`), and then the panel is `hung` against it; **+1 per supported bottom cell** — a solid
  cell under it (on a wall top only the row's own direction supports both); **+0.5 if `f` points toward
  the camera**; **+0.25 if `o = 0`**. Highest wins; ties keep the earlier candidate (stable order).
- "Solid" = a box, stairs, a panel of another kind, a door/window. Nature, animals, roof, tiles: never.
- On a SIDE face: facing = outward (as today), `hung = true`, offsets tried so the panel fits; prefer the
  offset with the most cells backed by the wall.
- Fence: never hung (centred), flanks also count fences.
- **Geometry is centred**; `hung` is a translation in the INSTANCE matrix. Old `PANEL_OUT` geometry
  translate goes away.

### 4.3 Footprints and anchors
Every multi-cell piece is the door's shape generalised: an anchor (bottom-left from the front) + parts
carrying `anchor`. `blockCells(anchor, block)` is the one footprint function (door 2×3, window 2×2,
trees 1×3, barn/voksen/hest 1×2, everything else 1×1; roof from `span`). `wholeBlockCells` uses it.
Scene pick on a multi-cell layer: the footprint cell nearest the hit point (a tree crown overhangs its
cell — a raw rounded point can land in a neighbour).

### 4.4 Roof
- Target any face of a block of a building → walk UP the tapped column to its top cell; flood-fill
  (4-neighbour) that layer over solid blocks whose cell above is empty; take the bounding rectangle.
  Cap 12×12 → else bounce `no-room`.
- `span = [sx, sz]`, ridge along the LONGER side (ties: x), `facing` `px`/`nx` = ridge along x, `pz`/`nz`
  along z. Anchor = rectangle's min corner on the layer above.
- Occupied cells: column at cross offset `k` holds `j < min(k+0.5, s−k−0.5)` cells (45° pitch). All must be
  free and `< heightCap`.
- Drawn as ONE unit prism scaled by the instance matrix (span + 0.24 eaves, height = half the cross span).
- A ring of walls → its interior is air → one roof over the whole ring (the HFXG8 build).

### 4.5 Tiles live at `y = −1`
`vand`/`sti` occupy `(x, −1, z)`, only from a ground/plate target. Bounds allow `y = −1` for tiles only.
Pieces at `y = 0` stand on them normally; the tile is a flat decal (non-pickable). Eraser: a ground hit with
a tile under it and no block at `y = 0` removes the tile. Rounded pond: each tile drawn as 4 quarters,
a quarter is ROUNDED only when both orthogonal neighbours at that corner are not the same tile kind.

### 4.6 Support
Objects (trees, bush, flower, rock, animals, people) and the fence need ground or a solid block (or a tile
at `y=-1`) directly under the anchor row; a side-face target for them bounces `no-attach`. Cubes, boxes,
stairs keep today's "attach anywhere".

### 4.7 Session v2
Saved as `{ v: 2, a: [...] }`; anything else (the v1 bare array) is ignored — session-only storage, and a
v1 window is 1×1. Saved block: `[kind, color, facing, anchor|'', flags]` with flags `h` (hung) and
`r<sx>x<sz>` (roof span).

### 4.8 GPU cost on the A10X
- 22 more layers: an InstancedMesh with `count 0` still costs a draw setup per pass → `mesh.visible =
  count > 0` in `commit()`.
- ONE shared vertex-coloured clay material for all fixed models (one shader program); the tinted parts
  (flower head, roof) use instance colour on white vertices.
- Low segment counts (spheres 12×8, cylinders 10). Render on demand still: pop/spin are bounded rAF runs
  (the `blocks.test.ts` rAF guard must still pass; add the new sites to its bounded list, never a loop).
- Thumbnails: rendered once on mount (+ the 2 tinted ones on colour change) with a scissored viewport on
  the main canvas, copied by `drawImage` in the same task, then the real frame re-rendered in that task.
  No second renderer, no `preserveDrawingBuffer`.

### 4.9 Layout
- Klodser = 13 colours, Hus = 10, Natur = 7, Dyr = 12. Landscape 3 wide → reserve 5 rows; portrait
  7 wide → 2 rows; phone landscape 5 wide → 3 rows. Measured on the matrix, never assumed.
- No transform on a DraggableItem ancestor (WebKit drag drift).

### 4.10 Audio
31 new lines (27 piece names + 4 tabs) through the 8-step protocol (`audio-system.md`): builder in
`kreaPhrases.ts`, enumerated by `allKreaLines`, pinned by test, `npm run tts:prebake`, `audit:approve-all`
(owner's standing rule — say approved-but-unheard). The tree is "æbletræ", not "træ" (that is the wood box).

## 5. What must NOT change
Nothing replaces a block · one resolver · render on demand (0 frames at rest) · free build earns nothing
(no `useTaskRun`) · session only · no emoji · `getCategoryTheme`, tokens · the door stays 2×3 · hold-to-move
still 450 ms · "Ny" still a hold · the eraser removes a whole piece from any part.

## 6. Work stages (one commit each)
- **W0 — the pure model:** `blockKinds.ts`, `blockWorld.ts` (fit, turn, repaint, roof, tiles, support,
  session v2) + tests. Green without any UI.
- **W1 — the scene:** `models.ts`, layers, centred/hung panels, roof, tiles, ghost-as-piece, pop/spin,
  multi-cell pick, thumbnails.
- **W2 — the game UI:** tabs, chips, picks, tile erase, reserved panel, probe attrs.
- **W3 — narration:** names + tabs, prebake, approve.
- **W4 — docs + verification:** `games-krea.md`, PRD-03 §10 pointer, probe run on the matrix.

## 7. Verification
- Rung 1–2 (Chrome + WebKit iPad UA), `blocks-probe.js` extended: the HFXG8 build (ring + 2-wide gap → door
  in the gap, centred), a window on a wall top lies along the wall, tap-to-turn, roof over the ring, a cow
  on a path tile, a tile erased, repaint a roof; panel on 1366×1024, 1024×768, 768×1024, 844×390, 667×375,
  390×844 — no chip under 44 px, no chip off-screen, tab switch leaves `insets` unchanged; 0 frames at rest.
- New guards, each re-broken (`/re-break`): the gap-door fit; wall-top alignment; backed window hung;
  turn is an undoable action through the one resolver; no-attach on nature/animals; tiles stack; roof
  cells; session v2 rejects v1; every kind has a model, a name, a tab, a spoken line; layers hidden at 0.
- Rung 3 (owner's iPad, UNKNOWN until then): whether the pieces read at chip size, the frame cost of a
  big garden on the A10X, whether a child discovers tap-to-turn.

## 8. Out of scope
Animal sounds; animated animals; drag-to-paint tiles; corner fence pieces; model/copy mode (PRD-03 W3–W4);
more materials.

## 9. Kickoff prompt
> Implement `plans/krea/tmp-prd-krea-04-byggeklodser-pieces.md`. Read its §2, §2b and §4 first, then
> `games-krea.md`, `audio-system.md` (8-step protocol) and `animation-and-performance.md`. W0 first (the
> pure model and its tests are what everything renders), one commit per stage, re-break every §7 guard,
> name the rung for every claim.
