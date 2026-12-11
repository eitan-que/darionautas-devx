# 0008 · Stablecoin links: USDM on mainnet, a labelled test token on preprod

**Status:** Proposed (review: Lucas for on-chain and off-chain, Jose for the
API) · **Owner:** Guido

Resolves option 4 of [ADR 0004](0004-crypto-amounts-and-fx.md) for
[ROADMAP P1-9](../ROADMAP.md#p1-9-stablecoin-links). ADR 0004's decision for ADA
links (no fiat equivalent shown) stays as it is.

## Context
Freelancers invoice in dollars. An ADA link leaves them carrying the ADA price
from the moment the link is created until they sell
([pitch](../pitch/README.md#worked-example-slides-7-and-8)). The validator
already settles any native asset: the datum holds `asset_policy` and
`asset_name`, and Pay checks the recipient and treasury outputs in that asset
([spec](../../spec/payment-intent.md)). What is missing is the choice of token,
and the off-chain, API and UI support, which only accept ADA today
(`unsupported_asset` in the API).

## Problem
Which USD token does a stablecoin link use on each network, how is it priced
and labelled, and what does COBRO charge on it, without inventing data or
depending on a token we cannot verify?

## Alternatives
1. **USDM** (Moneta): fiat-backed USD token on Cardano mainnet, policy
   `c48cbb3d5e57ed56e276bc45f99ab39abe94e6cd7ac39fb402da47ad`, asset name
   `0014df105553444d` (CIP-67 label 333 + `USDM`), 6 decimals
   ([Moneta](https://moneta.global/learn/usdm-core-fundamentals/),
   [Cardanoscan](https://cardanoscan.io/token/c48cbb3d5e57ed56e276bc45f99ab39abe94e6cd7ac39fb402da47ad0014df105553444d),
   read 2026-12-11).
2. **Other USD tokens** (iUSD, DJED, USDA, bridged USDC). Different backing
   models (synthetic, over-collateralised, bridged). Not evaluated in depth for
   the hackathon; nothing in this ADR prevents adding one later.
3. **On preprod: a tUSDM published by a third party.** Several projects cite
   policy `e675b46e4d2242c991a8932a99db3044e80515ae14b4c4ccf6b3f4c9` as
   Moneta's preprod tUSDM, others use different policies, and we found no
   confirmation from the issuer
   ([blazar-hydra PR 90](https://github.com/blazarlabs-io/blazar-hydra/pull/90),
   [credits-gateway](https://github.com/WalkersApp/credits-gateway), read
   2026-12-11). Getting test units also depends on someone else's faucet.
4. **On preprod: a test token minted by COBRO**, labelled
   **tUSD (test token, no value)** everywhere it appears.

## Decision
- **Mainnet: USDM** (option 1). No mainnet deployment is planned during the
  hackathon; this fixes the target so the code is written for it.
- **Preprod and devnet: tUSD** (option 4), 6 decimals like USDM, minted by a
  native-script policy controlled by the operator key. Its label in the UI, the
  receipt, the dashboard and the docs is "tUSD (test token, no value)".
- **The token is configuration, not code.** Each network's accepted assets
  (policy id, asset name, ticker, decimals, label) live in the public
  deployment record `deployments/<network>.json`, next to the script address.
  The frontend and the API read them from there. Switching preprod to the
  issuer's tUSDM, if Moneta confirms one, is a change to that file only.
- **Amounts are base units, end to end**, as for ADA: `bigint` in code,
  decimal strings in JSON; 1.00 tUSD = 1,000,000 base units. The UI shows the
  ticker, never a "$" sign for tUSD.
- **No conversion is shown.** A stablecoin link is priced in its token; COBRO
  does not show an ADA or peso equivalent (ADR 0004 still applies: no price
  source).
- **Fee** (extends [ADR 0005](0005-fee-policy.md), still provisional): 1 % of
  the amount rounded up, minimum 1.00 unit of the token, paid by the client in
  the same token, as the validator requires.

## Justification
USDM is the USD token with a named issuer and published mainnet identity.
On preprod, the demo must not depend on a policy nobody has confirmed or on a
faucet we do not control; a COBRO-minted token is under our control and, with
the label, cannot be mistaken for money. Keeping the asset list in the
deployment record follows the repo's interface contract (golden rules 1 and 3)
and avoids per-network constants in code.

## Consequences
- **No validator change.** Spec invariants are unchanged; the spec's FX note
  points here.
- **Extra ADA in a stablecoin payment.** Every output that carries a token must
  also carry the ledger's minimum ADA. The recipient output gets the intent's
  ADA deposit back, but the treasury fee output needs ADA from the client. The
  checkout must show that ADA as its own line (amount measured when built), and
  the client needs some ADA in their wallet besides the tokens, also for the
  network fee.
- **Work, by owner** (P1-9):
  - Lucas: mint tUSD on preprod and devnet (CLI command), add the asset list to
    the deployment record (`DeploymentRecord` in `off-chain/src/node.ts` with
    `frontend/src/server/deployment.ts`), a validator test and an off-chain
    test paying a token intent.
  - Jose: accept intents in an asset of the deployment record instead of
    refusing every non-ADA asset, apply this fee, verify token settlements in
    `settlement.ts`, add a router capability for the token.
  - Eitan: choose ADA or the token at creation; show amounts with the ticker,
    the label and the extra ADA line.
- **Open:** whether Moneta publishes an official preprod tUSDM. If it does,
  preprod switches by editing its deployment record; this ADR does not need a
  successor for that.
