use aiken/interval
use aiken/primitive/bytearray
use cardano/address.{Script, VerificationKey}
use cardano/assets
use cardano/transaction.{NoDatum, Output, OutputReference, Transaction}
use cobro/fixtures.{
  ada_datum, cancel_tx, create_tx, deadline, deposit, intent_id, intent_output,
  owner_key, pay_ada_tx, pay_token_tx, policy, recipient, seed, stablecoin_name,
  stablecoin_policy, tagged, token_datum, treasury,
}
use cobro/intent
use cobro/types.{PaymentIntentDatum}

// ------------------------------------------------------------------ id

test intent_id_is_32_bytes() {
  bytearray.length(intent_id()) == 32
}

// The same vector is asserted in off-chain/src/datum.test.ts, so the on-chain
// and off-chain id derivations cannot drift apart silently.
test intent_id_matches_off_chain_vector() {
  intent_id() == #"2b3a07f365eee78b9bc62587cd5306ebd61cc9c67b884e98ca1d6d814fe434e4"
}

test intent_id_differs_per_seed_index() {
  intent.intent_id_from_seed(OutputReference { ..seed(), output_index: 4 }) != intent_id()
}

// -------------------------------------------------------------- create

test create_valid_ada_intent() {
  intent.validate_create(policy, seed(), create_tx(ada_datum()))
}

test create_valid_token_intent() {
  intent.validate_create(policy, seed(), create_tx(token_datum()))
}

test create_fails_without_spending_seed() fail {
  let tx = Transaction {
    ..create_tx(ada_datum()),
    inputs: [fixtures.wallet_input(fixtures.intent_ref())],
  }
  intent.validate_create(policy, seed(), tx)
}

test create_fails_when_minting_two() fail {
  let tx = Transaction {
    ..create_tx(ada_datum()),
    mint: assets.from_asset(policy, intent_id(), 2),
  }
  intent.validate_create(policy, seed(), tx)
}

test create_fails_with_extra_token_name() fail {
  let tx = Transaction {
    ..create_tx(ada_datum()),
    mint: assets.from_asset(policy, intent_id(), 1)
      |> assets.add(policy, "other", 1),
  }
  intent.validate_create(policy, seed(), tx)
}

test create_fails_when_datum_names_other_id() fail {
  let datum = PaymentIntentDatum { ..ada_datum(), intent_id: "forged" }
  intent.validate_create(policy, seed(), create_tx(datum))
}

test create_fails_when_locked_outside_script() fail {
  let datum = ada_datum()
  let tx = Transaction {
    ..create_tx(datum),
    outputs: [Output { ..intent_output(datum), address: recipient() }],
  }
  intent.validate_create(policy, seed(), tx)
}

test create_fails_without_inline_datum() fail {
  let tx = Transaction {
    ..create_tx(ada_datum()),
    outputs: [Output { ..intent_output(ada_datum()), datum: NoDatum }],
  }
  intent.validate_create(policy, seed(), tx)
}

test create_fails_with_zero_amount() fail {
  intent.validate_create(
    policy,
    seed(),
    create_tx(PaymentIntentDatum { ..ada_datum(), amount: 0 }),
  )
}

test create_fails_with_negative_fee() fail {
  intent.validate_create(
    policy,
    seed(),
    create_tx(PaymentIntentDatum { ..ada_datum(), fee: -1 }),
  )
}

test create_fails_with_ada_policy_but_asset_name() fail {
  intent.validate_create(
    policy,
    seed(),
    create_tx(PaymentIntentDatum { ..ada_datum(), asset_name: "USDX" }),
  )
}

