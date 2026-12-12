# Payment receipt (CIP-68 receipt token)

Status: **proposed, not implemented.** Decision:
[ADR 0009](../docs/decisions/0009-cip68-receipt-token.md). ROADMAP
[P1-11](../docs/ROADMAP.md#p1-11-cip-68-receipt-token).

## Goal

When a payer settles an intent, they can receive a
[CIP-68](https://cips.cardano.org/cip/CIP-68) NFT that wallets display: a
receipt that lives in their wallet and points to terms anyone can check on
chain. The receipt is optional, issued at most once per intent, carries only
data already public in the intent datum, and every ADA it locks can be
recovered by burning it.

This protocol does **not** change `payment_intent`
([`payment-intent.md`](payment-intent.md)): its rules, script hash, address
and invariants stay as they are. Receipts are minted by a separate script that
only allows minting inside a transaction that pays an intent.

## Actors

| Actor | Role |
| --- | --- |
| Payer | Pays an intent and chooses whether to mint its receipt. Pays the receipt's minimum ADA. |
| Holder | Whoever holds the user token. May burn the receipt and recover the ADA of both tokens. |
| Operator | COBRO. Deploys the script with its parameters; has no power over issued receipts. |

## Assets

All minted by `payment_receipt` (policy id = its script hash). For an intent
with id `intent_id` (32 bytes), let `suffix = take(intent_id, 28)`: CIP-67
labels take 4 bytes and an asset name has at most 32.

| Token | Asset name | Lives at | Purpose |
| --- | --- | --- | --- |
| Reference NFT, label 100 | `000643b0 ++ suffix` | the `payment_receipt` script address, with the CIP-68 datum | Holds the metadata wallets read. |
| User NFT, label 222 | `000de140 ++ suffix` | anywhere; minted to the payer's chosen address | The receipt the holder sees in their wallet. |

## Validator `payment_receipt`

One Plutus V3 script with a `mint` and a `spend` handler.

### Parameters

| Parameter | Type | Meaning |
| --- | --- | --- |
| `intent_policy` | `PolicyId` | Script hash of the deployed `payment_intent`. |
| `image` | `ByteArray` | UTF-8 URI of the receipt image, the same for every receipt. |

### Reference datum (inline, public, CIP-68)

`Constr 0 [metadata, version, extra]` with `version = 1`, `extra = Void`
(`Constr 0 []`) and `metadata` the map below, keys and text values as UTF-8
bytes. Every value is copied from the paid intent's datum or the parameters.

| Key | Value |
| --- | --- |
| `name` | `"COBRO receipt"` |
| `image` | the `image` parameter |
| `intent_id` | `datum.intent_id` (32 bytes) |
| `asset` | `datum.asset_policy ++ datum.asset_name` (empty for ADA) |
| `amount` | `datum.amount` (integer, base units) |
| `fee` | `datum.fee` (integer, base units) |
| `recipient` | `datum.recipient` (address as Plutus data) |

No description, name, email or anything from COBRO's database is ever written
here.

### Mint redeemer `ReceiptMintAction`

**`MintReceipts`** succeeds only if, for this policy's mint field:

1. It is non-empty and every entry has quantity `+1`.
2. Entries come in pairs: for every `suffix` minted, exactly
   `000643b0 ++ suffix` and `000de140 ++ suffix` are minted, nothing else.
3. For every pair there is an input that sits at a script address whose
   payment credential is `intent_policy`, holds the intent NFT
   `(intent_policy, intent_id)` with `take(intent_id, 28) == suffix`, and
   carries an inline `PaymentIntentDatum`.
4. That input is spent with the `Pay` redeemer (read from the transaction's
   redeemers). Cancel also burns the intent NFT, so a burn alone is not
   enough.
5. Exactly one output holds the reference NFT. Its payment credential is this
   script, it holds only ADA plus that token, and its inline datum equals the
   canonical reference datum above, built from that intent's datum.

The user NFT's destination is not checked.

**`BurnReceipts`** succeeds only if every entry of this policy's mint field
has quantity `−1` and they come in pairs as in rule 2.

### Spend redeemer

A UTxO at this script may be spent only if the transaction burns the
reference NFT it holds (`−1`). The spend handler fails on any UTxO holding no
reference NFT of this policy, so nothing else can be locked here usefully.

## Transactions

| Transaction | Inputs | Mint | Outputs | Signers |
| --- | --- | --- | --- | --- |
| Pay with receipt | as in `payment-intent.md` Pay | −1 intent NFT; +1 reference NFT, +1 user NFT | as in Pay, plus reference UTxO (min ADA + reference NFT + datum) and user NFT to the payer | payer wallet |
| Burn receipt | reference UTxO + UTxO holding the user NFT | −1 reference NFT, −1 user NFT | change (the freed ADA) | holder |

Pay without a receipt is unchanged and stays valid.

## Invariants

1. **At most one receipt per intent.** A receipt mints only in a transaction
   that spends the intent with `Pay`, which burns the intent NFT
   (`payment-intent.md` invariant 1), and the asset names are derived from the
   intent id.
2. **Receipts prove a payment.** A pair can only exist if its intent was
   settled under `payment_intent`'s Pay rules in the same transaction.
3. **Truthful metadata.** The reference datum equals the one built from the
   paid intent's datum; a payer cannot write other amounts or names.
4. **Nothing private on chain.** Every metadata value was already public in
   the intent datum.
5. **ADA is recoverable.** Burning the pair frees the reference UTxO's ADA,
   and the user NFT's ADA, to the holder.
6. **No effect on intents.** `payment_intent` does not read receipts; paying
   without one, cancelling and pausing behave exactly as before.

## Known limitations

- **The receipt is transferable.** It records that an intent was paid, not who
  paid it. For accounting, the settling transaction hash is the evidence.
- **Name collision.** Two intent ids sharing their first 28 bytes would map
  to the same asset names; minting the second receipt would then fail. With
  blake2b-256 ids this is not a practical concern.
- **The payer pays the minimum ADA** of two extra outputs. The checkout shows
  it, measured when built, before the payer opts in.
- **Burning the user NFT alone is impossible** (pairs only), so a holder who
  wants to discard the receipt must burn both, which also returns the ADA.
