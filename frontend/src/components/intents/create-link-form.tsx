"use client";

import { ADA } from "cobro-off-chain";
import { CircleCheck } from "lucide-react";
import { useState } from "react";

import { DESCRIPTION_MAX } from "@/domain/api";
import { CARDANO_WALLET_ADA } from "@/domain/capabilities";
import { feeForAda } from "@/domain/fees";
import { formatAda, parseAda } from "@/domain/money";
import { browserContract, describeTxError } from "@/lib/contract-client";
import type { PublicDeployment } from "@/lib/public-config";

import { Ada, shortAddress } from "../ui/amount";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Field, inputClass } from "../ui/field";
import { useWallet } from "../wallet/wallet-provider";

import { registerIntent } from "./register";
import { ShareLink } from "./share-link";

const EXPIRY_OPTIONS = [
  { hours: 24, label: "24 hours" },
  { hours: 72, label: "3 days" },
  { hours: 24 * 7, label: "7 days" },
  { hours: 24 * 30, label: "30 days" },
];

type Step =
  | { kind: "editing" }
  | { kind: "signing" }
  | { kind: "registering"; intentId: string; txHash: string }
  | { kind: "unregistered"; intentId: string; error: string }
  | { kind: "done"; intentId: string };

type Errors = Partial<Record<"amount" | "description" | "form", string>>;