test create_fails_with_malformed_asset_policy() fail {
  intent.validate_create(
    policy,
    seed(),
    create_tx(PaymentIntentDatum { ..token_datum(), asset_policy: #"55" }),
  )
}

test create_fails_when_intent_output_carries_extra_tokens() fail {
  let datum = ada_datum()
  let bloated = Output {
    ..intent_output(datum),
    value: fixtures.intent_value() |> assets.add(stablecoin_policy, "junk", 1),
  }
  intent.validate_create(
    policy,
    seed(),
    Transaction { ..create_tx(datum), outputs: [bloated] },
  )
}

// ---------------------------------------------------------------- burn

test burn_only_allows_negative_quantities() {
  intent.validate_burn(policy, pay_ada_tx())
}

test burn_fails_when_minting() fail {
  intent.validate_burn(policy, create_tx(ada_datum()))
}

// ----------------------------------------------------------------- pay

fn pay_ada(tx: Transaction) -> Bool {
  intent.validate_pay(ada_datum(), policy, deposit, treasury(), tx)
}

fn pay_token(tx: Transaction) -> Bool {
  intent.validate_pay(token_datum(), policy, deposit, treasury(), tx)
}

test pay_valid_ada() {
  pay_ada(pay_ada_tx())
}

test pay_valid_token() {
  pay_token(pay_token_tx())
}

test pay_valid_with_zero_fee_and_no_treasury_output() {
  let datum = PaymentIntentDatum { ..ada_datum(), fee: 0 }
  let tx = Transaction {
    ..pay_ada_tx(),
    outputs: [
      tagged(
        recipient(),
        assets.from_lovelace(datum.amount + deposit),
        intent_id(),
      ),
    ],
  }
  intent.validate_pay(datum, policy, deposit, treasury(), tx)
}

test pay_valid_when_recipient_overpaid() {
  let tx = Transaction {
    ..pay_ada_tx(),
    outputs: [
      tagged(recipient(), assets.from_lovelace(500_000_000), intent_id()),
      tagged(treasury(), assets.from_lovelace(1_000_000), intent_id()),
    ],
  }
  pay_ada(tx)
}

test pay_fails_when_recipient_underpaid() fail {
  let tx = Transaction {
    ..pay_ada_tx(),
    outputs: [
      tagged(
        recipient(),
        assets.from_lovelace(100_000_000 + deposit - 1),
        intent_id(),
      ),
      tagged(treasury(), assets.from_lovelace(1_000_000), intent_id()),
    ],
  }
  pay_ada(tx)
}

test pay_fails_when_deposit_not_returned() fail {
  let tx = Transaction {
    ..pay_ada_tx(),
    outputs: [
      tagged(recipient(), assets.from_lovelace(100_000_000), intent_id()),
      tagged(treasury(), assets.from_lovelace(1_000_000), intent_id()),
    ],
  }
  pay_ada(tx)
}

test pay_fails_when_paid_to_wrong_recipient() fail {
  let attacker = address.from_verification_key(
    #"eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
  )
  let tx = Transaction {
    ..pay_ada_tx(),
    outputs: [
      tagged(attacker, assets.from_lovelace(102_000_000), intent_id()),
      tagged(treasury(), assets.from_lovelace(1_000_000), intent_id()),
    ],
  }
  pay_ada(tx)
}

test pay_fails_with_untagged_recipient_output() fail {
  let tx = Transaction {
    ..pay_ada_tx(),
    outputs: [
      Output {
        address: recipient(),
        value: assets.from_lovelace(102_000_000),
        datum: NoDatum,
        reference_script: None,
      },
      tagged(treasury(), assets.from_lovelace(1_000_000), intent_id()),
    ],
  }
  pay_ada(tx)
}

test pay_fails_when_output_tagged_for_other_intent() fail {
  let tx = Transaction {
    ..pay_ada_tx(),
    outputs: [
      tagged(recipient(), assets.from_lovelace(102_000_000), "other-intent"),
      tagged(treasury(), assets.from_lovelace(1_000_000), intent_id()),
    ],
  }
  pay_ada(tx)
}

test pay_fails_when_fee_missing() fail {
  let tx = Transaction {
    ..pay_ada_tx(),
    outputs: [
      tagged(recipient(), assets.from_lovelace(102_000_000), intent_id()),
    ],
  }
  pay_ada(tx)
}

test pay_fails_when_fee_short() fail {
  let tx = Transaction {
    ..pay_ada_tx(),
    outputs: [
      tagged(recipient(), assets.from_lovelace(102_000_000), intent_id()),
      tagged(treasury(), assets.from_lovelace(999_999), intent_id()),
    ],
  }
  pay_ada(tx)
}

test pay_fails_when_fee_sent_elsewhere() fail {
  let tx = Transaction {
    ..pay_ada_tx(),
    outputs: [
      tagged(recipient(), assets.from_lovelace(102_000_000), intent_id()),
      tagged(recipient(), assets.from_lovelace(1_000_000), intent_id()),
    ],
  }
  // The recipient output total also covers the fee, but the treasury gets 0.
  pay_ada(tx)
}

test pay_fails_with_wrong_asset() fail {
  let tx = Transaction {
    ..pay_token_tx(),
    outputs: [
      tagged(
        recipient(),
        assets.from_lovelace(deposit)
          |> assets.add(stablecoin_policy, "FAKE", 50_000_000),
        intent_id(),
      ),
      tagged(
        treasury(),
        assets.from_lovelace(1_500_000)
          |> assets.add(stablecoin_policy, stablecoin_name, 1_000_000),
        intent_id(),
      ),
    ],
  }
  pay_token(tx)
}

test pay_fails_when_token_intent_paid_in_ada() fail {
  let tx = Transaction {
    ..pay_token_tx(),
    outputs: [
      tagged(recipient(), assets.from_lovelace(500_000_000), intent_id()),
      tagged(treasury(), assets.from_lovelace(10_000_000), intent_id()),
    ],
  }
  pay_token(tx)
}

test pay_fails_after_deadline() fail {
  pay_ada(
    Transaction {
      ..pay_ada_tx(),
      validity_range: interval.between(0, deadline),
    },
  )
}

test pay_fails_with_unbounded_validity() fail {
  pay_ada(Transaction { ..pay_ada_tx(), validity_range: interval.everything })
}

test pay_fails_without_burning_nft() fail {
  pay_ada(Transaction { ..pay_ada_tx(), mint: assets.zero })
}

test pay_fails_when_burning_other_nft() fail {
  pay_ada(
    Transaction { ..pay_ada_tx(), mint: assets.from_asset(policy, "x", -1) },
  )
}

test two_intents_cannot_share_one_payment_output() fail {
  // Two intents for the same recipient: an output tagged for the first one
  // must not count toward the second (double satisfaction).
  let second_seed = OutputReference { ..seed(), output_index: 9 }
  let second_id = intent.intent_id_from_seed(second_seed)
  let second = PaymentIntentDatum { ..ada_datum(), intent_id: second_id }
  let tx = Transaction {
    ..pay_ada_tx(),
    mint: assets.from_asset(policy, intent_id(), -1)
      |> assets.add(policy, second_id, -1),
  }
  pay_ada(tx) && intent.validate_pay(second, policy, deposit, treasury(), tx)
}

// -------------------------------------------------------------- cancel

test cancel_by_owner() {
  intent.validate_cancel(ada_datum(), policy, cancel_tx(owner_key))
}

test cancel_fails_for_stranger() fail {
  intent.validate_cancel(
    ada_datum(),
    policy,
    cancel_tx(#"eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee"),
  )
}

test cancel_fails_without_burning_nft() fail {
  intent.validate_cancel(
    ada_datum(),
    policy,
    Transaction { ..cancel_tx(owner_key), mint: assets.zero },
  )
}

test cancel_by_script_owner_via_withdraw_zero() {
  let smart_wallet = #"77777777777777777777777777777777777777777777777777777777"
  let datum = PaymentIntentDatum { ..ada_datum(), owner: Script(smart_wallet) }
  let tx = Transaction {
    ..cancel_tx(#""),
    extra_signatories: [],
    withdrawals: [Pair(Script(smart_wallet), 0)],
  }
  intent.validate_cancel(datum, policy, tx)
}

test cancel_fails_for_key_owner_when_only_script_withdraws() fail {
  let datum = PaymentIntentDatum {
    ..ada_datum(),
    owner: VerificationKey(owner_key),
  }
  let tx = Transaction {
    ..cancel_tx(#""),
    extra_signatories: [],
    withdrawals: [Pair(Script(owner_key), 0)],
  }
  intent.validate_cancel(datum, policy, tx)
}
