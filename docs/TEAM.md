# Team

| Person | Role | Owns (approves changes) | Typical work |
| --- | --- | --- | --- |
| Guido | Product & Architecture Lead | `docs/`, `spec/`, `README.md`, `ARCHITECTURE.md` | Scope, decisions (ADRs), fee and FX policy, provider choice |
| Eitan | Frontend Lead | `frontend/src/app` (pages), `frontend/src/components`, `frontend/src/app/globals.css` | Screens, design system, wallet UX, accessibility |
| Lucas | Smart Contract Engineer | `on-chain/`, `off-chain/`, `deployments/`, `devnet/` | Validators, tests, tx builders, deployments |
| Jose | Backend & Integrations Lead | `frontend/src/server`, `frontend/src/app/api`, `frontend/drizzle` | API, database, payment verification, fiat providers |

Shared: `frontend/src/domain` (Jose and Eitan), root `Justfile` and CI
(Lucas). Anyone can review anything; the owner has the final approval.

Current assignments, by priority: [ROADMAP.md](ROADMAP.md#work-by-owner).
