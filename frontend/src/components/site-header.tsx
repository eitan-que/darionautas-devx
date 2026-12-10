import Link from "next/link";

import { Logo } from "./logo";
import { WalletButton } from "./wallet/wallet-button";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-canvas/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <Logo />
        <nav className="flex items-center gap-1 sm:gap-2" aria-label="Main">
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center rounded-control px-3 text-sm font-medium text-ink hover:bg-navy/5"
          >
            Dashboard
          </Link>
          <WalletButton />
        </nav>
      </div>
    </header>
  );
}
