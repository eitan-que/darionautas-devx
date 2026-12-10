import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PayButton } from "@/components/checkout/pay-button";
import { NotDeployed } from "@/components/not-deployed";
import { Ada, shortAddress } from "@/components/ui/amount";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { ACTIVE_CAPABILITIES } from "@/domain/capabilities";
import { formatAda } from "@/domain/money";
import { routePayment } from "@/domain/payment-router";
import { loadIntent } from "@/server/intents/load";
import { publicDeployment } from "@/server/public-deployment";

export const metadata: Metadata = { title: "Pay" };

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

async function Checkout({ params }: { params: Promise<{ intentId: string }> }) {
  const { intentId } = await params;
  const intent = await loadIntent(intentId);
  if (intent === null) notFound();
  const deployment = publicDeployment();

  const [option] = routePayment(
    { destination: { kind: "cardano_address", asset: "ADA" }, amount: BigInt(intent.amount) },
    {},
    ACTIVE_CAPABILITIES,
  );

  return (
    <Card className="overflow-hidden">
      <div className="grid gap-1 bg-navy px-6 py-7 text-white">
        <p className="text-sm text-white/70">Payment requested by {shortAddress(intent.recipient)}</p>
        <p className="text-4xl font-semibold tabular">
          <Ada lovelace={intent.amount} className="[&>span]:text-white/70" />
        </p>
        <p className="mt-1 text-[15px] text-white/90">{intent.description}</p>
      </div>

      <div className="grid gap-6 p-6">
        <div className="flex items-center justify-between">
          <StatusBadge status={intent.status} />
          <span className="text-sm text-muted">Due {dateFormat.format(new Date(intent.deadline))}</span>
        </div>

        {intent.status === "open" && option && deployment ? (
          <>
            <section aria-labelledby="methods" className="grid gap-3">
              <h2 id="methods" className="text-sm font-medium">
                Pay with
              </h2>
              <div className="rounded-control bg-brand-tint/60 px-4 py-3 text-sm font-semibold ring-1 ring-brand/40">
                {option.label}
              </div>
              <p className="text-sm text-muted">Card and bank transfer are not available yet.</p>
            </section>
            <dl className="grid gap-2 border-t border-line pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Amount</dt>
                <dd>
                  <Ada lovelace={option.amount} />
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">COBRO fee</dt>
                <dd>
                  <Ada lovelace={option.fee} />
                </dd>
              </div>
              <div className="flex justify-between text-base font-semibold">
                <dt>Total</dt>
                <dd>
                  <Ada lovelace={option.total} />
                </dd>
              </div>
              <p className="text-xs text-muted">Plus the Cardano network fee, shown by your wallet before you sign.</p>
            </dl>
            <PayButton intentId={intent.id} deployment={deployment} label={`Pay ${formatAda(option.total)} ADA`} />
          </>
        ) : intent.status === "open" && !deployment ? (
          <NotDeployed />
        ) : (
          <ButtonLink href={`/pay/${intent.id}/receipt`} variant="secondary">
            View payment status
          </ButtonLink>
        )}
      </div>
    </Card>
  );
}

export default function CheckoutPage({ params }: PageProps<"/pay/[intentId]">) {
  return (
    <div className="mx-auto max-w-lg px-5 py-12 sm:px-8">
      <Suspense fallback={<div className="h-[28rem] animate-pulse rounded-card bg-surface ring-1 ring-line" />}>
        <Checkout params={params} />
      </Suspense>
    </div>
  );
}
