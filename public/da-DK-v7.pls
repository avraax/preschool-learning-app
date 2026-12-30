<?xml version="1.0" encoding="UTF-8"?>
<!--
  Danish pronunciation lexicon (W3C PLS 1.0) for Azure AI Speech.

  Referenced from SSML via <lexicon uri="https://<app-host>/da-DK.pls"/>. The app serves this
  file from /public, so once deployed it is reachable at e.g.
  https://preschool-learning-app.vercel.app/da-DK.pls and the server auto-derives that URL from
  the request host (see shared-azure-tts.js -> lexiconUriForRequest). Set AZURE_LEXICON_URI to
  override. (Azure cannot fetch http://localhost, so the lexicon is skipped in local dev.)

  HOW TO EXTEND (owner workflow - PRD section 8):
    1. In /voicelab, toggle "Udtale-leksikon" off/on to A/B a word on the chosen voice.
    2. For any word that sounds wrong, add a <lexeme> below with the correct IPA.
    3. grapheme matching is CASE-SENSITIVE; the app speaks word content in lowercase.
    4. Letter NAMES are handled in code (getDanishLetterName), so they do NOT need entries here.
    5. STOD: use the symbol U+0294 (LATIN LETTER GLOTTAL STOP), e.g. "hun" + that symbol. Azure
       da-DK REJECTS the look-alike U+02C0 modifier letter ("Unknown phoneme"). Verified-OK da-DK
       IPA symbols include the stod glottal stop, soft-d, the uvular r, the open-o, and primary
       stress. A SINGLE rejected phoneme can fail SSML parsing, so only use verified symbols.
    6. Keep this file UTF-8. Limits: 30 KB (F0 tier); one locale per file; chars are not billed.

  Ships intentionally minimal: only well-established fixes. Expand from the audition defect list.
-->
<lexicon version="1.0" xmlns="http://www.w3.org/2005/01/pronunciation-lexicon"
         alphabet="ipa" xml:lang="da-DK">

  <!-- "hund" (dog) carries stod; without it Azure can read it like "hun" (she).
       Uses the U+0294 glottal stop, the stod symbol Azure da-DK accepts (verified). -->
  <lexeme><grapheme>hund</grapheme><phoneme>hunʔ</phoneme></lexeme>

  <!-- "fire" (4) is a HOMOGRAPH with English "fire", and Azure da-DK code-switches on it: the owner
       heard Plus Opgaver ask "Hvad er FIRE plus to" with the burning kind (2026-09-05, on the
       production TestFlight build).

       AUDITIONED BEFORE THIS ENTRY EXISTED (scripts/audition-fire.mjs), and the result is why the fix
       is a lexeme rather than a rephrasing:
         * the BARE word "fire" was already correct — so this is not a spelling problem in isolation
         * only the SENTENCE was wrong — the context is what demotes it
         * an inline <phoneme> with this IPA fixed the sentence
       That last point matters, because audio-system.md's general rule says a context-driven misread
       usually CANNOT be respelled. Here it can, and the audition is the evidence. A lexeme applies to
       the grapheme everywhere, so it fixes the 123 sentence clips without harming the 2 bare ones.

       ˈfiːʌ was auditioned too and the owner judged it equally good; ˈfiːɐ is kept as the more
       standard transcription of the Danish soft final vowel. Recorded so neither looks like a typo.

       Rejected: "Hvad er fire, plus to" (comma phrasing) — it works, but it changes the LINE, which
       would alter the prompt for every addition/subtraction question rather than fixing one word. -->
  <lexeme><grapheme>fire</grapheme><phoneme>ˈfiːɐ</phoneme></lexeme>

  <!-- "fly" (aeroplane) is the SAME code-switch class as "fire" above, caught the same way: the owner
       heard the sticker ceremony say "Nyt klistermærke! Fly" with the English verb (2026-09-06).

       MEASURED before the entry existed, with the calibrated control the `fire` incident bought:
         * forcing a Danish IPA onto "fire" is byte-IDENTICAL to the live output — the lexeme above
           already fixes it, which proves the method can tell "already right" from "wrong"
         * forcing one onto "Fly" is DIFFERENT, in BOTH lines that say it ("Nyt klistermærke! Fly" and
           the bare "Fly" tapped in Min Bog) — so Azure's default is not the Danish reading
       Two clips, no more: `collectNarrationClips()` was grepped rather than guessed at.

       THE VOWEL IS /y/, NOT /iː/. Danish `y` is the close front ROUNDED vowel, so "fly" rhymes with
       ny/by — [flyʔ]. Written down because the first attempt at this entry used ˈfliːʔ ("flee"), which
       is a plausible-looking transcription and simply wrong; it was caught only because the candidates
       went past the owner's ear. Same U+0294 stød as `hund` above.

       WHY IT WAS MISSED FOR SO LONG: `scripts/audition-homographs.mjs` exists to catch exactly this and
       did not contain `fly`. Its candidate list had been built from words appearing in QUIZ sentences,
       and sticker labels are narrated too (`rewardLine(label)`) — a whole spoken surface outside the
       sweep. The list now includes the sticker labels that are also English words. -->
  <lexeme><grapheme>fly</grapheme><phoneme>flyʔ</phoneme></lexeme>

  <!-- "tog" (train) is a Danish HOMOGRAPH, not a code-switch: Azure picks the past tense of "tage"
       ("took", read "to'"), so the bare Læs Ordet tile said "to" (owner, 2026-10-09). The noun has a
       w-glide + stød. Auditioned with inline <phoneme> (scripts/audition-tog.mjs), owner's ear:
       tɒwʔ chosen; tʌwʔ and tɔwʔ rejected. -->
  <lexeme><grapheme>tog</grapheme><phoneme>tɒwʔ</phoneme></lexeme>

  <!-- ============================================================================================
       AZURE'S PLS GRAPHEME LOOKUP IS CASE-SENSITIVE. Measured 2026-09-06, three words, both cases,
       with-lexicon vs without-lexicon compared byte-for-byte:

         fly  lowercase   -> DIFFERENT (applied)      fly  "Fly"   -> IDENTICAL (NOT applied)
         hund lowercase   -> DIFFERENT (applied)      hund "Hund"  -> IDENTICAL (NOT applied)
         fire lowercase   -> DIFFERENT (applied)      fire "Fire"  -> IDENTICAL (NOT applied)

       The third line is the control: `fire` is the entry we KNOW works, and it stops working the
       moment the word is capitalised. So this is the lookup, not the entries.

       WHAT THIS MEANT IN THE SHIPPED APP:
         * `fly` — the sticker label is ALWAYS "Fly", so the lowercase entry above fixed nothing.
         * `hund` — **it never worked at all.** The only line that says it is "H som Hund", and the
           entry has been lowercase since it was added. `lexicon:check` reported it as NO EFFECT the
           whole time, and NO EFFECT was read as "Azure already agrees" rather than "never matched" —
           the checker's own footer says the state is ambiguous, and that ambiguity hid a real defect.
         * `fire` — works only by luck: it appears lowercase in the math sentences. Any line that
           capitalised it would have silently lost the fix.

       So every grapheme gets BOTH cases. Separate lexemes rather than two <grapheme> children in one,
       because single-grapheme lexemes are proven against this voice and a multi-grapheme lexeme is not
       — this way the fix needed one deploy to verify instead of two. If you add a lexeme, add its
       capitalised twin, and check the CASE the app actually speaks.
       ============================================================================================ -->
  <lexeme><grapheme>Fly</grapheme><phoneme>flyʔ</phoneme></lexeme>
  <lexeme><grapheme>Hund</grapheme><phoneme>hunʔ</phoneme></lexeme>
  <lexeme><grapheme>Fire</grapheme><phoneme>ˈfiːɐ</phoneme></lexeme>
  <lexeme><grapheme>Tog</grapheme><phoneme>tɒwʔ</phoneme></lexeme>

  <!-- "dør" (door) was read like the VERB ("jeg dør", dies) — owner, 2026-11-07, Byggeklodser. Every
       "dør" the app says is the noun (Byggeklodser, Bogstav Quiz, Ordleg, Engelsk, the sticker).
       Auditioned by the owner's ear in three rounds (.audition/dor, not committed):
         rejected  bare "dør" (Azure's default), ˈdøʔɐ, ˈdøɐʔ, ˈdøɐ (all verb-like), "en dør",
                   ˈdøːɐ, ˈdøːʔɐ, ˈdøːʁ;  ˈdœːɐ had the right vowel but an audible "e" ("dør'e")
         chosen    ˈdœːʁ — the open ø of "døren", no trailing vowel
       Both cases, per the case-sensitivity note above ("Dør" in Bogstav Quiz and the sticker). -->
  <lexeme><grapheme>dør</grapheme><phoneme>ˈdœːʁ</phoneme></lexeme>
  <lexeme><grapheme>Dør</grapheme><phoneme>ˈdœːʁ</phoneme></lexeme>

  <!-- "restaffald" was read with the "e" of English "rest"; Danish says it with the a of
       "Rasteplads" - owner, 2026-12-20, Sorter affaldet. An ALIAS, not an IPA string, so "affald"
       keeps the voice's own reading (it is [ˈɑwfalʔ], easy to get wrong by hand).
       Measured before the entry existed (no ears: first-vowel spectrum distance, 2026-12-20):
         default "Restaffald" vs "Rasteplads" 0.137; respelled "Rastaffald" vs "Rasteplads" 0.057;
         forced IPA ˈʁɑsdafalʔ vs "Rasteplads" 0.036 - so the respelling carries the target vowel.
       Both cases: "Restaffald" is the bin's name, "restaffald" sits inside the home/why lines. -->
  <lexeme><grapheme>restaffald</grapheme><alias>rastaffald</alias></lexeme>
  <lexeme><grapheme>Restaffald</grapheme><alias>Rastaffald</alias></lexeme>

  <!-- v5 (owner, 2026-12-20, the Natur experiments). Measured without ears by
       scripts/audition-synker-tung.mjs, in the contexts the app speaks ("Synker", "Nøglen synker."):
       * "synker" was said like "synger" - the k was gone: the default has NO closure inside the word
         (a 7 dB dip, 0 ms - the same as the reference "synger", 9.7 dB / 0 ms). ˈsøŋkʰɐ gives a real
         stop (a 35 dB closure, 40 ms both bare and in the sentence; "synke" itself is 18.5 dB / 30 ms).
         Rejected: ˈsøŋkɐ (same closure, unaspirated - the owner asked for PRESSURE on the k),
         ˈsœŋkʰɐ (inconsistent 27/40 dB), alias "synkker" (only 21 dB in the sentence).
       * "tungest" was said with an "u"; Danish "tung-" has the å-like [ɔ] of "tung". First-vowel
         spectral distance to the voice's own "tung": default 1.17 (an [u] reference is 0.76 - the
         default is further off than [u]); ˈtɔŋəsd 0.50 / 0.40 (capitalised); alias "tång" 0.68 / 0.45;
         alias "tong" 0.88. "tungere"/"tungeste" measured inconclusive (~0.9 every candidate) - not
         touched until an ear says they are wrong.
       Both cases: "Synker" is the card's name and opens the title; "Tungest" is Svær's top step. -->
  <lexeme><grapheme>synker</grapheme><phoneme>ˈsøŋkʰɐ</phoneme></lexeme>
  <lexeme><grapheme>Synker</grapheme><phoneme>ˈsøŋkʰɐ</phoneme></lexeme>
  <lexeme><grapheme>tungest</grapheme><phoneme>ˈtɔŋəsd</phoneme></lexeme>
  <lexeme><grapheme>Tungest</grapheme><phoneme>ˈtɔŋəsd</phoneme></lexeme>

  <!-- v6, v7 (owner, 2026-12-30: "listen to all of it"). Every Danish clip was played to a listening model; what it doubted was
       played against a corrected one BLIND, in both orders, to two models, and only what all four answers preferred is here
       (two planted faults, "Hund" as hound and "Bil" as bile, were found all eight times). The owner has not heard them one by one.
       * Read as ENGLISH: "Find" before "en hvid" (/faɪnd/), "Sky" (/skaɪ/), "minus" in "to minus to" (/maɪnəs/), "Is" (i-is).
       * A letter that is silent: "Klods" had a soft d. "Ballon" ended in n, not ng.
       * The end was gone: "alfabetet"; "ovaler" had its stress on the o; "knop" the o of "ko".
       A stress mark in the MIDDLE of a word needs a syllable dot before it: baˈlʌŋ was said BA-lon, ba.ˈlʌŋʔ is right.
       Tried and NOT better, so nobody adds them: madaffald, ballonen, oval, tag, løve, mariehøne, karrusellen, gedden, sky (small s),
       jordbærret and paraplyen (better in one line, worse in two), Et æg, lilla, Trøje, haletudsen, Luk op, and "dén vej" for "den vej". The letter names are as they were.
       Only the case that is wrong: "find" at the end of "Lyt og find" is right as it is. -->
  <lexeme><grapheme>Find</grapheme><phoneme>ˈfenʔ</phoneme></lexeme>
  <lexeme><grapheme>Sky</grapheme><phoneme>ˈsɡyːʔ</phoneme></lexeme>
  <lexeme><grapheme>Is</grapheme><phoneme>ˈiːʔs</phoneme></lexeme>
  <lexeme><grapheme>minus</grapheme><phoneme>ˈmiːnus</phoneme></lexeme>
  <lexeme><grapheme>klods</grapheme><phoneme>ˈklʌs</phoneme></lexeme>
  <lexeme><grapheme>Klods</grapheme><phoneme>ˈklʌs</phoneme></lexeme>
  <lexeme><grapheme>ballon</grapheme><phoneme>ba.ˈlʌŋʔ</phoneme></lexeme>
  <lexeme><grapheme>Ballon</grapheme><phoneme>ba.ˈlʌŋʔ</phoneme></lexeme>
  <lexeme><grapheme>ovaler</grapheme><phoneme>o.ˈvæːʔ.lɐ</phoneme></lexeme>
  <lexeme><grapheme>knop</grapheme><phoneme>ˈkʰnʌb</phoneme></lexeme>
  <lexeme><grapheme>alfabetet</grapheme><phoneme>alfaˈbeːʔdəð</phoneme></lexeme>

</lexicon>
