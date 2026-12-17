# CI/CD Pipeline (`CI_CD.md`)

GitHub Actions configuration lives in [`/.github/workflows/ci.yml`](./.github/workflows/ci.yml).

## Pipeline Jobs
1. **`verify` (Ubuntu + Node.js 22)**
   - Installs locked dependencies via `npm ci`.
   - Runs `npm run lint` (`tsc --noEmit` across client, server, and test files).
   - Runs `npm run lint:rules` (`eslint firestore.rules`).
   - Builds frontend (`npm run build` -> `/dist`) and backend (`npm run build:server` -> `/dist-server/server.js`).
   - Runs all `tsx --test` suites (`npm test`).
2. **`firestore-emulator` (Ubuntu + Node.js 22 + Java 21)**
   - Installs `firebase-tools` and executes `npm run test:emulator` against `tests/firestore.emulator.test.ts` using live local Firestore Emulator rule evaluation.