export function CreateLinkForm({ deployment }: { deployment: PublicDeployment }) {
  const { wallet } = useWallet();
  const [amountText, setAmountText] = useState("");
  const [description, setDescription] = useState("");
  const [expiryHours, setExpiryHours] = useState(EXPIRY_OPTIONS[2]!.hours);
  const [errors, setErrors] = useState<Errors>({});
  const [step, setStep] = useState<Step>({ kind: "editing" });

  const amount = parseAda(amountText);
  const fee = amount !== null && amount > 0n ? feeForAda(amount) : null;

  function validate(): Errors {
    const found: Errors = {};
    if (amount === null || amount < CARDANO_WALLET_ADA.minAmount) {
      found.amount = `Enter an amount of at least ${formatAda(CARDANO_WALLET_ADA.minAmount)} ADA, using up to 6 decimals.`;
    }
    if (description.trim() === "") found.description = "Describe what the payment is for, e.g. the invoice or project.";
    return found;
  }

  async function finishRegistration(intentId: string, text: string) {
    if (!wallet) return;
    try {
      await registerIntent(wallet, intentId, text);
      setStep({ kind: "done", intentId });
    } catch (err) {
      setStep({ kind: "unregistered", intentId, error: describeTxError(err) });
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0 || !wallet || amount === null || fee === null) return;
    if (wallet.networkId !== deployment.networkId) {
      setErrors({ form: `Switch your wallet to ${deployment.network} and reconnect.` });
      return;
    }

    setStep({ kind: "signing" });
    try {
      const contract = browserContract(deployment);
      const { built, datum } = await contract.createIntent(wallet.api, {
        owner: { kind: "key", hash: wallet.keyHash },
        recipient: wallet.address,
        asset: ADA,
        amount,
        fee,
        deadline: Date.now() + expiryHours * 3_600_000,
      });
      await built.sign();
      await built.submit();
      setStep({ kind: "registering", intentId: datum.intentId, txHash: built.txHash });
      await finishRegistration(datum.intentId, description.trim());
    } catch (err) {
      setErrors({ form: describeTxError(err) });
      setStep({ kind: "editing" });
    }
  }

  if (step.kind === "done") {
    return (
      <Card className="grid gap-6 p-6">
        <p className="flex items-center gap-2 font-semibold text-success">
          <CircleCheck className="size-5" aria-hidden="true" /> Your payment link is live on chain
        </p>
        <ShareLink intentId={step.intentId} />
      </Card>
    );
  }

  if (step.kind === "registering" || step.kind === "unregistered") {
    return (
      <Card className="grid gap-4 p-6" aria-live="polite">
        <h2 className="text-lg font-semibold">
          {step.kind === "registering" ? "Waiting for the next block…" : "The link is on chain but not saved"}
        </h2>
        {step.kind === "registering" ? (
          <p className="text-muted">
            Transaction <span className="tabular">{step.txHash.slice(0, 16)}…</span> was submitted. Sign the message
            your wallet shows to attach the description; COBRO saves the link once the chain includes it, usually within
            a minute.
          </p>
        ) : (
          <>
            <p role="alert" className="text-danger">
              {step.error}
            </p>
            <Button
              onClick={() => finishRegistration(step.intentId, description.trim())}
              className="justify-self-start"
            >
              Sign and save again
            </Button>
          </>
        )}
      </Card>
    );
  }

  const busy = step.kind === "signing";
  return (
    <Card className="p-6">
      <form onSubmit={submit} noValidate className="grid gap-6">
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-medium">How you get paid</legend>
          <label className="flex min-h-11 items-center gap-3 rounded-control bg-brand-tint/60 px-3.5 py-3 ring-1 ring-brand/40">
            <input type="radio" name="mode" defaultChecked className="accent-brand" />
            <span className="text-sm">
              <span className="font-semibold">Crypto · ADA to your wallet</span>
              <span className="block text-muted">
                {wallet ? (
                  <>To {shortAddress(wallet.address)}, the wallet you sign with.</>
                ) : (
                  "To the wallet you connect."
                )}
              </span>
            </span>
          </label>
          <label className="flex min-h-11 items-center gap-3 rounded-control px-3.5 py-3 text-muted ring-1 ring-line">
            <input type="radio" name="mode" disabled />
            <span className="text-sm">
              <span className="font-semibold">Fiat · bank account</span>
              <span className="block">Not available yet: needs a licensed payment provider.</span>
            </span>
          </label>
        </fieldset>

        <Field
          id="amount"
          label="Amount (ADA)"
          error={errors.amount}
          hint="Priced in ADA. Fiat reference prices come later."
        >
          <input
            id="amount"
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="next"
            placeholder="120"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
            aria-invalid={errors.amount ? true : undefined}
            aria-describedby={errors.amount ? "amount-error" : "amount-hint"}
            className={`${inputClass} tabular`}
          />
        </Field>

        <Field
          id="description"
          label="What is it for"
          error={errors.description}
          hint={`${description.length}/${DESCRIPTION_MAX} · stored by COBRO, never on chain.`}
        >
          <input
            id="description"
            maxLength={DESCRIPTION_MAX}
            placeholder="Logo redesign, invoice 0042"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            aria-invalid={errors.description ? true : undefined}
            aria-describedby={errors.description ? "description-error" : "description-hint"}
            className={inputClass}
          />
        </Field>

        <Field id="expiry" label="Link expires after">
          <select
            id="expiry"
            value={expiryHours}
            onChange={(e) => setExpiryHours(Number(e.target.value))}
            className={inputClass}
          >
            {EXPIRY_OPTIONS.map((o) => (
              <option key={o.hours} value={o.hours}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>

        <dl className="grid gap-2 rounded-control bg-canvas p-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted">You receive</dt>
            <dd>{amount ? <Ada lovelace={amount} /> : "—"}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">COBRO fee, paid by your client</dt>
            <dd>{fee ? <Ada lovelace={fee} /> : "1 %, min 1.5 ADA"}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">Refundable deposit, from you</dt>
            <dd>About 2 ADA, back when the link is paid or cancelled</dd>
          </div>
        </dl>

        {errors.form && (
          <p role="alert" className="rounded-control bg-danger-tint p-3 text-sm text-danger">
            {errors.form}
          </p>
        )}
        {wallet ? (
          <Button type="submit" disabled={busy} className="justify-self-start">
            {busy ? "Confirm in your wallet…" : "Create payment link"}
          </Button>
        ) : (
          <p className="text-sm text-muted">
            Connect a wallet (top right) to create the link. It will sign the transaction.
          </p>
        )}
      </form>
    </Card>
  );
}
