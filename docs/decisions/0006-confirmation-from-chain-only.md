# 0006 · Payments are confirmed from the chain or signed webhooks only

**Status:** Accepted · **Owner:** Jose

## Context
After paying, the payer's browser knows a transaction hash and may land on a
success page. Neither proves that money moved.

## Decision
- A crypto intent becomes `succeeded` only when the server reads, from the chain
  provider, a transaction that spends the stored intent UTxO and pays the
  recipient (and treasury) outputs tagged with the intent id
  (`server/intents/settlement.ts`).
- The client's `POST /payments {txHash}` is a hint that moves the intent to
  `processing`; it is verified like anything else.
- Fiat payments will be confirmed only by provider webhooks whose signature
  verifies, processed once per (provider, event id), or by pulling the status
  from the provider.
- URL parameters and return pages are never evidence.

## Consequences
Confirmation takes one or more blocks (~20 s each). Pages poll while
`processing`. Reconciliation also catches payments nobody reported (the server
checks whether the intent UTxO was spent).
