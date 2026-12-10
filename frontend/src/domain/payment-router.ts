// The Payment Router decides which payment options a payer can actually use
// for an intent. Providers declare capabilities; the router only offers a
// method when a capability matches the intent's destination, asset/currency,
// amount and the payer's country. It never promises a combination nobody
// declared. See docs/architecture/payment-router.md.

import { type Fee, feeFor } from "./fees";

/** Where the freelancer receives the money for this intent. */
export type Destination =
  { kind: "cardano_address"; asset: string } | { kind: "bank_account"; currency: string; country: string };

export type IntentForRouting = {
  destination: Destination;
  /** Amount in base units of the destination asset or currency. */
  amount: bigint;
};

export type PayerContext = {
  /** ISO 3166-1 alpha-2, when known. Unknown country only matches "any". */
  country?: string;
};

export type ProviderCapability = {
  providerId: string;
  method: string;
  /** Human label shown at checkout. */
  label: string;
  settlement: "crypto" | "fiat";
  /** Destinations this capability can settle to. */
  settlesTo: (destination: Destination) => boolean;
  payerCountries: "any" | readonly string[];
  minAmount: bigint;
  maxAmount: bigint | null;
  fee: Fee;
};

export type PaymentOption = {
  providerId: string;
  method: string;
  label: string;
  settlement: "crypto" | "fiat";
  amount: bigint;
  fee: bigint;
  /** What the payer is charged: amount + fee, in the same unit. */
  total: bigint;
};

function servesCountry(capability: ProviderCapability, payer: PayerContext): boolean {
  if (capability.payerCountries === "any") return true;
  return payer.country !== undefined && capability.payerCountries.includes(payer.country);
}

export function routePayment(
  intent: IntentForRouting,
  payer: PayerContext,
  capabilities: readonly ProviderCapability[],
): PaymentOption[] {
  return capabilities
    .filter(
      (c) =>
        c.settlesTo(intent.destination) &&
        servesCountry(c, payer) &&
        intent.amount >= c.minAmount &&
        (c.maxAmount === null || intent.amount <= c.maxAmount),
    )
    .map((c) => {
      const fee = feeFor(c.fee, intent.amount);
      return {
        providerId: c.providerId,
        method: c.method,
        label: c.label,
        settlement: c.settlement,
        amount: intent.amount,
        fee,
        total: intent.amount + fee,
      };
    })
    .sort((a, b) => (a.total < b.total ? -1 : a.total > b.total ? 1 : 0));
}
