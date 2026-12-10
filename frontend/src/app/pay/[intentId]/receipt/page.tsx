import { CircleCheck, Clock, ExternalLink, XCircle } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AutoRefresh } from "@/components/checkout/auto-refresh";
import { Ada, shortAddress } from "@/components/ui/amount";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { explorerTxUrl } from "@/lib/explorer";
import { serverEnv } from "@/server/env";
import { loadIntent } from "@/server/intents/load";

export const metadata: Metadata = { title: "Payment status" };

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

const headline = {
  succeeded: { icon: CircleCheck, text: "Payment confirmed on chain", className: "text-success" },
  processing: { icon: Clock, text: "Waiting for the chain to confirm", className: "text-warning" },
  open: { icon: Clock, text: "Not paid yet", className: "text-muted" },
  expired: { icon: XCircle, text: "This link expired unpaid", className: "text-muted" },
  cancelled: { icon: XCircle, text: "This link was cancelled", className: "text-muted" },
} as const;

async function Receipt({ params }: { params: Promise<{ intentId: string }> }) {
  const { intentId } = await params;
  const intent = await loadIntent(intentId);
  if (intent === null) notFound();
  const { icon: Icon, text, className } = headline[intent.status];
  const txUrl = intent.settledTxHash ? explorerTxUrl(serverEnv().CARDANO_NETWORK, intent.settledTxHash) : null;
  const fee = BigInt(intent.fee);

  return (
    <Card className="grid gap-6 p-6" aria-live="polite">
      {intent.status === "processing" && <AutoRefresh />}
      <div className="grid gap-3">
        <p className={`flex items-center gap-2 font-semibold ${className}`}>
          <Icon className="size-5" aria-hidden="true" /> {text}
        </p>
        <p className="text-4xl font-semibold text-navy">
          <Ada lovelace={intent.amount} />
        </p>
        <p className="text-muted">{intent.description}</p>
      </div>
      <dl className="grid gap-3 border-t border-line pt-5 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Status</dt>
          <dd>
            <StatusBadge status={intent.status} />
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Method</dt>
          <dd>Cardano wallet (ADA)</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Paid to</dt>
          <dd className="tabular">{shortAddress(intent.recipient)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">COBRO fee</dt>
          <dd>
            <Ada lovelace={fee} />
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Transaction</dt>
          <dd className="min-w-0 truncate tabular">
            {intent.settledTxHash ? (
              txUrl ? (
                <a
                  href={txUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-brand underline"
                >
                  {intent.settledTxHash.slice(0, 12)}…{intent.settledTxHash.slice(-6)}
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              ) : (
                intent.settledTxHash
              )
            ) : (
              "—"
            )}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Link created</dt>
          <dd>{dateFormat.format(new Date(intent.createdAt))}</dd>
        </div>
      </dl>
      {intent.status === "processing" && (
        <p className="text-sm text-muted">
          This page updates by itself. A Cardano block takes about 20 seconds; it can take a few blocks.
        </p>
      )}
    </Card>
  );
}

export default function ReceiptPage({ params }: PageProps<"/pay/[intentId]/receipt">) {
  return (
    <div className="mx-auto max-w-lg px-5 py-12 sm:px-8">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-card bg-surface ring-1 ring-line" />}>
        <Receipt params={params} />
      </Suspense>
    </div>
  );
}
