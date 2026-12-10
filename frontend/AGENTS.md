<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## COBRO frontend + API (owners: Eitan for UI, Jose for `src/server`)

Adds to the root `AGENTS.md`.

- `src/domain`: pure logic shared by server and browser (money, fees, state
  machine, router, API schemas). No I/O. Unit tested.
- `src/server`: server-only (`import "server-only"`): env, DB, chain reader,
  intents service, provider adapters. Route handlers in `src/app/api` stay thin:
  parse with zod, call the service, `errorResponse` on failure.
- `src/components`: UI. Tokens from `src/app/globals.css` only, no raw hex.
  Every async view has loading, empty and error states (`docs/design/README.md`).
- Runtime data in pages goes inside `<Suspense>` (Cache Components are on).
- Database changes: edit `src/server/db/schema.ts`, then
  `npx drizzle-kit generate --name <change>` and commit the migration.
- Tests: `npm test` (domain + service on in-memory PGlite with a fake chain).
  No test may call the network.
