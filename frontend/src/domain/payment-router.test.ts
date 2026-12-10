import { describe, expect, it } from "vitest";

import { CARDANO_WALLET_ADA } from "./capabilities";
import { type ProviderCapability, routePayment } from "./payment-router";

// TEST FIXTURES: fictional fiat capabilities used only to exercise the router.
// They are not providers COBRO integrates with.
const fixtureBankTransfer: ProviderCapability = {
  providerId: "fixture-bank",
  method: "bank_transfer",
  label: "Bank transfer (fixture)",
  settlement: "fiat",
  settlesTo: (d) => d.kind === "bank_account" && d.currency === "USD",
  payerCountries: ["ES", "AR"],
  minAmount: 1_00n,
  maxAmount: 10_000_00n,
  fee: { fixed: 50n, bps: 100n, minimum: 0n },
};
const fixtureCard: ProviderCapability = {
  ...fixtureBankTransfer,
  providerId: "fixture-card",
  method: "card",
  label: "Card (fixture)",
  payerCountries: "any",
  fee: { fixed: 30n, bps: 290n, minimum: 0n },
};
const registry = [CARDANO_WALLET_ADA, fixtureBankTransfer, fixtureCard];
const usdBank = { kind: "bank_account", currency: "USD", country: "AR" } as const;

describe("routePayment", () => {
  it("offers only the Cardano wallet for an ADA destination", () => {
    const options = routePayment(
      { destination: { kind: "cardano_address", asset: "ADA" }, amount: 100_000_000n },
      {},
      registry,
    );
    expect(options.map((o) => o.method)).toEqual(["cardano_wallet"]);
    expect(options[0]!.total).toBe(101_500_000n);
  });

  it("never offers a method for an asset nobody settles", () => {
    const options = routePayment(
      { destination: { kind: "cardano_address", asset: "USDM" }, amount: 100n },
      {},
      registry,
    );
    expect(options).toEqual([]);
  });

  it("filters by payer country and sorts by total", () => {
    const fromSpain = routePayment({ destination: usdBank, amount: 500_00n }, { country: "ES" }, registry);
    expect(fromSpain.map((o) => o.method)).toEqual(["bank_transfer", "card"]);
    const fromJapan = routePayment({ destination: usdBank, amount: 500_00n }, { country: "JP" }, registry);
    expect(fromJapan.map((o) => o.method)).toEqual(["card"]);
  });

  it("treats an unknown payer country as matching only 'any'", () => {
    const options = routePayment({ destination: usdBank, amount: 500_00n }, {}, registry);
    expect(options.map((o) => o.method)).toEqual(["card"]);
  });

  it("respects amount limits", () => {
    expect(routePayment({ destination: usdBank, amount: 50n }, { country: "ES" }, registry)).toEqual([]);
    const large = routePayment({ destination: usdBank, amount: 20_000_00n }, { country: "ES" }, registry);
    expect(large).toEqual([]);
  });

  it("shows fees so total = amount + fee", () => {
    const [card] = routePayment({ destination: usdBank, amount: 100_00n }, {}, registry);
    expect(card).toMatchObject({ amount: 100_00n, fee: 320n, total: 103_20n });
  });
});
