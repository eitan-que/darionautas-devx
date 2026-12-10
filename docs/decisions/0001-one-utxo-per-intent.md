# 0001 · One UTxO and one NFT per payment intent

**Status:** Accepted · **Owner:** Lucas

## Context
A crypto payment link must hold terms (recipient, amount, deadline) that the
payer cannot alter and that settle exactly once.

## Problem
Where do those terms live on chain, and how is double payment prevented
without a shared state that every payment contends for?

## Alternatives
1. **A global registry UTxO** listing open intents. Every create and pay spends
   it: one transaction per block, and a single point of failure.
2. **Plain script UTxO with a datum, no token.** Anyone can create a UTxO with a
   forged datum at the script address; off-chain code cannot tell real from fake.
3. **One UTxO per intent, authenticated by a one-shot NFT minted by the same
   script** (policy id = script hash).

## Decision
Option 3. The `payment_intent` multi-validator mints one NFT whose name is
`blake2b_256(seed tx id ‖ seed index)`, locks it with the datum, and burns it
when the intent is paid or cancelled. Settlement outputs carry the intent id as
inline datum.

## Justification
No contention between unrelated payments (eUTxO-native). The NFT makes forged
datums worthless: off-chain code and the backend only trust UTxOs holding it.
Burning in the settling transaction makes a second settlement impossible. The
tag on settlement outputs prevents double satisfaction when one transaction
spends several intents.

## Consequences
- Each intent needs a min-ADA deposit (≈2 ADA) from the owner; it returns to
  the recipient on payment and to the owner on cancel.
- Expired intents stay on chain until cancelled (spec, "Known limitations").
- See `spec/payment-intent.md` for the full rules and invariants.
