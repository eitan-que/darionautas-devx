"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { browserContract, describeTxError } from "@/lib/contract-client";
import type { PublicDeployment } from "@/lib/public-config";

import { Button } from "../ui/button";
import { useWallet } from "../wallet/wallet-provider";

/**
 * Build, sign and submit the payment from the payer's wallet, then report the
 * transaction hash. The report is only a hint: the receipt shows "paid" once
 * the server has found the transaction on chain.
 */
export function PayButton({
  intentId,
  deployment,
  label,
}: {
  intentId: string;
  deployment: PublicDeployment;
  label: string;
}) {
  const { wallet } = useWallet();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay() {
    if (!wallet) return;
    if (wallet.networkId !== deployment.networkId) {
      setError(`Switch your wallet to ${deployment.network} and reconnect.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const contract = browserContract(deployment);
      const intent = await contract.findIntent(intentId);
      if (!intent) throw new Error("This link was already paid or cancelled.");
      const built = await contract.payIntent(wallet.api, intent);
      await built.sign();
      await built.submit();
      await fetch(`/api/intents/${intentId}/payments`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ txHash: built.txHash }),
      });
      router.push(`/pay/${intentId}/receipt`);
    } catch (err) {
      setError(describeTxError(err));
      setBusy(false);
    }
  }

  if (!wallet) {
    return <p className="text-sm text-muted">Connect a Cardano wallet (top right) to pay.</p>;
  }
  return (
    <div className="grid gap-3">
      <Button onClick={pay} disabled={busy} className="w-full">
        {busy ? "Confirm in your wallet…" : label}
      </Button>
      {error && (
        <p role="alert" className="rounded-control bg-danger-tint p-3 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
