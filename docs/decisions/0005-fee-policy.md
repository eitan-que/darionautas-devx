# 0005 · 1 % fee, 1.5 ADA floor, paid by the payer

**Status:** Provisional · **Owner:** Guido

## Context
COBRO charges for each settled payment. On chain the fee is a field of the
intent datum; the validator only checks that it is paid to the treasury.

## Decision
Fee = max(1 % of the amount rounded up, 1.5 ADA), added on top of the amount
and paid by the payer (`frontend/src/domain/fees.ts`). The floor equals the
minimum ADA a treasury output needs, so the fee output is always valid.

## Justification
The freelancer receives exactly what they asked for. The payer sees amount,
fee and total before signing.

## Consequences
- The backend refuses to register an intent whose datum fee is below this
  (someone could create an intent with fee 0 directly on chain; COBRO will not
  list or show a checkout for it).
- The percentage is a placeholder, not a market-tested price. Revisit before
  any mainnet use (ROADMAP, Later). The pitch (ROADMAP P0-4) compares it with
  current costs of being paid from abroad.
