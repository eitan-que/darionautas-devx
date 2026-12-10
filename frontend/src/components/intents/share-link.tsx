"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { Button, ButtonLink } from "../ui/button";
import { inputClass } from "../ui/field";

/** The finished link: copy it, or open the checkout the client will see. */
export function ShareLink({ intentId }: { intentId: string }) {
  const [copied, setCopied] = useState(false);
  const url = `${window.location.origin}/pay/${intentId}`;

  async function copy() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2_000);
  }

  return (
    <div className="grid gap-4">
      <label htmlFor="share-url" className="text-sm font-medium">
        Send this link to your client
      </label>
      <div className="flex gap-2">
        <input
          id="share-url"
          readOnly
          value={url}
          className={`${inputClass} min-w-0 tabular text-sm`}
          onFocus={(e) => e.target.select()}
        />
        <Button variant="secondary" onClick={copy} aria-live="polite" className="shrink-0">
          {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <div className="flex flex-wrap gap-3">
        <ButtonLink href={`/pay/${intentId}`} variant="secondary">
          Open checkout
        </ButtonLink>
        <ButtonLink href="/dashboard" variant="quiet">
          Go to dashboard
        </ButtonLink>
      </div>
    </div>
  );
}
