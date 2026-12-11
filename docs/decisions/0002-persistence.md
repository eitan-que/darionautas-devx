# 0002 · PostgreSQL through Drizzle; PGlite locally

**Status:** Accepted · **Owner:** Jose

## Context
The backend stores what the chain does not: private descriptions, payment
attempts, an audit log, processed webhook ids. It needs transactions, unique
constraints (idempotency) and compare-and-set updates (races).

## Alternatives
1. SQLite. Simple, but a different dialect from the production database.
2. PostgreSQL in Docker for development. Docker is not available on every team
   machine (it is not on the machine this was bootstrapped on).
3. **PostgreSQL schema via Drizzle ORM; PGlite (PostgreSQL compiled to WASM,
   embedded) for development, tests and the demo; managed PostgreSQL in
   production.**
4. Prisma. Heavier (code generation, engine binary) for four tables.

## Decision
Option 3. Schema in `frontend/src/server/db/schema.ts`, SQL migrations generated
by drizzle-kit in `frontend/drizzle/`, applied at startup.

## Justification
Same SQL dialect everywhere, zero external services for `just test` and local
runs, tests use a real PostgreSQL engine in memory instead of mocks. No Redis or
queue: reconciliation is done lazily on reads (see
`docs/architecture/payment-states.md`).

## Consequences
- PGlite is single-process: fine for one server instance, not for horizontal
  scaling. Production needs a managed PostgreSQL and `drizzle-orm/node-postgres`
  in `db/client.ts` (a driver swap, same schema). **Pending:** choose the host
  (tracked as ROADMAP P1-5).
- The demo database lives in `frontend/.data/` (gitignored).
