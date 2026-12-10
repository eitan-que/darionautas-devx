import type { ChainOutput, ChainTx, OutRef } from "../chain/reader";

// Does a confirmed transaction settle a crypto intent? Mirrors the validator's
// Pay rule (spec/payment-intent.md) from the outside: the intent UTxO is spent
// and the recipient and treasury receive outputs tagged with the intent id.
// The ledger already ran the validator; this check tells a payment apart from
// a cancellation and ties the transaction to this specific intent.

export type SettlementTerms = {
  intentId: string;
  utxo: OutRef;
  recipient: string;
  treasury: string;
  amount: bigint;
  fee: bigint;
};

/** CBOR of the inline datum tagging settlement outputs: a 32-byte string. */
export const settlementTag = (intentId: string) => `5820${intentId}`;

function lovelaceTo(outputs: ChainOutput[], address: string, tag: string): bigint {
  return outputs
    .filter((o) => o.address === address && o.inlineDatum === tag)
    .flatMap((o) => o.amount)
    .filter((a) => a.unit === "lovelace")
    .reduce((sum, a) => sum + BigInt(a.quantity), 0n);
}

export type SettlementCheck = { settles: true } | { settles: false; reason: string };

export function checkSettlement(tx: ChainTx, terms: SettlementTerms): SettlementCheck {
  const spendsIntent = tx.inputs.some(
    (i) => i.txHash === terms.utxo.txHash && i.outputIndex === terms.utxo.outputIndex,
  );
  if (!spendsIntent) return { settles: false, reason: "does_not_spend_intent" };
  const tag = settlementTag(terms.intentId);
  if (lovelaceTo(tx.outputs, terms.recipient, tag) < terms.amount) {
    return { settles: false, reason: "recipient_not_paid" };
  }
  if (terms.fee > 0n && lovelaceTo(tx.outputs, terms.treasury, tag) < terms.fee) {
    return { settles: false, reason: "fee_not_paid" };
  }
  return { settles: true };
}
