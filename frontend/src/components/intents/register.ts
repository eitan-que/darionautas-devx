import type { ApiErrorBody, IntentView } from "@/domain/api";
import { registrationMessage, utf8ToHex } from "@/domain/registration";

import type { ConnectedWallet } from "../wallet/wallet-provider";

const RETRY_MS = 5_000;
const GIVE_UP_MS = 4 * 60_000;

/**
 * Prove ownership of an on-chain intent (CIP-8 signature) and attach its
 * description. The server only accepts it once the intent is visible on chain,
 * so "not on chain yet" is retried until a new block includes it.
 */
export async function registerIntent(
  wallet: ConnectedWallet,
  intentId: string,
  description: string,
): Promise<IntentView> {
  const message = utf8ToHex(registrationMessage(intentId, description));
  const hexAddress = await wallet.api.getChangeAddress();
  const signature = await wallet.api.signData(hexAddress, message);
  const body = JSON.stringify({ intentId, description, ownerAddress: wallet.address, signature });
  const started = Date.now();

  for (;;) {
    const response = await fetch("/api/intents", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    });
    if (response.ok) return (await response.json()) as IntentView;
    const { error } = (await response.json()) as ApiErrorBody;
    if (error.code !== "not_on_chain_yet" || Date.now() - started > GIVE_UP_MS) throw new Error(error.message);
    await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
  }
}
