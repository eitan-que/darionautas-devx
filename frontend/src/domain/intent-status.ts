// Lifecycle of a Payment Intent, shared by the fiat and crypto flows. Every
// change goes through `transition`, so an invalid move is an error, never a
// silent overwrite. See docs/architecture/payment-states.md.

export const INTENT_STATUSES = ["open", "processing", "succeeded", "expired", "cancelled"] as const;
export type IntentStatus = (typeof INTENT_STATUSES)[number];

export type IntentEvent =
  | "payment_submitted" // a payer started a payment (tx submitted / provider session)
  | "payment_failed" // that attempt failed or was abandoned
  | "payment_confirmed" // verifiable evidence of settlement (chain or signed webhook)
  | "deadline_passed"
  | "cancelled_by_owner";

const TRANSITIONS: Record<IntentStatus, Partial<Record<IntentEvent, IntentStatus>>> = {
  open: {
    payment_submitted: "processing",
    payment_confirmed: "succeeded",
    deadline_passed: "expired",
    cancelled_by_owner: "cancelled",
  },
  processing: {
    payment_confirmed: "succeeded",
    payment_failed: "open",
    // A submitted payment may still confirm; expiry waits for its outcome.
  },
  // A settlement that happened before the deadline but was observed after it
  // (late confirmation) is still a settlement.
  // The owner may withdraw an expired intent (on chain: recover the deposit).
  expired: { payment_confirmed: "succeeded", cancelled_by_owner: "cancelled" },
  succeeded: {},
  cancelled: {},
};

export class InvalidTransitionError extends Error {
  constructor(
    readonly from: IntentStatus,
    readonly event: IntentEvent,
  ) {
    super(`Payment intent cannot go from "${from}" on "${event}"`);
    this.name = "InvalidTransitionError";
  }
}

export function canTransition(from: IntentStatus, event: IntentEvent): boolean {
  return TRANSITIONS[from][event] !== undefined;
}

export function transition(from: IntentStatus, event: IntentEvent): IntentStatus {
  const to = TRANSITIONS[from][event];
  if (to === undefined) throw new InvalidTransitionError(from, event);
  return to;
}

export function isTerminal(status: IntentStatus): boolean {
  return Object.keys(TRANSITIONS[status]).length === 0;
}
