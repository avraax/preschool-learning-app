import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'
import path from 'path'
import { execSync } from 'child_process'

// Chunks reachable ONLY through a lazy route (or the lazy adult surface), pruned from index.html's
// preload list — see `modulePreload` below. Named rather than pattern-matched so adding one is a
// deliberate act: getting this wrong the other way (pruning something the entry really needs) would
// show up as a slower first paint, not as a failure.
const LAZY_ONLY_CHUNKS = ['dnd-vendor', 'colorContent', 'three-vendor']

function generateVersionPlugin(): Plugin {
  let versionInfo: any

  return {
    name: 'generate-version',
    buildStart() {
      const buildTime = Date.now()
      const versionPath = path.resolve(__dirname, 'src/config/version.ts')

      let packageVersion = '1.0.0'
      try {
        const packageJsonPath = path.resolve(__dirname, 'package.json')
        const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))
        packageVersion = packageJson.version
      } catch {
        console.log('Could not read version from package.json, using default "1.0.0"')
      }

      // `BL_COMMIT_SHA` first: a `vercel deploy --archive=tgz` uploads a tarball with NO `.git`, so
      // `git rev-parse` fails on the build machine and every such deployment reports "dev" — two
      // staging builds then look identical in the adult menu's version chip and in /api/version.
      // `scripts/deploy-staging.mjs` resolves the hash where the repo exists and passes it through.
      // Production is unaffected (it builds from the Git integration, where git works).
      let commitHash = process.env.BL_COMMIT_SHA?.trim() || 'dev'
      if (commitHash === 'dev') {
        try {
          commitHash = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim()
        } catch {
          console.log('Could not get git commit hash, using "dev"')
        }
      }

      versionInfo = {
        buildTime,
        version: packageVersion,
        commitHash
      }

      const versionContent = `// Auto-generated build information
// This file is updated automatically during the build process

export const BUILD_INFO = {
  buildTime: ${buildTime},
  version: '${packageVersion}',
  commitHash: '${commitHash}'
}

export default BUILD_INFO`

      fs.writeFileSync(versionPath, versionContent)
      console.log(`Generated version info: v${packageVersion}, ${new Date(buildTime).toISOString()}, commit: ${commitHash}`)
    },
    generateBundle() {
      if (versionInfo) {
        this.emitFile({
          type: 'asset',
          fileName: 'version.json',
          source: JSON.stringify(versionInfo, null, 2)
        })
      }
    }
  }
}

