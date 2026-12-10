"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto grid max-w-lg justify-items-start gap-4 px-5 py-20 sm:px-8">
      <h1 className="text-2xl font-semibold text-navy">Something went wrong loading this page</h1>
      <p className="text-muted">Usually the chain provider is briefly unreachable. Your funds are not affected.</p>
      <Button variant="secondary" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
