# Roadmap

Planned work, grouped by priority and ordered by estimated effort within each
group. Every item has one owner, who approves the change
([TEAM.md](TEAM.md)); a second name marks shared work. Estimates are for one
person and include tests and docs ([Definition of done](WORKFLOW.md#definition-of-done)).

Current status of what already exists is in the [README](../README.md#status).
An item moves there when it is done.

| Priority | Meaning |
| --- | --- |
| **P0** | Required for the hackathon submission. |
| **P1** | Highest value per hour once P0 is done. |
| **P2** | Differentiators, if time allows. Several change the validator. |
| **Later** | After the hackathon. |

Items marked **spec change** modify `on-chain/` behaviour: the spec
([`spec/payment-intent.md`](../spec/payment-intent.md)) and, where noted, an
ADR are updated in the same change, before the code.

## P0 · Required

| # | Item | Owner | Effort | Depends on |
| --- | --- | --- | --- | --- |
| P0-1 | [Deploy to preprod](#p0-1-deploy-to-preprod) | Lucas | 1–2 h | Funded preprod wallet, provider key |
| P0-2 | [Cancel from the dashboard](#p0-2-cancel-from-the-dashboard) | Eitan | 2 h | – |
| P0-3 | [Devnet end-to-end tests that actually run](#p0-3-devnet-end-to-end-tests-that-actually-run) | Lucas | 2–4 h | – |
| P0-4 | [Pitch and business model](#p0-4-pitch-and-business-model) | Guido | 3 h | – |
| P0-5 | [End-to-end run with real wallets on preprod](#p0-5-end-to-end-run-with-real-wallets-on-preprod) | Eitan, Lucas | ½ day | P0-1, P0-2 |

### P0-1 Deploy to preprod
Run `settings-init` with a faucet-funded wallet and a free Blockfrost or
Demeter key. **Done when** `deployments/preprod.json` is committed and the
README deployment table shows the script address, policy id and Settings
reference with explorer links.

### P0-2 Cancel from the dashboard
Expose the existing cancel builder (`off-chain/src/contract.ts`) as an owner
action on open and expired links, with confirmation and the resulting tx hash.
**Done when** an owner can cancel without the CLI and the dashboard reflects
the `cancelled` state from chain data
([ADR 0006](decisions/0006-confirmation-from-chain-only.md)).

### P0-3 Devnet end-to-end tests that actually run
The devnet smoke test (create → pay → double pay rejected → cancel → pause)
has never run: Yaci DevKit does not run on Windows. **Done when** the CI
`devnet` job is green on GitHub, the run is linked from the README, and the
README explains how to run it locally on Linux or WSL. The step keeps skipping
with an explicit message where Yaci DevKit is unavailable.

### P0-4 Pitch and business model
A short deck (`docs/pitch/`, PDF plus source) covering problem, product,
demo flow and business model: COBRO's fee
([ADR 0005](decisions/0005-fee-policy.md)) against the real cost of being paid
from abroad today (PayPal, card processors, international wire transfers).
**Done when** every third-party fee quoted cites its public source and date.

**Status:** draft in [`docs/pitch/`](pitch/README.md). Remaining: confirm
each fee on its live page and add COBRO's measured Pay transaction fee once
P0-1 is done.

### P0-5 End-to-end run with real wallets on preprod
Two real browser wallets (Eternl and Lace) running the full flow: create,
share, pay, receipt, attempted double payment rejected, cancel. Fix what
breaks. **Done when** the run is recorded in the README status table with
preprod tx hashes and the wallet versions used.

## P1 · High value per hour

| # | Item | Owner | Effort | Depends on |
| --- | --- | --- | --- | --- |
| P1-1 | [Rate limiting](#p1-1-rate-limiting) | Jose | 1–2 h | – |
| P1-2 | [Invoice reference in transaction metadata](#p1-2-invoice-reference-in-transaction-metadata) | Lucas, Eitan | 1–2 h | – |
| P1-3 | [Printable receipt](#p1-3-printable-receipt) | Eitan | 2 h | – |
| P1-4 | [Owner sessions for the dashboard](#p1-4-owner-sessions-for-the-dashboard) | Jose, Eitan | 2–3 h | – |
| P1-5 | [Hosted deployment](#p1-5-hosted-deployment) | Jose | 2–3 h | P0-1, P1-1, P1-4 |
| P1-6 | [Sharing: QR, messaging and link previews](#p1-6-sharing-qr-messaging-and-link-previews) | Eitan | 2–3 h | – |
| P1-7 | [Public verification page](#p1-7-public-verification-page) | Eitan, Jose | 3 h | P0-1 |
| P1-8 | [Property-based tests for the validator](#p1-8-property-based-tests-for-the-validator) | Lucas | 3–4 h | – |
| P1-9 | [Stablecoin links](#p1-9-stablecoin-links) | Lucas, Eitan | ½ day | ADR (Guido) |
| P1-10 | [Pay several links in one transaction](#p1-10-pay-several-links-in-one-transaction) | Lucas, Eitan | ½ day | – |
| P1-11 | [CIP-68 receipt token](#p1-11-cip-68-receipt-token) | Lucas | ½–1 day | Spec change, ADR (Guido) |

### P1-1 Rate limiting
Per-client limits on `/api/chain` (the provider proxy) and `/api/intents`, so
a single client cannot exhaust the provider quota or flood registrations.
**Done when** limits are configurable, return `429` with `Retry-After`, are
tested, and are documented in [`docs/api/`](api/README.md).

### P1-2 Invoice reference in transaction metadata
Optionally attach the owner's invoice reference to the Pay transaction as
[CIP-20](https://cips.cardano.org/cip/CIP-0020) message metadata (label 674),
so the payment can be matched in any explorer or accounting export.
Metadata is public: the field is opt-in, limited to a short reference, and the
UI warns that it is visible on chain. Names, emails and amounts in fiat are
never written there.

### P1-3 Printable receipt
A printable receipt page (and PDF via the browser) with tx hash, date, asset,
amount, fee, total and a QR code to the explorer, for the freelancer's
accounting. Built from confirmed chain data only.

### P1-4 Owner sessions for the dashboard
`GET /api/intents?owner=` is public today and returns private descriptions
([SECURITY.md](../SECURITY.md#known-gaps-before-any-production-use)). The
owner proves control of their key once with a CIP-30 signed challenge and gets
a short-lived, signed, `httpOnly` session cookie; the owner list requires it.
Public checkout reads by intent id stay public. Jose owns the API; Eitan
updates the dashboard sign-in.

### P1-5 Hosted deployment
A public URL on Vercel with managed PostgreSQL (Supabase). PGlite does not
persist on serverless, so this resolves the hosting item left pending in
[ADR 0002](decisions/0002-persistence.md) with a new ADR, and swaps the driver
in `db/client.ts`. Secrets live in the host's environment settings, never in
the repo. Rate limiting (P1-1) and owner sessions (P1-4) close the known gaps
that [ADR 0003](decisions/0003-chain-provider.md) and
[SECURITY.md](../SECURITY.md) list before any public deployment. **Done when** the URL is in the README and the hosted app runs the
P0-5 flow.

### P1-6 Sharing: QR, messaging and link previews
QR code for each link, share buttons for WhatsApp and Telegram, and an Open
Graph preview image (`next/og`) with amount and title. The preview shows only
what the public checkout already shows.

### P1-7 Public verification page
A page per link that shows its on-chain terms read from the chain, not from
COBRO's database: datum (recipient, asset, amount, fee, deadline), intent NFT,
script hash and the transactions, each linked to an explorer. The payer can
check what they are about to sign without trusting COBRO. Jose provides the
chain read; Eitan owns the page.

### P1-8 Property-based tests for the validator
Fuzz tests (`aiken/fuzz`) on Pay and Cancel: amount short by any value,
recipient or treasury changed, fee unpaid, deadline passed, missing tag, one
output satisfying two intents (double satisfaction), unauthorized cancel.
Each case maps to an invariant in the spec.

### P1-9 Stablecoin links
The validator already accepts any native asset. Offer USD-denominated
stablecoin links: the owner chooses ADA or the stablecoin at creation. Use
USDM if a usable preprod deployment exists; otherwise mint a test token
labelled **tUSD (test token, no value)** everywhere it appears. Guido writes
the ADR that resolves option 4 of
[ADR 0004](decisions/0004-crypto-amounts-and-fx.md): proposed as
[ADR 0008](decisions/0008-stablecoin-links.md) (tUSD on preprod, USDM on
mainnet), with the work split by owner.

### P1-10 Pay several links in one transaction
Settle several intents with one signature. Outputs are tagged with each
`intent_id` (spec invariant 4), so the validator should already allow it.
**Done when** a validator test and a devnet test prove it, including the
double-satisfaction case, and the checkout accepts a list of links.

### P1-11 CIP-68 receipt token
**Spec change.** On Pay, the payer receives a
[CIP-68](https://cips.cardano.org/cip/CIP-0068) receipt token that wallets
such as Eternl and Lace display. Open questions for the ADR: where the
reference token lives, who pays its minimum ADA, and how this interacts with
the burn that guarantees single settlement (invariant 1). Receipt metadata
holds only public data already in the datum.

**Status:** designed in [ADR 0009](decisions/0009-cip68-receipt-token.md)
and [`spec/payment-receipt.md`](../spec/payment-receipt.md), proposed. A
separate `payment_receipt` script mints the receipt only in a Pay
transaction, so `payment_intent` and its invariants do not change and no
redeploy of intents is needed.

## P2 · Differentiators

| # | Item | Owner | Effort | Depends on |
| --- | --- | --- | --- | --- |
| P2-1 | [Checkout in Spanish and English](#p2-1-checkout-in-spanish-and-english) | Eitan | 3–4 h | – |
| P2-2 | [ADA Handle as identity](#p2-2-ada-handle-as-identity) | Eitan, Jose | ½ day | – |
| P2-3 | [Reclaim expired links](#p2-3-reclaim-expired-links) | Lucas | ½ day | Spec change |
| P2-4 | [Native multisig owners](#p2-4-native-multisig-owners) | Lucas | ½ day | Spec change |
| P2-5 | [Payment notifications](#p2-5-payment-notifications) | Jose | ½ day | P1-5 |
| P2-6 | [Embeddable pay button](#p2-6-embeddable-pay-button) | Eitan | ½ day | P1-5 |
| P2-7 | [USD-priced links with an on-chain oracle](#p2-7-usd-priced-links-with-an-on-chain-oracle) | Lucas | 1 day | Spec change, ADR (Guido) |
| P2-8 | [Installment payments with linear vesting](#p2-8-installment-payments-with-linear-vesting) | Lucas, Eitan | 1 day, high risk | Spec, ADR (Guido) |

### P2-1 Checkout in Spanish and English
Language chosen from the payer's browser, with a manual switch. Amounts and
dates formatted per locale.

### P2-2 ADA Handle as identity
The owner may set an [ADA Handle](https://handle.me); the checkout shows
"Payment requested by $handle" instead of a truncated address. The handle is
resolved from chain data at display time and must still resolve to the
intent's recipient, otherwise the checkout falls back to the address.

### P2-3 Reclaim expired links
**Spec change.** After the deadline, anyone may close an intent, returning its
deposit to the owner. Removes the first item of the spec's known limitations.

### P2-4 Native multisig owners
**Spec change.** An agency manages its links with a native script owner (for
example, 2 of 3 keys). To verify: Cancel authorizes script owners through a
withdraw-0 (contracts-library `authorization`), which needs a registered stake
credential; and the spec currently restricts recipients to key addresses.

### P2-5 Payment notifications
Email or Telegram notice to the owner when a payment is confirmed from chain
data. Needs a background worker, which the architecture does not have yet
([ADR 0002](decisions/0002-persistence.md): reconciliation is lazy).

### P2-6 Embeddable pay button
A script or iframe snippet that renders a "Pay with COBRO" button for a link
on the freelancer's own website.

### P2-7 USD-priced links with an on-chain oracle
**Spec change.** A link stores its amount in USD; at payment the validator
reads the ADA/USD price from a [Charli3](https://charli3.io) feed as a
reference input and requires the equivalent ADA. Supersedes option 3 of
[ADR 0004](decisions/0004-crypto-amounts-and-fx.md) and changes invariants 3
(fixed amount) and 6 (no external trust), and the "no oracles" rule in
[`on-chain/AGENTS.md`](../on-chain/AGENTS.md). The ADR must settle: availability
and format of the preprod feed (to verify), maximum price age, rounding, and
how the fee is computed.

### P2-8 Installment payments with linear vesting
The client locks the total; the freelancer claims it over time, using the
contracts-library linear vesting module (already a dependency, not yet used).
Linear vesting releases by time, not by delivery: release per approved
milestone is a different design and stays out of this item.

## Later

1. Integrate a fiat provider for the first corridor behind
   `FiatProviderAdapter` [Guido, Jose].
2. Review the fee before any mainnet use ([ADR 0005](decisions/0005-fee-policy.md)) [Guido].
3. External audit of the validators and of contracts-library before mainnet [Lucas].

## Decisions to record

Items that need a decision before code. Each is a new ADR in
[`docs/decisions/`](decisions/README.md); existing ADRs are superseded, never
edited.

| Decision | For | Owner | Supersedes or resolves |
| --- | --- | --- | --- |
| Production host and database | P1-5 | Jose | Pending item of ADR 0002 |
| Stablecoin links: which token on preprod and mainnet | P1-9 | Guido | Option 4 of ADR 0004 · [ADR 0008](decisions/0008-stablecoin-links.md), proposed |
| CIP-68 receipt token | P1-11 | Guido, Lucas | Spec invariant 1 (single settlement) · [ADR 0009](decisions/0009-cip68-receipt-token.md), proposed: invariant unchanged |
| Reclaim of expired links | P2-3 | Lucas | Spec known limitation (expiry) |
| Native script owners | P2-4 | Lucas | Spec actors (owner credential) |
| USD-priced links with an oracle | P2-7 | Guido, Lucas | ADR 0004, spec invariants 3 and 6 |
| Installment payments | P2-8 | Guido, Lucas | – (new protocol, own spec file) |

## Work by owner

| Owner | P0 | P1 | P2 | Later |
| --- | --- | --- | --- | --- |
| Lucas | P0-1, P0-3, P0-5 (shared) | P1-2, P1-8, P1-9, P1-10, P1-11 | P2-3, P2-4, P2-7, P2-8 | 3 |
| Eitan | P0-2, P0-5 | P1-3, P1-6, P1-7; UI for P1-2, P1-4, P1-9, P1-10 | P2-1, P2-2, P2-6; UI for P2-8 | – |
| Jose | – | P1-1, P1-4, P1-5; chain read for P1-7 | P2-2 (resolution), P2-5 | 1 |
| Guido | P0-4 | ADRs for P1-9, P1-11; reviews the P1-5 ADR | ADRs and spec review for P2-3, P2-4, P2-7, P2-8 | 1, 2 |
