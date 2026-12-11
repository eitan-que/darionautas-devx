# 0004 · Crypto links priced in ADA; FX deferred

**Status:** Accepted · **Owner:** Guido

## Context
Freelancers think in USD or EUR. A crypto link must lock an exact amount in the
asset's base units on chain.

## Alternatives
1. Price in fiat and convert at creation with a price feed.
2. Price in fiat and convert at payment time (the on-chain amount would have to
   change, or an oracle would be needed in the validator).
3. **Price crypto links in ADA for now; show no fiat equivalent until a price
   source is chosen.**
4. Stablecoins (USDM, USDA, iUSD). The validator already supports any native
   asset; the off-chain flow and UI only offer ADA today.

## Decision
Option 3 for the MVP. The "reference currency" of a crypto link is ADA.

## Justification
No price source has been chosen, and inventing a rate would be fake data. A
fixed ADA amount is exactly what the validator enforces.

## Consequences
- The UI says "Priced in ADA. Fiat reference prices come later."
- **Pending (owner Guido):** pick a price source and decide between option 1
  and stablecoin links (option 4), which avoid FX risk for the freelancer.
  Tracked as ROADMAP P1-9 (stablecoin links) and P2-7 (oracle pricing,
  option 2).
