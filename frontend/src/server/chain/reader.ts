import "server-only";

import type { Upstream } from "./upstream";

// The few chain reads the backend needs to verify crypto payments, behind an
// interface so the payment logic is tested with an in-memory fake.

export type OutRef = { txHash: string; outputIndex: number };
export type ChainAmount = { unit: string; quantity: string };
export type ChainOutput = { address: string; amount: ChainAmount[]; inlineDatum: string | null };
export type ChainUtxo = OutRef & ChainOutput;
export type ChainTx = { hash: string; inputs: OutRef[]; outputs: ChainOutput[] };

export interface ChainReader {
  /** UTxOs at `address` holding `unit`. */
  utxosWithAsset(address: string, unit: string): Promise<ChainUtxo[]>;
  /** A confirmed transaction, or null while it is not (yet) on chain. */
  transaction(txHash: string): Promise<ChainTx | null>;
  /** Hash of the transaction that spent `ref`, null while unspent or unknown. */
  spentBy(ref: OutRef): Promise<string | null>;
}

type BlockfrostUtxo = {
  tx_hash: string;
  output_index: number;
  address: string;
  amount: ChainAmount[];
  inline_datum: string | null;
  consumed_by_tx?: string | null;
};

type BlockfrostTxUtxos = {
  hash: string;
  inputs: { tx_hash: string; output_index: number }[];
  outputs: (Omit<BlockfrostUtxo, "tx_hash"> & { output_index: number })[];
};

export class BlockfrostReader implements ChainReader {
  constructor(private readonly upstream: Upstream) {}

  private async get<T>(path: string): Promise<T | null> {
    const response = await fetch(`${this.upstream.baseUrl}/${path}`, {
      headers: this.upstream.headers,
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Chain provider returned HTTP ${response.status} for ${path.split("/")[0]}`);
    return (await response.json()) as T;
  }

  async utxosWithAsset(address: string, unit: string): Promise<ChainUtxo[]> {
    const utxos = (await this.get<BlockfrostUtxo[]>(`addresses/${address}/utxos/${unit}`)) ?? [];
    return utxos.map((u) => ({
      txHash: u.tx_hash,
      outputIndex: u.output_index,
      address: u.address,
      amount: u.amount,
      inlineDatum: u.inline_datum,
    }));
  }

  async transaction(txHash: string): Promise<ChainTx | null> {
    const tx = await this.get<BlockfrostTxUtxos>(`txs/${txHash}/utxos`);
    if (tx === null) return null;
    return {
      hash: tx.hash,
      inputs: tx.inputs.map((i) => ({ txHash: i.tx_hash, outputIndex: i.output_index })),
      outputs: tx.outputs.map((o) => ({ address: o.address, amount: o.amount, inlineDatum: o.inline_datum })),
    };
  }

  async spentBy(ref: OutRef): Promise<string | null> {
    const tx = await this.get<BlockfrostTxUtxos>(`txs/${ref.txHash}/utxos`);
    const output = tx?.outputs.find((o) => o.output_index === ref.outputIndex);
    return output?.consumed_by_tx ?? null;
  }
}
