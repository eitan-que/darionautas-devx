import { describe, expect, it } from "vitest";

import { canTransition, INTENT_STATUSES, InvalidTransitionError, isTerminal, transition } from "./intent-status";

describe("intent lifecycle", () => {
  it("follows the happy path", () => {
    expect(transition("open", "payment_submitted")).toBe("processing");
    expect(transition("processing", "payment_confirmed")).toBe("succeeded");
  });

  it("returns to open when an attempt fails", () => {
    expect(transition("processing", "payment_failed")).toBe("open");
  });

  it("accepts a late confirmation after expiry", () => {
    expect(transition("expired", "payment_confirmed")).toBe("succeeded");
  });

  it("does not expire while a payment is in flight", () => {
    expect(canTransition("processing", "deadline_passed")).toBe(false);
  });

  it("never leaves a terminal state", () => {
    for (const status of INTENT_STATUSES.filter(isTerminal)) {
      expect(canTransition(status, "payment_confirmed")).toBe(false);
      expect(() => transition(status, "payment_submitted")).toThrow(InvalidTransitionError);
    }
    expect(INTENT_STATUSES.filter(isTerminal)).toEqual(["succeeded", "cancelled"]);
  });

  it("rejects paying a cancelled intent", () => {
    expect(() => transition("cancelled", "payment_confirmed")).toThrow(InvalidTransitionError);
  });
});
