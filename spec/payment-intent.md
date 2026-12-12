# Payment Intent protocol (crypto settlement)

Status: implemented in `on-chain/validators/payment_intent.ak` and
`on-chain/lib/cobro/`; unit-tested with `aiken check`; transactions built
in `off-chain/src/contract.ts`. Not yet deployed to preprod (see the README's
deployment table).

This protocol covers only the **crypto** half of COBRO. Fiat payments are
processed by external providers and confirmed by authenticated webhooks; they
never touch these validators (see `ARCHITECTURE.md`).

## Goal

A freelancer publishes a request to be paid *X units of asset A to address R
before time T*. Anyone can settle it **once**, by paying exactly those terms.
The freelancer can withdraw it while unpaid. COBRO collects an optional fee in
the same asset. Nothing private is stored on chain.

## Actors

| Actor | Role |
| --- | --- |
| Owner | Creates the intent and may cancel it. Usually the freelancer. A key or a script credential (contracts-library `authorization`). |
| Recipient | Address that receives the payment. Fixed at creation. |
| Payer | Whoever settles the intent: the freelancer's client. Needs no relation to COBRO. |
| Operator | COBRO. Owns the contracts-library **Settings** instance that can pause the protocol, and the treasury address. |

## Assets

- **Intent NFT**: minted by `payment_intent` (policy id = script hash), asset
  name = `intent_id`. Exactly one exists per open intent. It proves that the
  UTxO holding it was created through the minting rules.
- **Settings NFT**: from contracts-library, identifies the Settings UTxO read
  as a reference input.
- **Payment asset**: ADA, or a native token given by policy id + asset name.

## Validator `payment_intent`

One Plutus V3 script with a `mint` and a `spend` handler.

### Parameters

| Parameter | Type | Meaning |
| --- | --- | --- |
| `settings_policy` | `PolicyId` | Settings NFT policy (contracts-library `settings_typed`). |
| `settings_token_name` | `AssetName` | Settings NFT name. |
| `treasury` | `Address` | Where COBRO fees must go. |

Parameters are fixed per deployment. A change of treasury or Settings
instance means a new script hash, policy id and address.

### Datum `PaymentIntentDatum` (inline, public)

| Field | Type | Rule |
| --- | --- | --- |
| `intent_id` | `ByteArray` | `blake2b_256(seed.tx_id ++ seed.index as 2 bytes BE)`. |
| `owner` | `Credential` | May cancel. |
| `recipient` | `Address` | Receives the payment. |
| `asset_policy`, `asset_name` | bytes | `""`/`""` = ADA; otherwise a 28-byte policy id. |
| `amount` | `Int` | `> 0`, base units of the asset. |
| `fee` | `Int` | `>= 0`, base units of the asset. |
| `deadline` | `Int` | POSIX ms. |

No names, descriptions, emails or bank data are ever written to the datum.
The off-chain database maps `intent_id` to those private details.

### Mint redeemer `IntentMintAction`

**`CreateIntent { seed }`** succeeds only if:

1. The Settings reference input is present and `pause_protocol == False`.
2. The transaction spends `seed`.
3. Exactly one token of this policy is minted, quantity 1, named
   `intent_id_from_seed(seed)`.
4. Exactly one output holds that token. Its payment credential is this
   script, it holds only ADA plus the NFT, and it carries an inline
   `PaymentIntentDatum` whose `intent_id` is the token name.
5. The datum is well formed (see the table above).

**`BurnIntent`** succeeds if this policy's mint field is non-empty and every
quantity is negative. *When* an NFT may be burned is decided by `spend`.

### Spend redeemer `IntentSpendAction`

Common checks: the datum is present, the spent input sits at this script,
and it holds exactly one NFT named `datum.intent_id` under this script's
policy. That rules out UTxOs locked at the address with a copied datum.

**`Pay`** succeeds only if:

1. Settings is present and `pause_protocol == False`.
2. The transaction's validity range ends before `deadline`.
3. The outputs to `recipient` whose inline datum equals `intent_id` together
   hold at least `amount` of the asset, plus the ADA deposit of the spent
   intent UTxO.
