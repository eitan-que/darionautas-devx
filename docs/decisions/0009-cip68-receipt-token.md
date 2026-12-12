# 0009 · CIP-68 receipt token, minted by a separate script in the Pay transaction

**Status:** Proposed (review: Lucas) · **Owners:** Guido, Lucas

For [ROADMAP P1-11](../ROADMAP.md#p1-11-cip-68-receipt-token). Specification:
[`spec/payment-receipt.md`](../../spec/payment-receipt.md).

## Context
A payer who settles a link today gets a transaction hash and a receipt page on
COBRO's site. A [CIP-68](https://cips.cardano.org/cip/CIP-68) NFT in their
wallet is a receipt that does not depend on COBRO staying online: wallets such
as Eternl and Lace show it, and its metadata points to terms on chain.
CIP-68 pairs a user token (label 222, asset name prefix `000de140`) with a
reference NFT (label 100, prefix `000643b0`) under the same policy and name;
the reference NFT's output carries the metadata as an inline datum
`Constr 0 [metadata, version, extra]`
([CIP-68](https://github.com/cardano-foundation/CIPs/blob/master/CIP-0068/README.md),
read 2026-12-12).

The roadmap left four questions open: where the reference token lives, who
pays its minimum ADA, how this interacts with the burn that guarantees single
settlement (spec invariant 1), and what metadata is allowed.

## Alternatives

**Which script mints the receipt**
1. *Extend `payment_intent`.* Pay would also mint the pair. Its burn rule
   ("every quantity negative") and Pay rules change: a new script hash, a new
   address and policy id, a redeploy, and every open intent stays on the old
   script.
2. **A separate `payment_receipt` script**, parameterised by the intent policy,
   that may mint only in a transaction that spends an intent with `Pay`.
   `payment_intent` is untouched.

**Where the reference NFT lives**
1. *An always-fail script.* Simple, but its minimum ADA is locked forever.
2. *COBRO's operator address.* COBRO could change or destroy any receipt's
   metadata: a trust point the product promises not to have.
3. **`payment_receipt`'s own address, spendable only by burning the pair.**
   Metadata cannot change; the holder can recover the ADA by burning.

**Who pays the minimum ADA**
1. *The intent's deposit (paid by the owner at creation).* Today it returns to
   the recipient in Pay; using it changes `payment_intent`'s Pay rule
   (alternative 1 above).
2. *COBRO's fee.* The fee goes to the treasury, a validator parameter;
   splitting it also changes `payment_intent`.
3. **The payer, opting in at checkout**, with the amount shown. It is
   recoverable by burning, so it works like a deposit.

**Metadata**
1. *Free-form, written by the payer's transaction.* A payer could mint a
   "receipt" claiming any amount.
2. **A canonical datum built from the intent datum and checked for equality**
   by the minting policy: name, image, intent id, asset, amount, fee,
   recipient.

## Decision
The bolded options. In short:
- A new multi-validator `payment_receipt(intent_policy, image)`: the mint
  handler issues a pair only for an intent spent with `Pay` in the same
  transaction, and only with the canonical reference datum; the spend handler
  releases a reference UTxO only when its NFT is burned.
- Asset names: label prefix ++ the first 28 bytes of `intent_id`.
- Reference NFT at the script's own address; user NFT to an address the payer
  chooses (their wallet by default).
- The receipt is optional and the payer pays its minimum ADA, shown in the
  checkout before they opt in.
- CIP-68 datum version 1; metadata limited to values already public in the
  intent datum. `image` is a deployment parameter, the same for all receipts,
  preferably a small `data:` SVG so no COBRO server is needed to display it.

## Justification
Single settlement comes from `payment_intent` burning its NFT in Pay; the
receipt policy reuses that guarantee instead of re-implementing it, so the
answer to the roadmap's invariant question is that invariant 1 is unchanged
and implies "at most one receipt per intent". Leaving `payment_intent`
untouched also means no new intent address and no migration, which matters
because P0-1 (the first preprod deployment) is still pending. Equality with a
canonical datum is cheap on chain and makes the metadata impossible to
falsify.

## Consequences
- **Spec.** New document `spec/payment-receipt.md`; `spec/payment-intent.md`
  references it and its invariants are unchanged.
- **Deployment record.** `deployments/<network>.json` gains the receipt policy
  id and script address (interface change: `DeploymentRecord` in
  `off-chain/src/node.ts` with `frontend/src/server/deployment.ts`). Deploying
  it needs no new Settings and no change to existing intents.
- **Cost to the payer.** Two extra outputs' minimum ADA (reference UTxO with
  datum, user NFT) plus higher execution fees, recoverable except the network
  fee. To be measured on devnet and shown in the checkout and in
  [the pitch](../pitch/README.md).
- **Confirmation does not change.** A payment is confirmed from the Pay rules
  (ADR 0006), with or without a receipt; the backend may show the receipt but
  never requires it.
- **Transferable.** The receipt shows an intent was paid, not by whom. The
  docs and the receipt page say so.
- **Several links in one transaction (P1-10).** The rules are per pair, so one
  transaction can pay several intents and mint one receipt for each.
- **Work, by owner:**
  - Lucas: `payment_receipt` in `on-chain/` (rules as pure functions in
    `lib/cobro/receipt.ak`; a passing and a failing test for every rule,
    including: mint with Cancel, mint without a burn, altered amount in the
    metadata, unpaired tokens, second receipt for the same intent, spend
    without burn); off-chain builder option on `payIntent` and a
    `burnReceipt` builder; deployment record fields; devnet test.
  - Jose: expose the receipt's asset id on the intent read once minted (from
    chain data).
  - Eitan: opt-in checkbox with the extra ADA in the checkout; receipt page
    links the token in an explorer.
- **Open, for Lucas to settle while implementing:** the exact `image` value
  and its size, and the measured minimum ADA of both outputs, recorded in the
  spec.
