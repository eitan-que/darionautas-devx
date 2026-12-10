use cardano/address.{Address, Credential}
use cardano/assets.{AssetName, PolicyId}
use cardano/transaction.{OutputReference}

/// On-chain state of one crypto Payment Intent, stored as the inline datum of
/// the intent UTxO. Everything here is public: never put names, emails,
/// descriptions or banking data in it. The off-chain database links the
/// `intent_id` to the private details.
pub type PaymentIntentDatum {
  /// Asset name of the intent NFT: blake2b_256(seed tx id ++ seed index).
  intent_id: ByteArray,
  /// Who may cancel the intent (key or script, via contracts-library
  /// authorization).
  owner: Credential,
  /// Where the payment settles. Fixed at creation; cannot be changed.
  recipient: Address,
  /// Accepted asset. Empty policy and name mean ADA (lovelace).
  asset_policy: PolicyId,
  asset_name: AssetName,
  /// Amount the recipient must receive, in base units of the asset.
  amount: Int,
  /// COBRO fee, in base units of the same asset, paid to the treasury fixed
  /// in the validator parameters. Zero means no fee.
  fee: Int,
  /// POSIX time (ms). A payment must be fully valid before this instant.
  deadline: Int,
}

/// Redeemer of the intent minting policy.
pub type IntentMintAction {
  /// Create one intent, consuming `seed` so the intent id is unique.
  CreateIntent { seed: OutputReference }
  /// Burn intent NFTs (when an intent is paid or cancelled).
  BurnIntent
}

/// Redeemer for spending an intent UTxO.
pub type IntentSpendAction {
  /// Settle the intent: pay recipient and treasury, burn the NFT.
  Pay
  /// Withdraw the intent without payment; requires the owner's authorization.
  Cancel
}
