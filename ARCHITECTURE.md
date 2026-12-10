# Architecture

## Components

```mermaid
flowchart LR
    subgraph Browser
        UI[Next.js pages<br/>React + Tailwind]
        W[CIP-30 wallet<br/>signs, holds keys]
        TB[cobro-off-chain<br/>MeshJS tx builder]
    end
    subgraph Server["Next.js server (frontend/)"]
        API[Route handlers<br/>/api/intents, /api/chain]
        SVC[Intents service<br/>state machine, reconciliation]
        R[Payment router<br/>capabilities]
        FA[Fiat adapter interface<br/>+ idempotent ingestion]
        DB[(PostgreSQL<br/>PGlite locally)]
        CR[Chain reader]
    end
    subgraph Cardano
        V[payment_intent validator]
        S[contracts-library Settings<br/>pause flag]
    end
    P[Blockfrost-compatible API<br/>Demeter / Blockfrost / Yaci Store]
    FP[Fiat provider<br/>not integrated]

    UI --> TB --> W
    TB -->|reads, submit| API
    UI --> API
    API --> SVC --> DB
    SVC --> CR --> P
    API -->|allowlisted proxy, key added| P
    P --- V
    V -.reference input.-> S
    SVC --> R
    FA -.webhooks.- FP
    FA --> DB
```

| Component | Responsibility | Code |
| --- | --- | --- |
| Validator | Enforces a link's terms: pay the recipient in full before the deadline, pay the fee, burn the NFT; owner may cancel; Settings can pause create/pay. | `on-chain/` |
| Transaction builders | Build create / pay / cancel transactions; parse datums; derive the script address from parameters. Used by the browser and the CLI. | `off-chain/src` |
| Deploy CLI | Launch Settings, write the deployment record, pause/unpause, manual create/pay/cancel. | `off-chain/src/cli.ts` |
| Web UI | Landing, create link, checkout, receipt, dashboard; wallet connection. | `frontend/src/app`, `frontend/src/components` |
| HTTP API | Register intents, list, read, report payments, chain proxy. | `frontend/src/app/api` |
| Intents service | Verify ownership and terms against the chain, apply the state machine, reconcile with the chain and the clock. | `frontend/src/server/intents` |
| Payment router | Which methods a payer can use, with fees and totals. | `frontend/src/domain/payment-router.ts` |
| Fiat adapters | Interface and idempotent event ingestion; no provider yet. | `frontend/src/server/providers` |

## Data flow: a crypto payment link

```mermaid
sequenceDiagram
    actor F as Freelancer (wallet)
    actor C as Client (wallet)
    participant App as COBRO app
    participant API as COBRO API
    participant Chain as Cardano (preprod)

    F->>App: amount, description, expiry
    App->>Chain: Create tx (mint NFT, lock datum), signed by F
    App->>F: signData(registration message)
    App->>API: POST /api/intents {intentId, description, signature}
    API->>Chain: find intent UTxO + datum (retry until included)
    API-->>App: 201 open
    F-->>C: shares /pay/<intentId>
    C->>App: opens checkout (amount, fee, total from the API)
    App->>Chain: Pay tx (recipient + treasury tagged, NFT burned), signed by C
    App->>API: POST /payments {txHash}  (hint)
    API-->>App: 202 processing
    App->>API: GET receipt (polls)
    API->>Chain: tx spends intent UTxO and pays tagged outputs?
    API-->>App: succeeded + tx hash
```

## Trust boundaries

| Boundary | What is trusted | What is not |
| --- | --- | --- |
| Validator ↔ transaction | Only the transaction's contents and the Settings reference input. | Anything off chain. |
| Browser → API | Nothing by itself. Registration needs a wallet signature; terms are read from the chain. | Amounts, recipients, tx hashes, status claims, URL parameters. |
| API → chain provider | Confirmed chain data from the configured provider. | Unconfirmed claims. A malicious provider could lie: run your own Yaci Store / provider for production. |
| Provider → API (fiat, future) | Webhooks whose signature verifies, once per event id. | Return URLs, unsigned callbacks. |
| Keys | Wallet keys stay in the wallet; provider keys stay on the server. | – |

## Concurrency and idempotency

- On chain: one UTxO per intent, so there is no shared state; a second payment
  fails because the UTxO and NFT are gone.
- Database: status changes are compare-and-set on `version`; attempts are
  unique per (provider, reference); webhook events unique per (provider, id).
  See `docs/architecture/payment-states.md`.

More: [data model](docs/architecture/data-model.md),
[router](docs/architecture/payment-router.md), [API](docs/api/README.md),
[decisions](docs/decisions/README.md), [spec](spec/payment-intent.md).
