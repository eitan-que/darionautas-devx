import { formatAda } from "@/domain/money";

export function Ada({ lovelace, className = "" }: { lovelace: bigint | string; className?: string }) {
  return (
    <span className={`tabular whitespace-nowrap ${className}`}>
      {formatAda(BigInt(lovelace))}
      <span className="ml-1 text-[0.8em] font-medium text-muted">ADA</span>
    </span>
  );
}

/** addr_test1qz…k7f3: start and end of an address, the parts people check. */
export function shortAddress(address: string): string {
  return address.length <= 24 ? address : `${address.slice(0, 14)}…${address.slice(-6)}`;
}
