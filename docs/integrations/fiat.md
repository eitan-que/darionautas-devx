# Fiat integrations

**Status: no fiat provider is integrated.** COBRO shows card and bank transfer
as "not available yet". Nothing in the product simulates a fiat payment.

## What exists
- `frontend/src/server/providers/fiat-adapter.ts`: the `FiatProviderAdapter`
  interface every provider implements: `capabilities()`,
  `createCheckoutSession()`, `getPaymentStatus()` (pull, for reconciliation),
  `verifyWebhook()` (signature check on the raw body; throws
  `WebhookSignatureError`).
- `frontend/src/server/providers/ingest.ts`: `ingestProviderEvent()`, which
  applies a verified event exactly once per (provider, event id) and drives the
  same state machine as crypto. Tested with a fictional provider named
  `fixture-pay`, used only in tests.

Choosing and integrating the first provider is on the roadmap
([Later](../ROADMAP.md#later)).

## Requirements before adding a provider
1. A provider licensed for the payer and payout corridors (e.g. card collection
   in the US/EU, payout to Argentina), chosen by Guido and Jose.
2. Its official API documentation and a sandbox account.
3. Sandbox credentials in `frontend/.env.local` only, never in the repo.
4. A webhook route `app/api/webhooks/<provider>/route.ts` that reads the raw
   body, calls `verifyWebhook`, then `ingestProviderEvent`, and always answers
   2xx for duplicates.
5. Tests with the provider's real sample payloads and signatures.

## Rules
- Never confirm from a return URL or query parameter.
- Never trust an amount sent by the browser: the amount is the intent's.
- Bank details are entered at the provider, never stored by COBRO and never
  on chain.
