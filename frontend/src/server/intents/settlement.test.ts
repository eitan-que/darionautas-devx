import { describe, expect, it } from "vitest";

import type { ChainTx } from "../chain/reader";

import { checkSettlement, settlementTag } from "./settlement";

const ID = "ab".repeat(32);
const terms = {
  intentId: ID,
  utxo: { txHash: "01".repeat(32), outputIndex: 0 },
  recipient: "addr_test1recipient",
  treasury: "addr_test1treasury",
  amount: 100_000_000n,
  fee: 1_500_000n,
};
const ada = (q: bigint) => [{ unit: "lovelace", quantity: q.toString() }];

function tx(outputs: ChainTx["outputs"], inputs = [terms.utxo]): ChainTx {
  return { hash: "ff".repeat(32), inputs, outputs };
}

const paid = [
  { address: terms.recipient, amount: ada(102_000_000n), inlineDatum: settlementTag(ID) },
  { address: terms.treasury, amount: ada(1_500_000n), inlineDatum: settlementTag(ID) },
];

describe("checkSettlement", () => {
  it("accepts a transaction that spends the intent and pays both parties", () => {
    expect(checkSettlement(tx(paid), terms)).toEqual({ settles: true });
  });

  it("rejects a transaction that does not spend the intent UTxO", () => {
    expect(checkSettlement(tx(paid, [{ txHash: "02".repeat(32), outputIndex: 0 }]), terms)).toEqual({
      settles: false,
      reason: "does_not_spend_intent",
    });
  });

  it("treats a spend without tagged payment as not a payment (a cancel)", () => {
    const cancel = tx([{ address: terms.recipient, amount: ada(2_000_000n), inlineDatum: null }]);
    expect(checkSettlement(cancel, terms)).toMatchObject({ settles: false, reason: "recipient_not_paid" });
  });

  it("ignores outputs tagged for another intent", () => {
    const other = tx([{ ...paid[0]!, inlineDatum: settlementTag("cd".repeat(32)) }, paid[1]!]);
    expect(checkSettlement(other, terms)).toMatchObject({ settles: false, reason: "recipient_not_paid" });
  });

  it("requires the fee when there is one", () => {
    expect(checkSettlement(tx([paid[0]!]), terms)).toMatchObject({ settles: false, reason: "fee_not_paid" });
    expect(checkSettlement(tx([paid[0]!]), { ...terms, fee: 0n })).toEqual({ settles: true });
  });
});
