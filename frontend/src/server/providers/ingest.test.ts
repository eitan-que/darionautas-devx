import { beforeEach, describe, expect, it } from "vitest";

import { type Db, openDatabase } from "../db/client";
import { applyIntentEvent, findIntent, insertIntent, recordAttempt } from "../intents/repository";

import type { ProviderEvent } from "./fiat-adapter";
import { ingestProviderEvent } from "./ingest";

// TEST FIXTURE provider "fixture-pay": a fictional fiat provider used only to
// exercise webhook idempotency. COBRO integrates no fiat provider yet.
const PROVIDER = "fixture-pay";
const event = (overrides: Partial<ProviderEvent> = {}): ProviderEvent => ({
  eventId: "evt_1",
  externalRef: "pay_1",
  kind: "payment_succeeded",
  occurredAt: new Date("2026-12-11T12:00:00Z"),
  ...overrides,
});

describe("ingestProviderEvent", () => {
  let db: Db;

  beforeEach(async () => {
    db = await openDatabase();
    const { row } = await insertIntent(db, {
      id: "fiat_1",
      settlement: "fiat",
      ownerKeyHash: "cc".repeat(28),
      recipient: "bank:fixture",
      asset: "USD",
      amount: 500_00n,
      fee: 0n,
      description: "Fixture invoice",
      deadline: new Date("2026-12-31T00:00:00Z"),
      status: "open",
    });
    await recordAttempt(
      db,
      { intentId: row.id, providerId: PROVIDER, method: "card", externalRef: "pay_1" },
      new Date(),
    );
    await applyIntentEvent(db, row, "payment_submitted");
  });

  it("confirms the payment once", async () => {
    expect(await ingestProviderEvent(db, PROVIDER, event())).toBe("applied");
    expect((await findIntent(db, "fiat_1"))?.status).toBe("succeeded");
  });

  it("acknowledges a replayed delivery without side effects", async () => {
    await ingestProviderEvent(db, PROVIDER, event());
    const version = (await findIntent(db, "fiat_1"))?.version;
    expect(await ingestProviderEvent(db, PROVIDER, event())).toBe("duplicate");
    expect((await findIntent(db, "fiat_1"))?.version).toBe(version);
  });

  it("reopens the intent when the provider reports a failure", async () => {
    await ingestProviderEvent(db, PROVIDER, event({ kind: "payment_failed" }));
    expect((await findIntent(db, "fiat_1"))?.status).toBe("open");
  });

  it("ignores events for payments it does not know", async () => {
    expect(await ingestProviderEvent(db, PROVIDER, event({ eventId: "evt_2", externalRef: "unknown" }))).toBe(
      "unknown_payment",
    );
  });

  it("does not resurrect a cancelled intent", async () => {
    const intent = await findIntent(db, "fiat_1");
    const reopened = await applyIntentEvent(db, intent!, "payment_failed");
    await applyIntentEvent(db, reopened, "cancelled_by_owner");
    await ingestProviderEvent(db, PROVIDER, event());
    expect((await findIntent(db, "fiat_1"))?.status).toBe("cancelled");
  });
});
