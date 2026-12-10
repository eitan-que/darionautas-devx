//// Validation rules for COBRO crypto Payment Intents.
////
//// One intent = one UTxO at the `payment_intent` script address, holding one
//// intent NFT (minted by the same script) and a `PaymentIntentDatum`. Paying
//// or cancelling spends that UTxO and burns the NFT, so an intent can be
//// settled at most once and independent intents never contend for a shared
//// UTxO. See spec/payment-intent.md.

use aiken/collection/dict
use aiken/collection/list
use aiken/crypto
use aiken/interval
use aiken/primitive/bytearray
use cardano/address.{Address, Script}
use cardano/assets.{Assets, PolicyId}
use cardano/transaction.{InlineDatum, Output, OutputReference, Transaction}
use cobro/types.{PaymentIntentDatum}
use contracts_library/authorization

/// Unique intent id derived from the consumed seed UTxO. A UTxO can be spent
/// only once, so the id (and the NFT named after it) can never repeat.
pub fn intent_id_from_seed(seed: OutputReference) -> ByteArray {
  bytearray.concat(
    seed.transaction_id,
    bytearray.from_int_big_endian(seed.output_index, 2),
  )
    |> crypto.blake2b_256
}

/// The inline datum COBRO requires on every settlement output of an intent.
/// Tagging outputs with the intent id prevents one output from satisfying
/// two intents in the same transaction (double satisfaction).
pub fn settlement_tag(intent_id: ByteArray) -> Data {
  let tag: Data = intent_id
  tag
}

fn is_ada(datum: PaymentIntentDatum) -> Bool {
  datum.asset_policy == #""
}

/// Structural rules a datum must satisfy when an intent is created.
pub fn is_well_formed(datum: PaymentIntentDatum) -> Bool {
  let asset_ok = if is_ada(datum) {
    datum.asset_name == #""
  } else {
    bytearray.length(datum.asset_policy) == 28
  }
  and {
    asset_ok,
    datum.amount > 0,
    datum.fee >= 0,
  }
}

/// Mint rule for `CreateIntent`: exactly one intent NFT is minted, its name is
/// derived from a seed the transaction spends, and it is locked at this
/// script with a well-formed datum that names it. The intent output carries
/// only ADA and the NFT, so nobody can bloat it with unrelated tokens.
pub fn validate_create(
  own_policy: PolicyId,
  seed: OutputReference,
  tx: Transaction,
) -> Bool {
  let intent_id = intent_id_from_seed(seed)
  expect [Pair(minted_name, 1)] = tx.mint
    |> assets.tokens(own_policy)
    |> dict.to_pairs
  expect [intent_output] = list.filter(
    tx.outputs,
    fn(output) { assets.quantity_of(output.value, own_policy, intent_id) > 0 },
  )
  expect InlineDatum(raw_datum) = intent_output.datum
  expect datum: PaymentIntentDatum = raw_datum
  and {
    minted_name == intent_id,
    transaction.find_input(tx.inputs, seed) != None,
    intent_output.address.payment_credential == Script(own_policy),
    list.length(assets.flatten(intent_output.value)) == 2,
    assets.quantity_of(intent_output.value, own_policy, intent_id) == 1,
    datum.intent_id == intent_id,
    is_well_formed(datum),
  }
}

/// Mint rule for `BurnIntent`: this policy only removes tokens. The spend
/// rules decide when an intent may disappear.
pub fn validate_burn(own_policy: PolicyId, tx: Transaction) -> Bool {
  let burned = tx.mint |> assets.tokens(own_policy) |> dict.to_pairs
  and {
    burned != [],
    list.all(burned, fn(Pair(_, quantity)) { quantity < 0 }),
  }
}

/// Whether the transaction burns exactly this intent's NFT.
pub fn burns_intent_nft(
  own_policy: PolicyId,
  intent_id: ByteArray,
  tx: Transaction,
) -> Bool {
  assets.quantity_of(tx.mint, own_policy, intent_id) == -1
}

/// Total value sent to `address` in outputs tagged with `intent_id`.
pub fn tagged_value_to(
  outputs: List<Output>,
  address: Address,
  intent_id: ByteArray,
) -> Assets {
  let tag = InlineDatum(settlement_tag(intent_id))
  list.foldl(
    outputs,
    assets.zero,
    fn(output, total) {
      if output.address == address && output.datum == tag {
        assets.merge(total, output.value)
      } else {
        total
      }
    },
  )
}

/// Spend rule for `Pay`. The recipient receives `amount` of the asset plus
/// the intent UTxO's ADA deposit; the treasury receives `fee`; both outputs
/// are tagged with the intent id; the transaction is valid only before the
/// deadline; and the intent NFT is burned.
pub fn validate_pay(
  datum: PaymentIntentDatum,
  own_policy: PolicyId,
  deposit: Int,
  treasury: Address,
  tx: Transaction,
) -> Bool {
  let to_recipient = tagged_value_to(
    tx.outputs,
    datum.recipient,
    datum.intent_id,
  )
  let recipient_lovelace = assets.lovelace_of(to_recipient)
  let recipient_paid = if is_ada(datum) {
    recipient_lovelace >= datum.amount + deposit
  } else {
    and {
      assets.quantity_of(to_recipient, datum.asset_policy, datum.asset_name) >= datum.amount,
      recipient_lovelace >= deposit,
    }
  }
  let fee_paid = if datum.fee == 0 {
    True
  } else {
    let to_treasury = tagged_value_to(tx.outputs, treasury, datum.intent_id)
    assets.quantity_of(to_treasury, datum.asset_policy, datum.asset_name) >= datum.fee
  }
  and {
    recipient_paid,
    fee_paid,
    interval.is_entirely_before(tx.validity_range, datum.deadline),
    burns_intent_nft(own_policy, datum.intent_id, tx),
  }
}

/// Spend rule for `Cancel`: the owner authorizes (signature, or a script
/// credential running via withdraw-0) and the intent NFT is burned. Allowed
/// at any time, including while the protocol is paused, so a deposit can
/// always be recovered.
pub fn validate_cancel(
  datum: PaymentIntentDatum,
  own_policy: PolicyId,
  tx: Transaction,
) -> Bool {
  and {
    authorization.is_authorized(
      datum.owner,
      tx.extra_signatories,
      tx.withdrawals,
    ),
    burns_intent_nft(own_policy, datum.intent_id, tx),
  }
}
