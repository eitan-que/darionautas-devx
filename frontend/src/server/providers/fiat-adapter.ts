import type { ProviderCapability } from "@/domain/payment-router";

// Contract every fiat provider adapter implements (owner: Jose). No provider is
// integrated yet: one is added only with real documentation, sandbox access and
// credentials (docs/integrations/fiat.md). Until then COBRO offers no fiat
// method; nothing in the product pretends otherwise.

export type CheckoutSessionInput = {
  intentId: string;
  amount: bigint;
  currency: string;
  description: string;
  /** Where the provider sends the payer back. Never proof of payment. */
  returnUrl: string;
};

export type CheckoutSession = { externalRef: string; redirectUrl: string };

/** A provider notification, after its signature was verified. */
export type ProviderEvent = {
  /** Provider's unique id for this delivery, used for idempotency. */
  eventId: string;
  /** The payment reference returned by `createCheckoutSession`. */
  externalRef: string;
  kind: "payment_succeeded" | "payment_failed";
  occurredAt: Date;
};

export type ProviderPaymentStatus = "pending" | "succeeded" | "failed";

export class WebhookSignatureError extends Error {
  constructor(providerId: string) {
    super(`Rejected a webhook with an invalid signature from ${providerId}`);
    this.name = "WebhookSignatureError";
  }
}

export interface FiatProviderAdapter {
  readonly id: string;
  capabilities(): readonly ProviderCapability[];
  createCheckoutSession(input: CheckoutSessionInput): Promise<CheckoutSession>;
  /** Pull the status (reconciliation when a webhook is late or lost). */
  getPaymentStatus(externalRef: string): Promise<ProviderPaymentStatus>;
  /**
   * Authenticate a webhook from its raw body and headers and decode it.
   * Throws WebhookSignatureError when the signature does not verify.
   */
  verifyWebhook(rawBody: string, headers: Headers): Promise<ProviderEvent>;
}
