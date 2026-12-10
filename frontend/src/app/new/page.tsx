import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { CreateLinkForm } from "@/components/intents/create-link-form";
import { NotDeployed } from "@/components/not-deployed";
import { publicDeployment } from "@/server/public-deployment";

export const metadata: Metadata = { title: "Create payment link" };

async function Form() {
  await connection();
  const deployment = publicDeployment();
  return deployment ? <CreateLinkForm deployment={deployment} /> : <NotDeployed />;
}

export default function NewLinkPage() {
  return (
    <div className="mx-auto max-w-2xl px-5 py-12 sm:px-8">
      <h1 className="text-3xl font-semibold text-navy">Create payment link</h1>
      <p className="mt-2 text-muted">Set the terms once. They are locked on chain and your client pays exactly this.</p>
      <div className="mt-8">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-card bg-surface ring-1 ring-line" />}>
          <Form />
        </Suspense>
      </div>
    </div>
  );
}
