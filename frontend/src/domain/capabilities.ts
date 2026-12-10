import { ADA_FEE } from "./fees";
import type { ProviderCapability } from "./payment-router";

// The capabilities COBRO really has today. Fiat providers are added here only
// once an adapter exists with real credentials (see docs/integrations/fiat.md);
// test fixtures live in the tests, never in this list.

/**
 * Pay an ADA intent from any CIP-30 Cardano wallet, settled by COBRO's
 * payment_intent validator.
 */
export const CARDANO_WALLET_ADA: ProviderCapability = {
  providerId: "cobro-cardano",
  method: "cardano_wallet",
  label: "Cardano wallet (ADA)",
  settlement: "crypto",
  settlesTo: (d) => d.kind === "cardano_address" && d.asset === "ADA",
  payerCountries: "any",
  minAmount: ADA_FEE.minimum,
  maxAmount: null,
  fee: ADA_FEE,
};

export const ACTIVE_CAPABILITIES: readonly ProviderCapability[] = [CARDANO_WALLET_ADA];
