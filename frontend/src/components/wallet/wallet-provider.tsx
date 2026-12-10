"use client";

import { deserializeAddress, walletChangeAddress } from "cobro-off-chain";
import { createContext, use, useCallback, useEffect, useMemo, useState } from "react";

import { type Cip30Api, walletEntry } from "./cip30";

// The connected CIP-30 wallet, shared by every screen. COBRO never holds keys:
// the wallet signs, and only its public address is kept, in memory and as the
// id of the last wallet used (localStorage) to reconnect on the next visit.

export type ConnectedWallet = {
  id: string;
  name: string;
  api: Cip30Api;
  /** Bech32 change address. */
  address: string;
  /** Payment key hash, the owner of the freelancer's payment links. */
  keyHash: string;
  networkId: number;
};

type WalletState = {
  wallet: ConnectedWallet | null;
  connecting: boolean;
  error: string | null;
  connect(id: string): Promise<void>;
  disconnect(): void;
};

const WalletContext = createContext<WalletState | null>(null);
const LAST_WALLET = "cobro.wallet";

async function enable(id: string): Promise<ConnectedWallet> {
  const entry = walletEntry(id);
  if (entry === undefined) throw new Error("That wallet is no longer available in this browser.");
  const api = await entry.enable();
  const networkId = await api.getNetworkId();
  const address = await walletChangeAddress(api, networkId === 1 ? "mainnet" : "preprod");
  const { pubKeyHash } = deserializeAddress(address);
  if (!pubKeyHash) throw new Error("This wallet's address is not controlled by a key; use a standard wallet account.");
  return { id, name: entry.name, api, address, keyHash: pubKeyHash, networkId };
}

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [wallet, setWallet] = useState<ConnectedWallet | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connect = useCallback(async (id: string) => {
    setConnecting(true);
    setError(null);
    try {
      setWallet(await enable(id));
      localStorage.setItem(LAST_WALLET, id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The wallet refused the connection.");
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    localStorage.removeItem(LAST_WALLET);
    setWallet(null);
  }, []);

  useEffect(() => {
    // Reconnect the wallet used last time, if it still trusts this site.
    const last = localStorage.getItem(LAST_WALLET);
    const entry = last ? walletEntry(last) : undefined;
    if (last && entry) {
      entry
        .isEnabled()
        .then((enabled) => (enabled ? connect(last) : undefined))
        .catch(() => localStorage.removeItem(LAST_WALLET));
    }
  }, [connect]);

  const value = useMemo(
    () => ({ wallet, connecting, error, connect, disconnect }),
    [wallet, connecting, error, connect, disconnect],
  );
  return <WalletContext value={value}>{children}</WalletContext>;
}

export function useWallet(): WalletState {
  const state = use(WalletContext);
  if (state === null) throw new Error("useWallet must be used inside <WalletProvider>");
  return state;
}