4. If `fee > 0`: the outputs to `treasury` tagged with `intent_id` hold at
   least `fee` of the asset.
5. The intent NFT is burned (`-1`).

**`Cancel`** succeeds if `owner` authorizes the transaction (signature for a
key; a withdraw-0 of the script credential for a script, as in
contracts-library `authorization.is_authorized`) and the NFT is burned.
Cancelling does **not** check Settings, so a pause can never lock deposits.

## Transactions

| Transaction | Inputs | Mint | Outputs | Reference inputs | Signers |
| --- | --- | --- | --- | --- | --- |
| Create | seed + owner funds | +1 intent NFT | intent UTxO (deposit + NFT + datum) | Settings | owner wallet |
| Pay | intent UTxO + payer funds | −1 intent NFT | recipient (tagged), treasury (tagged, if fee) | Settings | payer wallet |
| Cancel | intent UTxO + owner funds | −1 intent NFT | change | – | owner key |

## Invariants

1. **Single settlement.** An intent is settled at most once: settling spends
   its UTxO, and the unique NFT is burned in the same transaction.
2. **No contention.** Every intent is its own UTxO; independent payments never
   compete for shared state.
3. **Immutable terms.** Recipient, amount, asset, fee and deadline cannot
   change after creation. Changing terms means cancelling and creating anew.
4. **No double satisfaction.** Settlement outputs are tagged with the
   `intent_id`, so one output cannot pay two intents in the same transaction.
5. **Deposits are recoverable.** Cancel ignores the pause flag.
6. **No external trust.** The validator reads only the transaction. It makes
   no HTTP calls and has no notion of fiat confirmations.

## Known limitations and open questions

- **Expiry is off-chain bookkeeping.** After `deadline` the intent can no
  longer be paid but stays on chain until the owner cancels it. Letting
  anyone reclaim expired intents to the owner is planned (ROADMAP P2-3).
- **Recipient script addresses.** The validator accepts any recipient. Paying
  to a script that cannot spend a `ByteArray` datum would lock funds. The
  off-chain layer should only accept key-based recipient addresses until this
  is decided (owner: Lucas).
- **Fee policy is off-chain.** The validator enforces that the fee in the
  datum is paid, not that it matches COBRO's pricing. The owner's wallet builds
  the Create transaction; the backend refuses to register (so never lists or
  shows a checkout for) an intent whose fee is below COBRO's fee
  (`docs/decisions/0005-fee-policy.md`).
- **FX.** On-chain amounts are in the asset's base units. Quoting a fiat
  reference amount in ADA needs a price source that has not been chosen yet
  (see `docs/decisions/0004-crypto-amounts-and-fx.md`). Stablecoin links
  (ROADMAP P1-9, proposed in `docs/decisions/0008-stablecoin-links.md`) need
  no change to this validator: it already settles any native asset. Oracle
  pricing (ROADMAP P2-7) is planned.
- **contracts-library is pre-release (v0.x, unaudited).** `aiken.toml` pins
  `contracts-library-aiken v0.1.0` as generated by cardano-init 0.6.1, while
  `@contracts-library/meshjs` is `0.2.0`. Bump them together.

## Planned changes

Proposed in [`docs/ROADMAP.md`](../docs/ROADMAP.md); none is implemented. Each
updates this spec, and where noted an ADR, before the validator changes.

| Item | Change to this protocol |
| --- | --- |
| P1-10 Pay several links in one transaction | None expected: invariant 4 already allows it. To be proven with tests. |
| P1-11 CIP-68 receipt token | None to this validator: a separate `payment_receipt` script mints an optional receipt in the Pay transaction ([`payment-receipt.md`](payment-receipt.md), ADR 0009, proposed). Invariant 1 unchanged. |
| P2-3 Reclaim expired links | New spend path after `deadline` that returns the deposit to the owner. |
| P2-4 Native script owners | Owner as a native script credential; Cancel authorization to be verified. |
| P2-7 USD-priced links with an oracle | Amount in USD, ADA required from an oracle price; affects invariants 3 and 6. ADR. |
| P2-8 Installment payments | Separate protocol on contracts-library linear vesting, with its own spec file. |
