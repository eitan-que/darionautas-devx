"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import type { ApiErrorBody, IntentListView } from "@/domain/api";

import { Ada } from "../ui/amount";
import { Button, ButtonLink } from "../ui/button";
import { Card } from "../ui/card";
import { StatusBadge } from "../ui/status-badge";
import { useWallet } from "../wallet/wallet-provider";

type Load = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; data: IntentListView };

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

/** The freelancer's links, keyed by the connected wallet's key hash. Real data only. */
export function Dashboard() {
  const { wallet } = useWallet();
  const [attempt, setAttempt] = useState(0);
  const owner = wallet?.keyHash;
  const key = owner ? `${owner}:${attempt}` : null;
  // Results are tagged with the request they answer; anything else is loading.
  const [result, setResult] = useState<{ key: string; load: Exclude<Load, { kind: "loading" }> } | null>(null);

  useEffect(() => {
    if (!owner || !key) return;
    let active = true;
    fetch(`/api/intents?owner=${owner}`)
      .then(async (response) => {
        if (!response.ok) throw new Error(((await response.json()) as ApiErrorBody).error.message);
        return (await response.json()) as IntentListView;
      })
      .then((data) => active && setResult({ key, load: { kind: "ready", data } }))
      .catch(
        (err: unknown) =>
          active &&
          setResult({
            key,
            load: { kind: "error", message: err instanceof Error ? err.message : "Could not load your links." },
          }),
      );
    return () => {
      active = false;
    };
  }, [owner, key]);

  const load: Load = result !== null && result.key === key ? result.load : { kind: "loading" };

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-navy">Your payment links</h1>
          <p className="mt-1 text-muted">Paid to the wallet you are connected with.</p>
        </div>
        <ButtonLink href="/new">
          <Plus className="size-4" aria-hidden="true" /> Create payment link
        </ButtonLink>
      </div>

      {!wallet ? (
        <Card className="p-8 text-center text-muted">Connect your wallet (top right) to see the links it owns.</Card>
      ) : load.kind === "loading" ? (
        <div className="grid gap-4" aria-busy="true">
          <div className="h-28 animate-pulse rounded-card bg-surface ring-1 ring-line" />
          <div className="h-64 animate-pulse rounded-card bg-surface ring-1 ring-line" />
        </div>
      ) : load.kind === "error" ? (
        <Card className="grid justify-items-start gap-3 p-6">
          <p role="alert" className="text-danger">
            {load.message}
          </p>
          <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </Button>
        </Card>
      ) : (
        <Overview data={load.data} />
      )}

      <Card className="p-6">
        <h2 className="font-semibold">Payout destinations</h2>
        <p className="mt-1 text-sm text-muted">
          Crypto links pay the connected wallet directly, so there is nothing to withdraw. Bank account destinations
          arrive with the first fiat provider.
        </p>
      </Card>
    </div>
  );
}

function Overview({ data }: { data: IntentListView }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="p-6">
          <p className="text-sm text-muted">Collected</p>
          <p className="mt-1 text-3xl font-semibold text-navy">
            <Ada lovelace={data.totalReceived} />
          </p>
        </Card>
        <Card className="p-6">
          <p className="text-sm text-muted">Pending</p>
          <p className="mt-1 text-3xl font-semibold text-navy">
            <Ada lovelace={data.totalPending} />
          </p>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <h2 className="border-b border-line px-6 py-4 font-semibold">Recent links</h2>
        {data.intents.length === 0 ? (
          <div className="grid justify-items-center gap-3 px-6 py-12 text-center">
            <p className="text-muted">No payment links yet. Your first one takes a minute.</p>
            <ButtonLink href="/new" variant="secondary">
              Create payment link
            </ButtonLink>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {data.intents.map((intent) => (
              <li key={intent.id}>
                <Link href={`/pay/${intent.id}/receipt`} className="flex items-center gap-4 px-6 py-4 hover:bg-canvas">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{intent.description}</span>
                    <span className="block text-sm text-muted">{dateFormat.format(new Date(intent.createdAt))}</span>
                  </span>
                  <StatusBadge status={intent.status} />
                  <Ada lovelace={intent.amount} className="w-32 text-right font-semibold" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
