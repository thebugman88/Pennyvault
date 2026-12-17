# Contributing to PennyVault

Thank you for helping build PennyVault cleanly and securely.

## Contribution Workflow
1. Read [`AGENTS.md`](./AGENTS.md), [`ARCHITECTURE.md`](./ARCHITECTURE.md), and [`SECURITY.md`](./SECURITY.md) before modifying code.
2. Keep phase boundaries intact: do not introduce real gift card numbers, unapproved payment APIs, or fabricated merchant partnerships.
3. Follow TypeScript strictness, Tailwind CSS v4 utilities (no inline styles or extra CSS files), and integer-cents arithmetic in `src/lib/pennyMath.ts`.
4. Never commit `.env` files, API keys, service account JSON files, or user PII.

## Pull Request / Change Verification Checklist
Run every check before submitting changes:
```bash
bun install --frozen-lockfile
bun run lint
bun run lint:rules
bun run build
bun run build:server
bun run test
```
Update `CHANGELOG.md` and relevant `.md` documentation files whenever schemas, routes, or security controls change.
