import type { TxWallet } from "cobro-off-chain";

// CIP-30 surface COBRO uses: what the transaction builder needs plus signData
// (CIP-8 message signing, used to prove ownership of a payment link).

export type Cip30Api = Extract<TxWallet, { signTx: unknown }> & {
  signData(address: string, payloadHex: string): Promise<{ signature: string; key: string }>;
};

export type Cip30Entry = {
  name: string;
  icon: string;
  apiVersion: string;
  enable(): Promise<Cip30Api>;
  isEnabled(): Promise<boolean>;
};

export type InstalledWallet = { id: string; name: string; icon: string };

function entries(): [string, Cip30Entry][] {
  // Read untyped: extensions inject arbitrary objects here, checked below.
  const cardano = (window as unknown as { cardano?: Record<string, unknown> }).cardano;
  if (cardano === undefined) return [];
  return Object.entries(cardano).filter((entry): entry is [string, Cip30Entry] => {
    const value = entry[1] as Partial<Cip30Entry> | null;
    return typeof value?.enable === "function" && typeof value.name === "string" && typeof value.icon === "string";
  });
}

export function installedWallets(): InstalledWallet[] {
  return entries().map(([id, w]) => ({ id, name: w.name, icon: w.icon }));
}

export function walletEntry(id: string): Cip30Entry | undefined {
  return entries().find(([key]) => key === id)?.[1];
}
