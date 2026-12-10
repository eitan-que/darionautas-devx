# 0007 · Next.js app is both frontend and backend

**Status:** Accepted · **Owner:** Eitan (frontend), Jose (backend)

## Alternatives
1. Separate API service (e.g. Fastify) plus a Next.js frontend: two deployables,
   CORS, duplicated types.
2. **Next.js Route Handlers as the backend, in the same app.** Domain logic in
   `src/domain` (pure, shared), server-only code in `src/server` (guarded by the
   `server-only` package).

## Decision
Option 2, the simplest thing that satisfies the requirements.

## Consequences
One process to run and deploy. If the backend needs to scale independently or
run background jobs, `src/server` can move into its own service; it has no
dependency on React or Next except the route handlers that call it.
