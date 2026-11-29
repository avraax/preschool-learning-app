# PRD — Krea 05: Byggeklodser ground (surfaces, ground blocks, drag to paint, what goes on what)

**Status:** authored 2026-11-29 from staging feedback 2F45Y (build 60432da) + the owner's answers the same
day; implemented in the same session. Builds on `tmp-prd-krea-04-byggeklodser-pieces.md` (read its §2c).

## 1. Why
2F45Y (owner): "Jeg mangler græs, jord, asfalt, fliser. Det skal være muligt naturligt at sætte ting ovenpå jord
og græs, f.eks. blomster, hegn … tænk selv grundigt om der er mere … hvad kan kombineres med hvad, puttes
ovenpå." Research: Minecraft lets plants stand only on grass/dirt; Animal Crossing merges same-type path
tiles and rounds their edges; LEGO DUPLO Playtime lets you PAINT the ground with grass, roads or snow.

## 2. Decisions — 2026-11-29, do not re-litigate
1. **New tab Underlag** (ground): flat surfaces græs, jord, sand, sne, asfalt, fliser, sti, trædesten, vand,
   bro, and two stackable ground BLOCKS græsklods (green top, soil sides) + jordklods. Vand and sti move here
   from Natur.
2. **Drag to paint** everything paintable: with a ground surface, a fence or a hedge in hand, one finger
   PAINTS where it drags; the eraser drags to erase. Two fingers still slide / pinch / twist the view; a tap
   still lays one. One stroke = ONE undo step.
3. **Plants** (trees, bush, flower, sunflower, mushroom, vegetables) stand on grass/soil (tiles or blocks)
   and on the plain ground; a soft no on asfalt, fliser, sand, sne, sti, vand, bro, trædesten and on other
   boxes. **Vegetables** (gulerod, kål) only in soil (jord tile or jordklods). Everything else as before.
4. **Extras:** hæk (a leafy hedge block, Natur), trædesten + bro (Underlag), køkkenhave (gulerod, kål —
   Natur), sne (Underlag). Owner: "test how natural it feels … okay to remove elements that don't fit".
   **Reversed 2026-11-29 (owner: "I really miss the one finger rotate"):** painting starts with a HOLD
   (`HOLD_MS`, finger still, not on a block — that moves it), then the finger paints where it drags. A plain
   one-finger drag ALWAYS turns + tilts the view; two-finger pan/pinch/twist unchanged.
5. **A different surface tapped/painted onto a surface swaps it** (one undo); the same surface is a no-op.

## 3. Rules the build must keep (traps)
- Paint goes through the ONE resolver (`place()`), each cell a placement; the stroke's actions are merged
  into one at the end (`mergeActions`). Sample the finger at most once a frame and fill the grid cells
  between two samples (a fast finger must not leave gaps).
- Natural surfaces round their outer corners (water, grass, soil, sand, snow, path); built ones stay square
  (asfalt, fliser, bro). Asfalt draws a dashed centre line where it runs straight in one axis.
- The bridge is a surface on the pond: water shows under its deck (the pond's bank/depth count it as water),
  nothing standing on it sinks; it turns (tap again) to set its rails.
- Ground blocks are boxes (stack, attach, a roof/wall rule sees them); their top and sides differ.

## 4. Verification
Rung 1–2: the probe paints a lawn with one drag (one undo removes it), swaps it to asfalt, plants a flower on
grass and is refused on asfalt, a carrot only on soil, a bridge over a pond with a person on it, stepping
stones, snow, hills of grass blocks with a tree on top; screenshots judged for naturalness. Rung 3: the feel.
