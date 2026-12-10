//// Test-only fixtures for the payment intent validator. Nothing here is
//// referenced by validators, so none of it reaches the compiled scripts.

use aiken/interval
use cardano/address.{Address, VerificationKey}
use cardano/assets.{Assets}
use cardano/transaction.{
  InlineDatum, Input, NoDatum, Output, OutputReference, Transaction, placeholder,
}
use cobro/intent
use cobro/types.{PaymentIntentDatum}
use contracts_library/settings/types.{SettingsDatum} as settings_types
use protocol_settings.{ProtocolSettings}

pub const policy = #"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"

pub const settings_policy =
  #"11111111111111111111111111111111111111111111111111111111"

pub const settings_token_name = "settings"

pub const owner_key =
  #"dddddddddddddddddddddddddddddddddddddddddddddddddddddddd"

pub const stablecoin_policy =
  #"55555555555555555555555555555555555555555555555555555555"

pub const stablecoin_name = "USDX"

pub const deposit = 2_000_000

pub const deadline = 1_000_000

pub fn recipient() -> Address {
  address.from_verification_key(
    #"cccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
  )
}

pub fn treasury() -> Address {
  address.from_verification_key(
    #"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  )
}

pub fn script_address() -> Address {
  address.from_script(policy)
}

pub fn seed() -> OutputReference {
  OutputReference {
    transaction_id: #"0101010101010101010101010101010101010101010101010101010101010101",
    output_index: 3,
  }
}

pub fn intent_id() -> ByteArray {
  intent.intent_id_from_seed(seed())
}

/// 100 ADA intent with a 1 ADA fee, owned by `owner_key`.
pub fn ada_datum() -> PaymentIntentDatum {
  PaymentIntentDatum {
    intent_id: intent_id(),
    owner: VerificationKey(owner_key),
    recipient: recipient(),
    asset_policy: #"",
    asset_name: #"",
    amount: 100_000_000,
    fee: 1_000_000,
    deadline,
  }
}

/// 50 units of a native token with a 1 unit fee.
pub fn token_datum() -> PaymentIntentDatum {
  PaymentIntentDatum {
    ..ada_datum(),
    asset_policy: stablecoin_policy,
    asset_name: stablecoin_name,
    amount: 50_000_000,
    fee: 1_000_000,
  }
}

pub fn intent_value() -> Assets {
  assets.from_lovelace(deposit) |> assets.add(policy, intent_id(), 1)
}

pub fn intent_output(datum: PaymentIntentDatum) -> Output {
  Output {
    address: script_address(),
    value: intent_value(),
    datum: InlineDatum(datum),
    reference_script: None,
  }
}

pub fn intent_ref() -> OutputReference {
  OutputReference {
    transaction_id: #"0202020202020202020202020202020202020202020202020202020202020202",
    output_index: 0,
  }
}

pub fn intent_input(datum: PaymentIntentDatum) -> Input {
  Input { output_reference: intent_ref(), output: intent_output(datum) }
}

pub fn wallet_input(reference: OutputReference) -> Input {
  Input {
    output_reference: reference,
    output: Output {
      address: address.from_verification_key(owner_key),
      value: assets.from_lovelace(200_000_000),
      datum: NoDatum,
      reference_script: None,
    },
  }
}

/// An output tagged with `id`, as COBRO requires for settlement outputs.
pub fn tagged(address: Address, value: Assets, id: ByteArray) -> Output {
  Output {
    address,
    value,
    datum: InlineDatum(intent.settlement_tag(id)),
    reference_script: None,
  }
}

/// The contracts-library Settings UTxO as a reference input.
pub fn settings_input(pause_protocol: Bool) -> Input {
  let current: Data = ProtocolSettings { pause_protocol }
  Input {
    output_reference: OutputReference {
      transaction_id: #"0909090909090909090909090909090909090909090909090909090909090909",
      output_index: 0,
    },
    output: Output {
      address: address.from_script(settings_policy),
      value: assets.from_lovelace(2_000_000)
        |> assets.add(settings_policy, settings_token_name, 1),
      datum: InlineDatum(
        SettingsDatum { current, next: None, next_apply: None },
      ),
      reference_script: None,
    },
  }
}

pub fn with_settings(tx: Transaction, paused: Bool) -> Transaction {
  Transaction { ..tx, reference_inputs: [settings_input(paused)] }
}

/// A valid creation transaction for `datum`.
pub fn create_tx(datum: PaymentIntentDatum) -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [wallet_input(seed())],
    outputs: [intent_output(datum)],
    mint: assets.from_asset(policy, intent_id(), 1),
  }
}

/// A valid ADA payment transaction for `ada_datum()`.
pub fn pay_ada_tx() -> Transaction {
  let datum = ada_datum()
  Transaction {
    ..placeholder,
    inputs: [intent_input(datum)],
    outputs: [
      tagged(
        recipient(),
        assets.from_lovelace(datum.amount + deposit),
        intent_id(),
      ),
      tagged(treasury(), assets.from_lovelace(datum.fee), intent_id()),
    ],
    mint: assets.from_asset(policy, intent_id(), -1),
    validity_range: interval.between(0, deadline - 1),
  }
}

/// A valid native-token payment transaction for `token_datum()`.
pub fn pay_token_tx() -> Transaction {
  let datum = token_datum()
  Transaction {
    ..pay_ada_tx(),
    inputs: [intent_input(datum)],
    outputs: [
      tagged(
        recipient(),
        assets.from_lovelace(deposit)
          |> assets.add(stablecoin_policy, stablecoin_name, datum.amount),
        intent_id(),
      ),
      tagged(
        treasury(),
        assets.from_lovelace(1_500_000)
          |> assets.add(stablecoin_policy, stablecoin_name, datum.fee),
        intent_id(),
      ),
    ],
  }
}

/// A cancellation transaction signed by `signer`.
pub fn cancel_tx(signer: ByteArray) -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [intent_input(ada_datum())],
    outputs: [],
    mint: assets.from_asset(policy, intent_id(), -1),
    extra_signatories: [signer],
  }
}
