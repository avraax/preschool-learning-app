# SFX sources and licences

One line per shipped cue that came from outside the repo (Harbour PRD-01: licence logged per file).

| shipped file | source | original file | licence |
|---|---|---|---|
| `public/sounds/ui/fish-land.mp3` | Kenney "Impact Sounds" — https://kenney.nl/assets/impact-sounds | `impactSoft_medium_002.ogg` | CC0 |
| `public/sounds/ui/box-land.mp3` | Kenney "Impact Sounds" — https://kenney.nl/assets/impact-sounds | `impactWood_heavy_001.ogg` | CC0 |
| `public/sounds/ui/block-place.mp3` | the same Kenney file as `box-land.mp3`, copied by `scripts/bake-block-sounds.mjs` (owner's pick by ear, 2026-11-06) | `impactWood_heavy_001.ogg` | CC0 |
| `public/sounds/ui/nav-forward.mp3` | Kenney "Interface Sounds" — https://kenney.nl/assets/interface-sounds — source kept as `art-src/sfx/kenney-maximize_008.ogg` | `maximize_008.ogg` | CC0 |
| `public/sounds/ui/nav-back.mp3` | Kenney "Interface Sounds" — https://kenney.nl/assets/interface-sounds — source kept as `art-src/sfx/kenney-minimize_008.ogg` | `minimize_008.ogg` | CC0 |
| `public/sounds/ui/harbour-ambience.mp3` | owner's download (Pixabay, uploader "freesound_community") — source kept as `art-src/sfx/harbour-seagulls-day-src.mp3` | `freesound_community-harbour_seagulls_day_2-22341.mp3` | Pixabay Content License — confirmed on the page 2026-10-17 (artist ivolipa via Freesound) |
| `public/sounds/ui/boat-motor.mp3` | owner's download (Pixabay, uploader "freesound_community") — source kept as `art-src/sfx/diesel-motor-fishing-boat-src.mp3` | `freesound_community-diesel-motor-on-fishing-boat-75321.mp3` | Pixabay Content License — confirmed on the page 2026-10-17 (artist Bansemer via Freesound) |
| `public/sounds/ui/boat-horn.mp3` | owner's download (Pixabay, uploader "dragon-studio") — source kept as `art-src/sfx/boat-horn-src.mp3` | `dragon-studio-boat-horn-386178.mp3` | Pixabay Content License — confirmed on the page 2026-10-17 (uploader: free for commercial use, credit optional) |

**Licence check 2026-10-17** (the three Pixabay pages + https://pixabay.com/service/license-summary/,
read by the release session): free use, no attribution required, modification allowed. The one bar is
selling or distributing the content **standalone** (unchanged, on its own). Cut, looped, levelled and
embedded in the app is not standalone. Credits are optional and none are shown.

All three are cut and levelled by `node scripts/bake-harbour-sounds.mjs` (seamless 40 s ambience loop at
-32 LUFS; a steady 6 s motor cut at -26 LUFS; mono MP3).

Still aliased to existing cues (no external file yet): `bundle`, `splash`. (`boat-arrive`
is gone — the motor swell replaced it.)

**The answer cues** (`correct.mp3`, `wrong.mp3`, `tap.mp3`) are synthesised soft-mallet notes and the
two nav files above are cut and levelled, all by `node scripts/bake-ui-sounds.mjs` (owner picked them
by ear, 2026-10-17). Nothing to license for the synthesised three.

**Krea's studio cues** (`public/sounds/ui/krea-*.mp3`) have no external source: they are synthesised
by `node scripts/bake-krea-sounds.mjs` (ffmpeg noise + sines), so there is nothing to license. A
recorded replacement gets a row in the table above.

**Byggeklodser's** `block-back.mp3` is synthesised (two soft clay knocks) and `block-remove.mp3` is a copy of
`krea-undo.mp3` (synthesised); both come out of `node scripts/bake-block-sounds.mjs`, nothing to license.

**Natur PRD-01 — Hvor bor dyret?** Found by `scripts/fetch-natur-sfx.mjs` (Freesound API, CC0 filter), shortlisted by a CLAP zero-shot score + a title check, picked (owner confirms by ear in `picker.html`), cut to the loudest 1.4 s and levelled to -22 LUFS by the same script.

| shipped file | source | original file | licence |
|---|---|---|---|
| `public/sounds/ui/natur-egern.mp3` | Freesound #795975 "squirrelly" by dollarstoredingus — https://freesound.org/people/dollarstoredingus/sounds/795975/ — source kept as `art-src/sfx/natur/egern-src.mp3` (HQ preview) | `squirrelly` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-pindsvin.mp3` | Freesound #528176 "Angry hedgehog huffs and patters 1" by fthgurdy — https://freesound.org/people/fthgurdy/sounds/528176/ — source kept as `art-src/sfx/natur/pindsvin-src.mp3` (HQ preview) | `Angry hedgehog huffs and patters 1` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-raadyr.mp3` | Freesound #569926 "Deer barking.m4a" by Spamanator — https://freesound.org/people/Spamanator/sounds/569926/ — source kept as `art-src/sfx/natur/raadyr-src.mp3` (HQ preview) | `Deer barking.m4a` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-raev.mp3` | Freesound #865258 "Dogs respond to barking fox" by SoundsLikeYukon — https://freesound.org/people/SoundsLikeYukon/sounds/865258/ — source kept as `art-src/sfx/natur/raev-src.mp3` (HQ preview) | `Dogs respond to barking fox` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-habitat-skov.mp3` | Freesound #437356 "Rustling leaves" by giddster — https://freesound.org/people/giddster/sounds/437356/ — source kept as `art-src/sfx/natur/habitat-skov-src.mp3` (HQ preview) | `Rustling leaves` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-ugle.mp3` | Freesound #465697 "Owl Hoot" by Breviceps — https://freesound.org/people/Breviceps/sounds/465697/ — source kept as `art-src/sfx/natur/ugle-src.mp3` (HQ preview) | `Owl Hoot` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-ulv.mp3` | Freesound #378334 "Howling wolves" by Kingcornz — https://freesound.org/people/Kingcornz/sounds/378334/ — source kept as `art-src/sfx/natur/ulv-src.mp3` (HQ preview) | `Howling wolves` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-spaette.mp3` | Freesound #620236 "CourtshipDrummingOfWoodpecker.wav" by JKata — https://freesound.org/people/JKata/sounds/620236/ — source kept as `art-src/sfx/natur/spaette-src.mp3` (HQ preview) | `CourtshipDrummingOfWoodpecker.wav` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-ko.mp3` | Freesound #401636 "cows_mooing_mono_4824.wav" by Mystikuum — https://freesound.org/people/Mystikuum/sounds/401636/ — source kept as `art-src/sfx/natur/ko-src.mp3` (HQ preview) | `cows_mooing_mono_4824.wav` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-gris.mp3` | Freesound #233183 "Pig - Multiple Snorts 2 (2 pigs) - 96kHz.wav" by JarredGibb — https://freesound.org/people/JarredGibb/sounds/233183/ — source kept as `art-src/sfx/natur/gris-src.mp3` (HQ preview) | `Pig - Multiple Snorts 2 (2 pigs) - 96kHz.wav` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-faar.mp3` | Freesound #182509 "Lamb and Mother" by swiftoid — https://freesound.org/people/swiftoid/sounds/182509/ — source kept as `art-src/sfx/natur/faar-src.mp3` (HQ preview) | `Lamb and Mother` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-hest.mp3` | Freesound #510903 "Horse_neighing.wav" by Lydmakeren — https://freesound.org/people/Lydmakeren/sounds/510903/ — source kept as `art-src/sfx/natur/hest-src.mp3` (HQ preview) | `Horse_neighing.wav` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-hoene.mp3` | Freesound #316920 "Chicken Single Alarm Call" by Rudmer_Rotteveel — https://freesound.org/people/Rudmer_Rotteveel/sounds/316920/ — source kept as `art-src/sfx/natur/hoene-src.mp3` (HQ preview) | `Chicken Single Alarm Call` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-kylling.mp3` | Freesound #826677 "Fowl - Chicken; Baby Chick, Peep" by TheKingOfGeeks360 — https://freesound.org/people/TheKingOfGeeks360/sounds/826677/ — source kept as `art-src/sfx/natur/kylling-src.mp3` (HQ preview) | `Fowl - Chicken; Baby Chick, Peep` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-ged.mp3` | Freesound #683259 "goat.mp3" by saha213131 — https://freesound.org/people/saha213131/sounds/683259/ — source kept as `art-src/sfx/natur/ged-src.mp3` (HQ preview) | `goat.mp3` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-hval.mp3` | Freesound #171945 "LowWhalesong.wav" by RebekahDay — https://freesound.org/people/RebekahDay/sounds/171945/ — source kept as `art-src/sfx/natur/hval-src.mp3` (HQ preview) | `LowWhalesong.wav` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-delfin.mp3` | Freesound #711684 "DOLPHIN_SFX_1" by leonseptavaux — https://freesound.org/people/leonseptavaux/sounds/711684/ — source kept as `art-src/sfx/natur/delfin-src.mp3` (HQ preview) | `DOLPHIN_SFX_1` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-habitat-hav.mp3` | Freesound #539820 "Bubbles 003.wav" by ristooooo1 — https://freesound.org/people/ristooooo1/sounds/539820/ — source kept as `art-src/sfx/natur/habitat-hav-src.mp3` (HQ preview) | `Bubbles 003.wav` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-sael.mp3` | Freesound #450751 "Sound of a Seal" by florianreichelt — https://freesound.org/people/florianreichelt/sounds/450751/ — source kept as `art-src/sfx/natur/sael-src.mp3` (HQ preview) | `Sound of a Seal` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-habitat-strand.mp3` | Freesound #245681 "Pebbles On The Beach 02.aif" by TicAshfield — https://freesound.org/people/TicAshfield/sounds/245681/ — source kept as `art-src/sfx/natur/habitat-strand-src.mp3` (HQ preview) | `Pebbles On The Beach 02.aif` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-maage.mp3` | Freesound #836859 "Seabirds - Ring-billed Gull; Single Call" by TheKingOfGeeks360 — https://freesound.org/people/TheKingOfGeeks360/sounds/836859/ — source kept as `art-src/sfx/natur/maage-src.mp3` (HQ preview) | `Seabirds - Ring-billed Gull; Single Call` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-svane.mp3` | Freesound #223697 "sangsvan-short.aiff" by PerMagnusLindborg — https://freesound.org/people/PerMagnusLindborg/sounds/223697/ — source kept as `art-src/sfx/natur/svane-src.mp3` (HQ preview) | `sangsvan-short.aiff` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-habitat-soe.mp3` | Freesound #404829 "Water splash" by nilbul — https://freesound.org/people/nilbul/sounds/404829/ — source kept as `art-src/sfx/natur/habitat-soe-src.mp3` (HQ preview) | `Water splash` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-froe.mp3` | Freesound #536759 "Frog.ogg" by egomassive — https://freesound.org/people/egomassive/sounds/536759/ — source kept as `art-src/sfx/natur/froe-src.mp3` (HQ preview) | `Frog.ogg` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-guldsmed.mp3` | Freesound #398487 "Wasp Wings 2" by Wakerone — https://freesound.org/people/Wakerone/sounds/398487/ — source kept as `art-src/sfx/natur/guldsmed-src.mp3` (HQ preview) | `Wasp Wings 2` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-trane.mp3` | Freesound #874269 "Cranes - Demoiselle Crane; Two Calls, Close Perspective" by TheKingOfGeeks360 — https://freesound.org/people/TheKingOfGeeks360/sounds/874269/ — source kept as `art-src/sfx/natur/trane-src.mp3` (HQ preview) | `Cranes - Demoiselle Crane; Two Calls, Close Perspective` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
| `public/sounds/ui/natur-habitat-mose.mp3` | Freesound #547446 "squelching.mp3" by tiddles451 — https://freesound.org/people/tiddles451/sounds/547446/ — source kept as `art-src/sfx/natur/habitat-mose-src.mp3` (HQ preview) | `squelching.mp3` | CC0 (API licence field http://creativecommons.org/publicdomain/zero/1.0/) |
