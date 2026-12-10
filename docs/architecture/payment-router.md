# Payment router

`frontend/src/domain/payment-router.ts` chooses which payment methods a payer
sees for an intent. It is pure: inputs in, sorted options out.

- **Inputs:** the intent's destination (a Cardano address and asset, or a bank
  account with currency and country) and amount; the payer's country if known;
  the registry of provider capabilities.
- **A capability** declares: provider and method, whether it settles in crypto
  or fiat, which destinations it can settle to, which payer countries it
  serves, amount limits, and its fee (fixed + basis points, with a minimum).
- **Output:** every capability that can serve this payment, with fee and total,
  cheapest total first. Unknown payer country matches only capabilities that
  serve any country.

## Registered today
`frontend/src/domain/capabilities.ts`: only `cobro-cardano / cardano_wallet`
(ADA to a Cardano address). Fiat capabilities are added with their adapter,
when a provider is integrated (`docs/integrations/fiat.md`). The router tests
use fictional fixture capabilities, labelled as such.

## Adding a method
1. Implement `FiatProviderAdapter` for the provider (owner: Jose).
2. Export its capabilities from the adapter and add them to `ACTIVE_CAPABILITIES`.
3. Add a webhook route that calls `verifyWebhook` then `ingestProviderEvent`.
4. Tests: router cases for the new limits and countries; ingestion with the
   provider's real sample payloads.
