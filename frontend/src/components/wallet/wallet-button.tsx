"use client";

import { LogOut, Wallet } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { shortAddress } from "@/components/ui/amount";

import { type InstalledWallet, installedWallets } from "./cip30";
import { useWallet } from "./wallet-provider";

/** Connect / show the CIP-30 wallet. Lists the wallets installed in this browser. */
export function WalletButton() {
  const { wallet, connecting, error, connect, disconnect } = useWallet();
  const [open, setOpen] = useState(false);
  // Extensions inject window.cardano after page load, so it is read on open.
  const [installed, setInstalled] = useState<InstalledWallet[]>([]);

  function toggle() {
    if (!open) setInstalled(installedWallets());
    setOpen(!open);
  }

  if (wallet) {
    return (
      <div className="flex items-center gap-1">
        <span className="hidden rounded-full bg-canvas px-3 py-1.5 text-sm text-ink ring-1 ring-line sm:inline tabular">
          {shortAddress(wallet.address)}
        </span>
        <Button variant="quiet" onClick={disconnect} aria-label={`Disconnect ${wallet.name}`} className="px-3">
          <LogOut className="size-4" aria-hidden="true" />
        </Button>
      </div>
    );
  }

  return (
    <div className="relative">
      <Button variant="secondary" onClick={toggle} aria-expanded={open} disabled={connecting}>
        <Wallet className="size-4" aria-hidden="true" />
        {connecting ? "Connecting…" : "Connect wallet"}
      </Button>
      {open && (
        <div className="absolute right-0 top-full z-20 mt-2 w-72 origin-top-right rounded-card bg-surface p-2 shadow-floating ring-1 ring-line">
          {installed.length === 0 ? (
            <p className="p-3 text-sm text-muted">
              No Cardano wallet found in this browser. Install a CIP-30 wallet such as Eternl or Lace, switch it to
              preprod and reload.
            </p>
          ) : (
            <ul>
              {installed.map((w) => (
                <li key={w.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      void connect(w.id);
                    }}
                    className="flex min-h-11 w-full items-center gap-3 rounded-control px-3 text-left text-sm font-medium hover:bg-canvas"
                  >
                    <Image src={w.icon} alt="" width={20} height={20} unoptimized className="size-5" />
                    {w.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {error && (
        <p
          role="alert"
          className="absolute right-0 top-full mt-2 w-72 rounded-control bg-danger-tint p-3 text-sm text-danger"
        >
          {error}
        </p>
      )}
    </div>
  );
}
