import "server-only";

import type { PublicDeployment } from "@/lib/public-config";

import { loadDeployment, networkId } from "./deployment";
import { serverEnv } from "./env";

/** The deployment for the configured network, or null when not deployed. */
export function publicDeployment(): PublicDeployment | null {
  const deployment = loadDeployment();
  if (deployment === null) return null;
  const network = serverEnv().CARDANO_NETWORK;
  return { ...deployment, network, networkId: networkId(network) };
}
