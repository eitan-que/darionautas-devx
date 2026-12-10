// Amounts are integers in base units (lovelace for ADA) carried as bigint in
// code and as decimal strings across JSON and the database. Never floats.

export const LOVELACE_PER_ADA = 1_000_000n;
const ADA_DECIMALS = 6;

/** Parse a user-typed ADA amount ("12", "12.5", "0.000001") into lovelace. */
export function parseAda(input: string): bigint | null {
  const value = input.trim().replace(",", ".");
  const match = /^(\d{1,12})(?:\.(\d{1,6}))?$/.exec(value);
  if (!match) return null;
  const whole = BigInt(match[1]!);
  const fraction = BigInt((match[2] ?? "").padEnd(ADA_DECIMALS, "0"));
  return whole * LOVELACE_PER_ADA + fraction;
}

/** Format lovelace as ADA with up to 6 decimals and no trailing zeros. */
export function formatAda(lovelace: bigint): string {
  const negative = lovelace < 0n;
  const abs = negative ? -lovelace : lovelace;
  const whole = abs / LOVELACE_PER_ADA;
  const fraction = (abs % LOVELACE_PER_ADA).toString().padStart(ADA_DECIMALS, "0").replace(/0+$/, "");
  const grouped = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${negative ? "-" : ""}${grouped}${fraction ? `.${fraction}` : ""}`;
}
