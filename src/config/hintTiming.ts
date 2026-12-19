// How long a never-fail hint stays lit before it fades by itself (owner, 2026-12-19, app-wide): the
// pulse is a pointer, not a state — a child who has seen it does not need it glowing for the rest of the
// question. A further wrong attempt lights it again (the counter is past the threshold by then).
// Pure + Node-importable so a guard can pin the value.
export const HINT_FADE_MS = 6000
