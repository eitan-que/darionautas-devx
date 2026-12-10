import { pubKeyAddress, serializeAddressObj } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import { hasBundledBlueprint } from "./blueprint.js";
import {
  type CreateIntentParams,
  MIN_ADA_SETTLEMENT,
  PaymentIntentContract,
  validateIntentParams,
} from "./contract.js";
import { ADA } from "./datum.js";
import { settingsRefFor } from "./settings.js";

// Offline tests: parameter application and address derivation are pure, so
// they need no wallet or network. They run once the blueprint is bundled
// (`just build` from the repository root).
const bundled = hasBundledBlueprint();
const treasury = serializeAddressObj(pubKeyAddress("bb".repeat(28)), 0);

function settings(outputIndex: number) {
  return settingsRefFor(
    {
      seedUtxo: { txHash: "00".repeat(32), outputIndex },
      authKeyHash: "00".repeat(28),
      applyDelay: 0,
    },
    0,
  );
}

function offline(outputIndex = 0, treasuryAddress = treasury) {
  return new PaymentIntentContract({
    provider: undefined as never,
    network: "preprod",
    networkId: 0,
    settings: settings(outputIndex),
    treasury: treasuryAddress,
  });
}

const NOW = 1_700_000_000_000;
const valid: CreateIntentParams = {
  owner: { kind: "key", hash: "ee".repeat(28) },
  recipient: treasury,
  asset: ADA,
  amount: 10_000_000n,
  fee: 0n,
  deadline: NOW + 60_000,
};

describe("PaymentIntentContract (offline)", () => {
  it.runIf(bundled)("derives one policy id that is also the script address hash", () => {
    const contract = offline();
    expect(contract.policyId).toMatch(/^[0-9a-f]{56}$/);
    expect(contract.scriptAddress.startsWith("addr_test")).toBe(true);
  });

  it.runIf(bundled)("binds the script to the Settings instance and treasury", () => {
    const base = offline(0);
    expect(offline(1).policyId).not.toBe(base.policyId);
    const otherTreasury = serializeAddressObj(pubKeyAddress("cc".repeat(28)), 0);
    expect(offline(0, otherTreasury).policyId).not.toBe(base.policyId);
    expect(offline(0).policyId).toBe(base.policyId);
  });
});

describe("validateIntentParams", () => {
  it("accepts a well-formed intent", () => {
    expect(() => validateIntentParams(valid, NOW)).not.toThrow();
  });

  it.each([
    ["zero amount", { amount: 0n }],
    ["negative fee", { fee: -1n }],
    ["past deadline", { deadline: NOW }],
    ["ADA with an asset name", { asset: { policyId: "", assetName: "aa" } }],
    ["malformed policy id", { asset: { policyId: "abc", assetName: "" } }],
    ["ADA fee below the settlement minimum", { fee: MIN_ADA_SETTLEMENT - 1n }],
  ])("rejects %s", (_name, patch) => {
    expect(() => validateIntentParams({ ...valid, ...patch }, NOW)).toThrow(RangeError);
  });
});
