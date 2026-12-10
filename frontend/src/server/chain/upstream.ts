import "server-only";

import { serverEnv } from "../env";

// The Blockfrost-compatible API the server talks to. Priority: a local devnet
// (INDEXER_URL), then Demeter (DEMETER_API_KEY), then Blockfrost
// (BLOCKFROST_PROJECT_ID). Koios is not Blockfrost-compatible and is not
// supported yet (docs/decisions/0003-chain-provider.md).

export type Upstream = { baseUrl: string; headers: Record<string, string>; kind: "devnet" | "demeter" | "blockfrost" };

export function chainUpstream(): Upstream | null {
  const env = serverEnv();
  if (env.INDEXER_URL) {
    return { kind: "devnet", baseUrl: env.INDEXER_URL.replace(/\/$/, ""), headers: {} };
  }
  if (env.DEMETER_API_KEY) {
    return {
      kind: "demeter",
      baseUrl: `https://${env.DEMETER_API_KEY}.cardano-${env.CARDANO_NETWORK}.blockfrost-m1.demeter.run/api/v0`,
      headers: {},
    };
  }
  if (env.BLOCKFROST_PROJECT_ID) {
    return {
      kind: "blockfrost",
      baseUrl: `https://cardano-${env.CARDANO_NETWORK}.blockfrost.io/api/v0`,
      headers: { project_id: env.BLOCKFROST_PROJECT_ID },
    };
  }
  return null;
}
