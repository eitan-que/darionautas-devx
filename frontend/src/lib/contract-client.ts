import { BlockfrostProvider, PaymentIntentContract } from "cobro-off-chain";

import type { PublicDeployment } from "./public-config";

/**
 * The payment_intent contract as seen from the browser. Chain reads and
 * submission go through this app's /api/chain proxy, so no provider key is
 * ever shipped to the client.
 */
export function browserContract(deployment: PublicDeployment): PaymentIntentContract {
  const provider = new BlockfrostProvider(`${window.location.origin}/api/chain`);
  return new PaymentIntentContract({
    provider,
    network: deployment.network,
    networkId: deployment.networkId,
    settings: deployment.settingsRef,
    treasury: deployment.treasury,
  });
}

/** Turn wallet and builder errors into a sentence a person can act on. */
export function describeTxError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (/declin|reject|cancel|user/i.test(message) && !/script/i.test(message))
    return "You cancelled the request in your wallet.";
  if (/insufficient|not enough|balance/i.test(message))
    return "Your wallet does not have enough ADA for this transaction and its fees.";
  if (/expired/i.test(message)) return "This payment link has expired.";
  if (/script|evaluat/i.test(message))
    return "The contract rejected this transaction. COBRO may be paused, or the link was already paid.";
  return message;
}
