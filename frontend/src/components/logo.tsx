import Link from "next/link";

// COBRO's own mark: three nodes converging on one, the product in a glyph
// (many ways to pay, one link). Not derived from any Cardano artwork.
export function LogoMark({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <rect width="32" height="32" rx="9" fill="var(--color-navy)" />
      <path d="M9 9.5 20 16M9 16h11M9 22.5 20 16" stroke="var(--color-brand)" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="9" cy="9.5" r="2.2" fill="var(--color-cyan)" />
      <circle cx="9" cy="16" r="2.2" fill="var(--color-cyan)" />
      <circle cx="9" cy="22.5" r="2.2" fill="var(--color-cyan)" />
      <circle cx="22" cy="16" r="3.6" fill="#fff" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 font-semibold tracking-tight text-navy">
      <LogoMark />
      <span className="text-[17px]">COBRO</span>
    </Link>
  );
}
