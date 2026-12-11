# HTTP API

Route handlers under `frontend/src/app/api`. Bodies are JSON; amounts are
base-unit integers as decimal strings. Errors: `{ "error": { "code", "message" } }`.
Schemas: `frontend/src/domain/api.ts`.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/intents` | Register an on-chain intent (owner signature + description). |
| GET | `/api/intents?owner=<key hash>` | An owner's intents and totals. |
| GET | `/api/intents/:id` | One intent, reconciled with the chain. |
| POST | `/api/intents/:id/payments` | Report a submitted payment transaction (hint only). |
| GET | `/api/chain/*` | Allowlisted Blockfrost-compatible reads for the browser. |
| POST | `/api/chain/tx/submit` | Submit a signed transaction (CBOR body, ≤16 KB). |

## POST /api/intents
```json
{
  "intentId": "<64 hex>",
  "description": "Logo redesign, invoice 0042",
  "ownerAddress": "addr_test1…",
  "signature": { "signature": "<COSE_Sign1 hex>", "key": "<COSE_Key hex>" }
}
```
The signature is CIP-30 `signData` over `registrationMessage(intentId,
description)` (`domain/registration.ts`). The server checks it, finds the
intent UTxO (with its NFT) at the script address, and requires the datum owner
to be the signer's key, the asset ADA, the fee ≥ COBRO's fee and the deadline in
the future. Terms come from the chain, never from the body.

| Status | Code | Meaning |
| --- | --- | --- |
| 201 | – | Registered (or already registered: same response). |
| 400 | `invalid_request`, `invalid_json` | Body fails validation. |
| 401 | `bad_signature` | Signature does not verify. |
| 403 | `not_owner` | Signer is not the datum owner. |
| 409 | `not_on_chain_yet` | Intent not visible yet; retry after a block. |
| 422 | `fee_too_low`, `expired`, `unsupported_asset`, `datum_mismatch` | Terms refused. |
| 503 | `not_deployed`, `no_chain_provider` | Server not configured for crypto. |

## POST /api/intents/:id/payments
`{ "txHash": "<64 hex>" }` → 202 with the intent. The intent moves to
`processing` until the transaction is verified on chain (see
`docs/architecture/payment-states.md`).

## Authentication
None beyond signatures: registration is authenticated by the wallet signature;
reads are public by intent id (a link is meant to be shared). The owner list is
public by key hash, which is public chain data anyway; it reveals
descriptions, so **before production** it needs a signed session (planned:
[ROADMAP P1-4](../ROADMAP.md#p1-4-owner-sessions-for-the-dashboard)). Rate
limits are planned as
[ROADMAP P1-1](../ROADMAP.md#p1-1-rate-limiting).
