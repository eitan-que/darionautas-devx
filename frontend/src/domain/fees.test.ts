import { describe, expect, it } from "vitest";

import { ADA_FEE, feeFor, feeForAda } from "./fees";

describe("feeForAda", () => {
  it("charges 1 % above the floor, rounded up", () => {
    expect(feeForAda(500_000_000n)).toBe(5_000_000n);
    expect(feeForAda(500_000_001n)).toBe(5_000_001n);
  });

  it("never goes below the 1.5 ADA floor", () => {
    expect(feeForAda(10_000_000n)).toBe(ADA_FEE.minimum);
  });
});

describe("feeFor", () => {
  it("adds the fixed part", () => {
    expect(feeFor({ fixed: 300n, bps: 250n, minimum: 0n }, 10_000n)).toBe(550n);
  });
});
