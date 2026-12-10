const EXPLORERS: Record<string, string> = {
  preprod: "https://preprod.cardanoscan.io/transaction/",
  preview: "https://preview.cardanoscan.io/transaction/",
  mainnet: "https://cardanoscan.io/transaction/",
};

export function explorerTxUrl(network: string, txHash: string): string | null {
  const base = EXPLORERS[network];
  return base ? `${base}${txHash}` : null;
}
