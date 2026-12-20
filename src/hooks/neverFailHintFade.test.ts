// Owner, 2026-12-19: the never-fail hint fades by itself in EVERY game. The fade lives in the one shared
// hook; this pins it there (source-read, comments stripped) and pins that no game re-implements it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { HINT_FADE_MS } from '../config/hintTiming.ts'

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const code = (rel: string) =>
  readFileSync(path.join(SRC, rel), 'utf8').replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/.*$/gm, '$1')

test('the shared hint hook fades every hint after HINT_FADE_MS', () => {
  assert.equal(HINT_FADE_MS, 6000)
  const hook = code('hooks/useNeverFailHint.ts')
  assert.match(hook, /if \(value != null\) fadeTimer\.current = setTimeout\(\(\) => \{ setHintState\(null\); logHint\(false\) \}, HINT_FADE_MS\)/)
  // registerWrong and reset must go through the fading setter, never the raw state setter.
  assert.equal((hook.match(/setHintState\(/g) ?? []).length, 2, 'only setHint and its timer may touch the raw state')
})

test('every game with a hint uses the shared hook, and none runs its own fade', () => {
  const files: string[] = []
  const walk = (d: string) => {
    for (const f of readdirSync(path.join(SRC, d))) {
      const rel = path.join(d, f)
      if (statSync(path.join(SRC, rel)).isDirectory()) walk(rel)
      else if (f.endsWith('.tsx') || (f.endsWith('.ts') && !f.endsWith('.test.ts'))) files.push(rel)
    }
  }
  walk('components')
  // Most games pass a type argument (`useNeverFailHint<string>(…)`), so match the call with or without it.
  const users = files.filter((f) => /useNeverFailHint(<[^>]*>)?\(/.test(code(f)))
  // The four Natur sort games share ONE user: their game loop, natur/sort/useSortGame.ts (2026-12-20).
  assert.equal(users.length, 9, `expected the 9 known hint users, found: ${users.join(', ')}`)
  assert.ok(users.length >= 9, `only ${users.length} games use the shared hint hook — re-point this guard`)
  for (const f of users) assert.ok(!/HINT_FADE_MS|HINT_GLOW_MS/.test(code(f)), `${f} runs its own hint fade`)
})
