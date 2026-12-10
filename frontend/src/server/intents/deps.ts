import "server-only";

import { checkSignature } from "cobro-off-chain";

import { BlockfrostReader } from "../chain/reader";
import { chainUpstream } from "../chain/upstream";
import { database } from "../db/client";
import { loadDeployment } from "../deployment";

import type { IntentDeps } from "./service";

/** Production wiring of the intents service. */
export async function intentDeps(): Promise<IntentDeps> {
  const upstream = chainUpstream();
  return {
    db: await database(),
    chain: upstream ? new BlockfrostReader(upstream) : null,
    deployment: loadDeployment(),
    now: () => new Date(),
    verifySignature: (message, signature, address) => checkSignature(message, signature, address),
  };
}
