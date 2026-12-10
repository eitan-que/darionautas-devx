use cardano/address.{Address, Script}
use cardano/assets.{AssetName, PolicyId}
use cardano/transaction.{Input, Output, OutputReference, Transaction}
use cobro/fixtures
use cobro/intent
use cobro/types.{
  BurnIntent, Cancel, CreateIntent, IntentMintAction, IntentSpendAction, Pay,
  PaymentIntentDatum,
}
use protocol_settings

/// COBRO crypto Payment Intents. One script provides both the intent NFT
/// minting policy and the spending validator that guards intent UTxOs, so the
/// policy id equals the script hash and the NFT authenticates the UTxO.
///
/// Parameters (fixed per deployment, never taken from a datum or redeemer):
/// - `settings_policy` / `settings_token_name`: the contracts-library Settings
///   instance whose `pause_protocol` flag stops new intents and payments.
/// - `treasury`: the address that receives COBRO fees.
validator payment_intent(
  settings_policy: PolicyId,
  settings_token_name: AssetName,
  treasury: Address,
) {
  mint(redeemer: IntentMintAction, own_policy: PolicyId, tx: Transaction) {
    when redeemer is {
      CreateIntent { seed } -> {
        let settings = protocol_settings.read(
          tx,
          settings_policy,
          settings_token_name,
        )
        !settings.pause_protocol && intent.validate_create(own_policy, seed, tx)
      }
      BurnIntent -> intent.validate_burn(own_policy, tx)
    }
  }

  spend(
    datum: Option<PaymentIntentDatum>,
    redeemer: IntentSpendAction,
    own_ref: OutputReference,
    tx: Transaction,
  ) {
    expect Some(datum) = datum
    expect Some(own_input) = transaction.find_input(tx.inputs, own_ref)
    expect Script(own_policy) = own_input.output.address.payment_credential
    expect
      assets.quantity_of(own_input.output.value, own_policy, datum.intent_id) == 1
    when redeemer is {
      Pay -> {
        let settings = protocol_settings.read(
          tx,
          settings_policy,
          settings_token_name,
        )
        !settings.pause_protocol && intent.validate_pay(
          datum,
          own_policy,
          assets.lovelace_of(own_input.output.value),
          treasury,
          tx,
        )
      }
      Cancel -> intent.validate_cancel(datum, own_policy, tx)
    }
  }

  else(_) {
    fail
  }
}

// ------------------------------------------------------------------ tests
// Handler-level tests: Settings gating and input authentication. The detailed
// pay / create / cancel rules are tested in lib/cobro/intent.test.ak.

fn run_spend(
  datum: PaymentIntentDatum,
  action: IntentSpendAction,
  tx: Transaction,
) -> Bool {
  payment_intent.spend(
    fixtures.settings_policy,
    fixtures.settings_token_name,
    fixtures.treasury(),
    Some(datum),
    action,
    fixtures.intent_ref(),
    tx,
  )
}

fn run_create(tx: Transaction) -> Bool {
  payment_intent.mint(
    fixtures.settings_policy,
    fixtures.settings_token_name,
    fixtures.treasury(),
    CreateIntent { seed: fixtures.seed() },
    fixtures.policy,
    tx,
  )
}

test handler_create_when_live() {
  run_create(
    fixtures.create_tx(fixtures.ada_datum()) |> fixtures.with_settings(False),
  )
}

test handler_create_fails_when_paused() fail {
  run_create(
    fixtures.create_tx(fixtures.ada_datum()) |> fixtures.with_settings(True),
  )
}

test handler_create_fails_without_settings_reference() fail {
  run_create(fixtures.create_tx(fixtures.ada_datum()))
}

test handler_pay_when_live() {
  run_spend(
    fixtures.ada_datum(),
    Pay,
    fixtures.pay_ada_tx() |> fixtures.with_settings(False),
  )
}

test handler_pay_fails_when_paused() fail {
  run_spend(
    fixtures.ada_datum(),
    Pay,
    fixtures.pay_ada_tx() |> fixtures.with_settings(True),
  )
}

test handler_pay_fails_without_settings_reference() fail {
  run_spend(fixtures.ada_datum(), Pay, fixtures.pay_ada_tx())
}

test handler_cancel_works_while_paused() {
  run_spend(
    fixtures.ada_datum(),
    Cancel,
    fixtures.cancel_tx(fixtures.owner_key) |> fixtures.with_settings(True),
  )
}

test handler_spend_fails_when_input_lacks_nft() fail {
  // A UTxO someone locked at the script with a copied datum but no NFT.
  let datum = fixtures.ada_datum()
  let forged = Input {
    output_reference: fixtures.intent_ref(),
    output: Output {
      ..fixtures.intent_output(datum),
      value: assets.from_lovelace(fixtures.deposit),
    },
  }
  let tx = Transaction {
    ..fixtures.cancel_tx(fixtures.owner_key),
    inputs: [forged],
  }
  run_spend(datum, Cancel, tx)
}

test handler_spend_fails_without_datum() fail {
  payment_intent.spend(
    fixtures.settings_policy,
    fixtures.settings_token_name,
    fixtures.treasury(),
    None,
    Cancel,
    fixtures.intent_ref(),
    fixtures.cancel_tx(fixtures.owner_key),
  )
}
