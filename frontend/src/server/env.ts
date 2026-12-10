import "server-only";

import { z } from "zod";

// Server configuration, validated once. Every variable is documented in the
// repository's .env.example. Provider keys stay on the server: the browser
// reaches the chain through /api/chain.

const schema = z.object({
  CARDANO_NETWORK: z.enum(["preprod", "preview", "mainnet"]).default("preprod"),
  /** Local devnet (Yaci Store) Blockfrost-compatible URL; wins when set. */
  INDEXER_URL: z.string().url().optional().or(z.literal("")),
  DEMETER_API_KEY: z.string().optional(),
  BLOCKFROST_PROJECT_ID: z.string().optional(),
  /** Directory of the embedded PostgreSQL (PGlite) database. */
  COBRO_DATA_DIR: z.string().default(".data/pglite"),
  /** Path of the deployment record; default ../deployments/<network>.json. */
  COBRO_DEPLOYMENT_FILE: z.string().optional(),
});

export type ServerEnv = z.infer<typeof schema>;

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  cached ??= schema.parse(process.env);
  return cached;
}
