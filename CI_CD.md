# CI/CD Pipeline (`CI_CD.md`)

GitHub Actions configuration lives in [`/.github/workflows/ci.yml`](./.github/workflows/ci.yml).

## Package Manager & Runtime Pinning
- **Package Manager**: Pinned to **Bun `1.4.5`** across both GitHub Actions jobs (`oven-sh/setup-bun@v2`) and [`Dockerfile`](./Dockerfile) (`oven/bun:1.4.5-slim`), installing exclusively from committed [`bun.lock`](./bun.lock) via `bun install --frozen-lockfile`.
- **Node.js Runtime**: Pinned to **Node.js 22** (`actions/setup-node@v4` in CI and `node:22-slim` in Docker); the final production image copies production `node_modules` and compiled bundles (`dist`, `dist-server/server.js`) without shipping Bun in the runtime stage.

## Pipeline Jobs
1. **`verify` (Ubuntu + Node.js 22 + Bun 1.4.5)**
   - Restores `~/.bun/install/cache` keyed by `bun.lock` and installs locked dependencies via `bun install --frozen-lockfile`.
   - Runs `bun run lint` (`tsc --noEmit` across client, server, and test files).
   - Runs `bun run lint:rules` (`eslint firestore.rules`).
   - Builds frontend (`bun run build` -> `/dist`) and backend (`bun run build:server` -> `/dist-server/server.js`).
   - Runs all `node:test` suites (`bun run test`, executing via locally installed `tsx`).
2. **`firestore-emulator` (Ubuntu + Node.js 22 + Bun 1.4.5 + Java 21)**
   - Installs locked project dependencies via `bun install --frozen-lockfile` and pins the Firebase CLI via `bun add -g firebase-tools@16.0.0`.
   - Executes `bun run test:emulator`, which launches the Firestore Emulator and invokes locally installed `./node_modules/.bin/tsx --test tests/firestore.emulator.test.ts` (avoiding unpinned `npx` downloads).
