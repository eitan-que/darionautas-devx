import "server-only";

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { serverEnv } from "./env";

// The public deployment record written by the off-chain CLI (`settings-init`)
// to deployments/<network>.json. Missing means COBRO is not deployed on the
// configured network yet, and crypto payment links are unavailable.

export type Deployment = {
  network: string;
  settingsRef: { policyId: string; tokenName: string; address: string };
  treasury: string;
  paymentIntent: { policyId: string; scriptAddress: string };
};

export function loadDeployment(): Deployment | null {
  const env = serverEnv();
  const path = resolve(
    /*turbopackIgnore: true*/
    env.COBRO_DEPLOYMENT_FILE ?? `../deployments/${env.INDEXER_URL ? "devnet" : env.CARDANO_NETWORK}.json`,
  );
  // Read at runtime on purpose: the record is written after the build.
  if (!existsSync(/*turbopackIgnore: true*/ path)) return null;
  const record = JSON.parse(readFileSync(/*turbopackIgnore: true*/ path, "utf-8")) as Deployment;
  return {
    network: record.network,
    settingsRef: record.settingsRef,
    treasury: record.treasury,
    paymentIntent: record.paymentIntent,
  };
}

export function networkId(network: string): 0 | 1 {
  return network === "mainnet" ? 1 : 0;
}