// https://vitejs.dev/config/
// `--mode harness` builds a PRODUCTION-shaped bundle that still answers the dev query params, so the
// real bundle can be perf-measured and route-swept (see src/utils/devHarness.ts for why nothing else
// can). NODE_ENV is forced to production so React/minification match a real deploy — the mode name
// alone would otherwise make Vite treat this as a development build and the numbers would be useless.
// Any other mode statically defines __HARNESS__ = false, so the bypass is absent from deploy output.
export default defineConfig(({ mode }) => {
  const harness = mode === 'harness'
  return {
  define: {
    __HARNESS__: JSON.stringify(harness),
    // WHICH BACKEND IS THIS BUILD COMPILED AGAINST (staging PRD W1). Two literals, never a runtime
    // switch: the value is baked into a binary that goes through App Store review, which has no
    // environment to read (see src/config/apiBase.ts for the full argument, unchanged by this).
    //
    // DEFAULTS TO PRODUCTION ON PURPOSE. A build with no environment — a local `npm run build`, the
    // Vercel build of the production project, anything unexpected — must be the safe one. A staging
    // build is an explicit act by the CI workflow that sets these.
    //
    // Defined for EVERY mode for the same reason `__HARNESS__` is: an undefined global would leave the
    // `typeof` guard in src/config/backendTarget.ts un-shakeable instead of constant-folded.
    __BL_API_ORIGIN__: JSON.stringify(process.env.BL_API_ORIGIN ?? 'https://boernelaering.dk'),
    __BL_TIER__: JSON.stringify(process.env.BL_TIER ?? 'production'),
    ...(harness ? { 'process.env.NODE_ENV': '"production"' } : {}),
  },
  // NOTE (PRD-08 §P3): no vite-plugin-pwa. The app is deliberately network-only — there is no
  // service worker. The single PWA manifest is the hand-authored public/manifest.json (linked from
  // index.html); the plugin used to inject a SECOND manifest (/manifest.webmanifest) and emit a
  // dead, unregistered sw.js. main.tsx runs a one-time legacy-SW unregister sweep for clients that
  // still have a SW from an earlier build era.
  plugins: [
    generateVersionPlugin(),
    react()
  ],
  server: {
    // Bind explicitly. Without these, Vite 8 on Windows can print "ready" while
    // failing to actually open the listening socket (browser gets
    // ERR_CONNECTION_REFUSED). host:true binds all interfaces so both
    // localhost and 127.0.0.1 reach it; strictPort makes a bind failure loud
    // instead of silent.
    host: true,
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        // Use a literal IPv4 address, NOT "localhost". On Windows, Node resolves
        // "localhost" to ::1 (IPv6) first and the proxy agent's dual-stack
        // connection can be refused even though the API server is up — which
        // surfaces as ECONNREFUSED / 502 on every /api/* call. Pinning to
        // 127.0.0.1 removes the DNS/family ambiguity.
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    // PIN THE SYNTAX FLOOR TO THE TARGET DEVICE. The child plays on an iPad Pro 12.9" 2nd gen on
    // iPadOS 17.7.11 — its terminal OS (CLAUDE.md's compatibility floor). Nothing used to pin this:
    // Vite 8's default `baseline-widely-available` happens to resolve to safari16.4/ios16.4, which is
    // safely below the floor, but it is a DEFAULT — a Vite upgrade could raise it past 17.7, and the
    // only symptom would be a blank screen on that one device while every newer iPad in the house
    // renders fine. That is the same shape as the Ogg-audio incident. Explicit beats lucky.
    target: ['safari17', 'ios17'],
    minify: 'esbuild',
    // COLD LAUNCH: don't `<link modulepreload>` the LAZY routes (Performance PRD-01 W7.2).
    //
    // Vite 8 / Rolldown emits a preload link for chunks reachable through a DYNAMIC import too, so
    // `index.html` was preloading `dnd-vendor` (49 KB of @dnd-kit) and `colorContent` even though
    // nothing in App.tsx's static graph touches either — every importer is a lazily-loaded route
    // component or the lazy AdultSettings. F8 guessed a `manualChunks` artifact; it is actually the
    // preload-graph walk. Verified by grep: no eager module imports `components/common/dnd/**`.
    //
    // A preload FETCHES AND COMPILES the module (it just doesn't execute it), so on a 2017 iPad this is
    // real parse work taken before first paint for a screen the child may never open. The chunks are
    // still emitted and still load on demand when a game route mounts — `__vitePreload` handles their
    // dependencies at that point, which is why dropping the eager link costs nothing at navigation.
    modulePreload: {
      resolveDependencies: (_filename, deps, { hostType }) =>
        hostType === 'html' ? deps.filter((d) => !LAZY_ONLY_CHUNKS.some((n) => d.includes(`/${n}-`))) : deps,
    },
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash].[ext]',
        // Split heavy vendor libraries out of the main chunk so the home screen
        // pulls only what it needs and per-route code loads on demand.
        // Rolldown (Vite 8) requires manualChunks to be a function.
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return
          if (id.includes('@mui')) return 'mui-vendor'
          if (id.includes('framer-motion')) return 'motion-vendor'
          if (id.includes('howler')) return 'media-vendor'
          // Auth (accounts PRD §4.1). Deliberately NOT co-bundled with `media-vendor`, which is
          // howler-only because sfxClient loads it EAGERLY — anything sharing that chunk would be
          // pulled into first paint.
          if (id.includes('@dnd-kit')) return 'dnd-vendor'
          // Shared by the two lazy 3D games (Byggeklodser, Professorterning); never in first paint.
          if (/node_modules[\\/]three[\\/]/.test(id)) return 'three-vendor'
          if (id.includes('react-router') || id.includes('react-dom') || id.includes('scheduler') || /node_modules[\\/]react[\\/]/.test(id)) return 'react-vendor'
        }
      }
    },
    sourcemap: false,
    emptyOutDir: true
  }
  }
})
