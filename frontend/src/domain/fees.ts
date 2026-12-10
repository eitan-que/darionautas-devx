import { LOVELACE_PER_ADA } from "./money";

// Fee model shared by every payment option. Fees are paid by the payer on top
// of the amount, so the recipient receives exactly what they asked for.

export type Fee = {
  fixed: bigint;
  /** Proportional part in basis points (1 bps = 0.01 %), rounded up. */
  bps: bigint;
  /** Floor applied after fixed + proportional. */
  minimum: bigint;
};

export function feeFor(fee: Fee, amount: bigint): bigint {
  const computed = fee.fixed + (amount * fee.bps + 9_999n) / 10_000n;
  return computed > fee.minimum ? computed : fee.minimum;
}

/**
 * COBRO fee for ADA intents: 1 % with a 1.5 ADA floor. The floor keeps the
 * treasury output above the ledger's minimum UTxO value, which the validator
 * needs (off-chain MIN_ADA_SETTLEMENT). Provisional pricing owned by Guido,
 * see docs/decisions/0005-fee-policy.md.
 */
export const ADA_FEE: Fee = { fixed: 0n, bps: 100n, minimum: (15n * LOVELACE_PER_ADA) / 10n };

export const feeForAda = (amount: bigint): bigint => feeFor(ADA_FEE, amount);
