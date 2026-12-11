# COBRO

**One link. Any way to get paid.**

COBRO is a payment-link service for freelancers who bill clients abroad. The
freelancer creates a link with an amount, a description and a deadline; the
client opens it and pays. How the freelancer gets paid (crypto or fiat) is chosen
per link, not as an account setting.

Today the crypto path works end to end on Cardano: the link is a UTxO guarded by
an Aiken validator, the client pays from any CIP-30 wallet, and the ADA goes
straight to the freelancer's address in the same transaction. Card and bank
payments are designed (adapter interface, idempotent webhook ingestion) but no
provider is integrated, and the product says so.

COBRO is an independent hackathon project, not affiliated with the Cardano
Foundation or IOG. It runs on the preprod testnet with test ADA.

## Team

| Name | Role | Owns |
| --- | --- | --- |
| Guido | Product & Architecture Lead | `docs/`, `spec/`, decisions |
| Eitan | Frontend Lead | `frontend/src/app`, `frontend/src/components` |
| Lucas | Smart Contract Engineer | `on-chain/`, `off-chain/` |
| Jose | Backend & Integrations Lead | `frontend/src/server`, `frontend/src/app/api` |

Each module has one owner; anyone reviews. See [docs/TEAM.md](docs/TEAM.md).

## Status

Status words used throughout the docs: **Implemented** (code exists),
**Tested locally** (automated tests pass on a developer machine), **Tested on
devnet**, **Deployed on preprod**, **Pending credentials**, **Pending external
integration**.

| Feature | Status |
| --- | --- |
| `payment_intent` validator: create, pay, cancel, pause via contracts-library Settings | Implemented · Tested locally (51 Aiken tests) |
| Off-chain builders (create, pay, cancel) evaluated against the real scripts | Implemented · Tested locally (offline script evaluation) |
| Same flow on a Yaci devnet (create → pay → double pay rejected → cancel → pause) | Implemented · **Not yet run**: Yaci DevKit does not run on Windows; runs in CI (`devnet` job) on Linux · [P0-3](docs/ROADMAP.md#p0-3-devnet-end-to-end-tests-that-actually-run) |
| Deployment to preprod (Settings + script address + policy id) | **Pending credentials** (funded preprod wallet, Demeter or Blockfrost key) · [P0-1](docs/ROADMAP.md#p0-1-deploy-to-preprod) |
| Web app: landing, create link, checkout, receipt, dashboard | Implemented · built and served locally; screens checked at desktop width; wallet flow **not yet exercised with a real wallet** (needs preprod deployment) · [P0-5](docs/ROADMAP.md#p0-5-end-to-end-run-with-real-wallets-on-preprod) |
| Backend: intent registration with wallet signature, on-chain payment verification, state machine, reconciliation | Implemented · Tested locally (service tests on in-memory PostgreSQL with a fake chain) |
| Cancel a link from the web app | Not implemented (CLI only: `just -f off-chain/Justfile cancel <id>`) · [P0-2](docs/ROADMAP.md#p0-2-cancel-from-the-dashboard) |
| Fiat (card, bank transfer) | **Pending external integration**: interface and idempotent webhook ingestion implemented and tested with a fixture provider; no real provider · [Later](docs/ROADMAP.md#later) |
| Pitch and business model ([docs/pitch](docs/pitch/README.md)) | **Draft**: deck and PDF done; third-party fees cited with source and date, still to be confirmed on the live pages · [P0-4](docs/ROADMAP.md#p0-4-pitch-and-business-model) |
| Fiat reference prices (USD/EUR) | Not implemented ([ADR 0004](docs/decisions/0004-crypto-amounts-and-fx.md)) · stablecoin links [P1-9](docs/ROADMAP.md#p1-9-stablecoin-links), oracle pricing [P2-7](docs/ROADMAP.md#p2-7-usd-priced-links-with-an-on-chain-oracle) |

## Roadmap

Planned work, with an owner and an estimate per item, is in
[docs/ROADMAP.md](docs/ROADMAP.md). Before the submission (P0): deploy to
preprod, cancel from the dashboard, devnet tests running in CI, the pitch, and
a full run with real wallets.

## Deployments

| Network | Payment intent script address | Policy id | Settings | Status |
| --- | --- | --- | --- | --- |
| preprod | – | – | – | Pending credentials |

When deployed, the values come from `deployments/preprod.json`, written by
`settings-init`.

## Quick start

Requirements: [just](https://just.systems), [Aiken](https://aiken-lang.org)
v1.1.24, Node.js 22.

```bash
just install
just build      # on-chain (writes blueprint/plutus.json), off-chain, frontend
just test       # Aiken tests, off-chain tests, frontend tests, devnet smoke test
just lint
just typecheck
just format-check
```

`just test` needs no credentials and no network. Without Yaci DevKit installed
the devnet step skips and says so.

## Run against preprod

1. Get a Blockfrost-compatible key for preprod: a [Demeter](https://demeter.run)
   Blockfrost port key or a [Blockfrost](https://blockfrost.io) project id.
   Koios is not supported ([ADR 0003](docs/decisions/0003-chain-provider.md)).
2. `cp frontend/.env.example frontend/.env.local` and set `DEMETER_API_KEY` or
   `BLOCKFROST_PROJECT_ID`.
3. The contracts must be deployed on preprod: `deployments/preprod.json` must
   exist (see below).
4. `just frontend` and open http://localhost:3000. Use a CIP-30 wallet (Eternl,
   Lace, …) switched to preprod, funded from the
   [preprod faucet](https://docs.cardano.org/cardano-testnets/tools/faucet).

Without a deployment record the app still runs and shows that crypto links are
not live on that network.

## Deploy to preprod

Needs a funded preprod test wallet (never a mainnet one).

```bash
cp off-chain/.env.example off-chain/.env.local   # set MNEMONIC and DEMETER_API_KEY
just -f off-chain/Justfile settings-init          # launches Settings, writes deployments/preprod.json
just -f off-chain/Justfile dev                    # prints network, policy id, script address
```

Commit `deployments/preprod.json` (public data) and fill in the table above.
Other CLI commands: `create`, `pay`, `cancel`, `pause`, `unpause`
(`just -f off-chain/Justfile --list`).

## Local devnet (Linux / macOS)

```bash
npm install -g @bloxbean/yaci-devkit
just test-integration          # devnet up → smoke test → off-chain e2e → devnet down
just -f devnet/Justfile dev    # persistent devnet; writes INDEXER_URL to .env
```

## Repository

```
on-chain/      Aiken validator payment_intent (+ contracts-library Settings)
off-chain/     MeshJS builders, deploy CLI; also the library the app uses
frontend/      Next.js app: UI + HTTP API, PostgreSQL via Drizzle (PGlite locally)
devnet/        Yaci DevKit lifecycle for integration tests
blueprint/     CIP-57 blueprint (build output)
deployments/   Public deployment records per network
spec/          Protocol specification
docs/          Product, roadmap, architecture, decisions, API, integrations, design
```

Start with [ARCHITECTURE.md](ARCHITECTURE.md), [STACK.md](STACK.md),
[spec/payment-intent.md](spec/payment-intent.md) and
[CONTRIBUTING.md](CONTRIBUTING.md). Security: [SECURITY.md](SECURITY.md).

Scaffolded with [cardano-init](https://github.com/input-output-hk/cardano-init)
(first commit) and built on
[contracts-library](https://github.com/input-output-hk/contracts-library).
