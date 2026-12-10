import { pubKeyAddress, scriptAddress, serializeAddressObj, serializeData } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import {
  ADA,
  addressToData,
  assetUnit,
  intentDatumToData,
  intentIdFromSeed,
  parseIntentDatum,
  type PaymentIntentDatum,
} from "./datum.js";

const KEY = "cc".repeat(28);
const STAKE = "dd".repeat(28);
const recipient = serializeAddressObj(pubKeyAddress(KEY, STAKE), 0);

const datum: PaymentIntentDatum = {
  intentId: "2b3a07f365eee78b9bc62587cd5306ebd61cc9c67b884e98ca1d6d814fe434e4",
  owner: { kind: "key", hash: "ee".repeat(28) },
  recipient,
  asset: ADA,
  amount: 100_000_000n,
  fee: 1_500_000n,
  deadline: 1_765_000_000_000,
};

const toCbor = (d: PaymentIntentDatum) => serializeData(intentDatumToData(d), "JSON");

describe("intentIdFromSeed", () => {
  it("matches the on-chain vector (on-chain/lib/cobro/intent.test.ak)", () => {
    expect(intentIdFromSeed({ txHash: "01".repeat(32), outputIndex: 3 })).toBe(datum.intentId);
  });

  it("differs per output index", () => {
    const seed = { txHash: "01".repeat(32), outputIndex: 4 };
    expect(intentIdFromSeed(seed)).not.toBe(datum.intentId);
  });

  it("rejects indexes that do not fit in two bytes", () => {
    expect(() => intentIdFromSeed({ txHash: "01".repeat(32), outputIndex: 65_536 })).toThrow(RangeError);
  });
});

describe("intent datum encoding", () => {
  it("round-trips through CBOR", () => {
    expect(parseIntentDatum(toCbor(datum), 0)).toEqual(datum);
  });

  it("round-trips a native-token intent owned by a script", () => {
    const token: PaymentIntentDatum = {
      ...datum,
      owner: { kind: "script", hash: "77".repeat(28) },
      asset: { policyId: "55".repeat(28), assetName: "55534458" },
    };
    expect(parseIntentDatum(toCbor(token), 0)).toEqual(token);
  });

  it("rejects data that is not an intent datum", () => {
    expect(() => parseIntentDatum(serializeData({ bytes: "00" }, "JSON"), 0)).toThrow();
  });

  it("encodes script recipients as script addresses", () => {
    const scriptRecipient = serializeAddressObj(scriptAddress("99".repeat(28)), 0);
    expect(addressToData(scriptRecipient)).toEqual(scriptAddress("99".repeat(28)));
  });
});

describe("assetUnit", () => {
  it("names ADA lovelace and tokens by policy + name", () => {
    expect(assetUnit(ADA)).toBe("lovelace");
    expect(assetUnit({ policyId: "ab", assetName: "cd" })).toBe("abcd");
  });
});
