import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";

import { type IntentEvent, type IntentStatus, transition } from "@/domain/intent-status";

import type { Db } from "../db/client";
import { paymentAttempts, paymentEvents, paymentIntents } from "../db/schema";

// Persistence of intents, attempts and their audit log. Status changes are
// compare-and-set on `version`: two requests racing on the same intent cannot
// both apply a transition from the same state.

export type IntentRow = typeof paymentIntents.$inferSelect;
export type NewIntentRow = typeof paymentIntents.$inferInsert;
export type AttemptRow = typeof paymentAttempts.$inferSelect;
type EventData = Record<string, string | number | boolean | null>;

export class ConcurrentUpdateError extends Error {
  constructor(intentId: string) {
    super(`Payment intent ${intentId} changed concurrently`);
    this.name = "ConcurrentUpdateError";
  }
}

export async function findIntent(db: Db, id: string): Promise<IntentRow | undefined> {
  return db.query.paymentIntents.findFirst({ where: eq(paymentIntents.id, id) });
}

export async function listIntentsByOwner(db: Db, ownerKeyHash: string): Promise<IntentRow[]> {
  return db.query.paymentIntents.findMany({
    where: eq(paymentIntents.ownerKeyHash, ownerKeyHash),
    orderBy: desc(paymentIntents.createdAt),
  });
}

/** Insert a new intent; returns the stored row (the existing one on replay). */
export async function insertIntent(db: Db, row: NewIntentRow): Promise<{ row: IntentRow; created: boolean }> {
  return db.transaction(async (tx) => {
    const [inserted] = await tx.insert(paymentIntents).values(row).onConflictDoNothing().returning();
    if (inserted) {
      await tx.insert(paymentEvents).values({ intentId: inserted.id, type: "registered", toStatus: inserted.status });
      return { row: inserted, created: true };
    }
    const existing = await tx.query.paymentIntents.findFirst({ where: eq(paymentIntents.id, row.id!) });
    return { row: existing!, created: false };
  });
}

/** Apply a lifecycle event to `intent` as read; fails if it changed meanwhile. */
export async function applyIntentEvent(
  db: Db,
  intent: IntentRow,
  event: IntentEvent,
  changes: { settledTxHash?: string } = {},
  data: EventData = {},
): Promise<IntentRow> {
  const to: IntentStatus = transition(intent.status, event);
  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(paymentIntents)
      .set({ status: to, version: intent.version + 1, updatedAt: new Date(), ...changes })
      .where(and(eq(paymentIntents.id, intent.id), eq(paymentIntents.version, intent.version)))
      .returning();
    if (!updated) throw new ConcurrentUpdateError(intent.id);
    await tx
      .insert(paymentEvents)
      .values({ intentId: intent.id, type: event, fromStatus: intent.status, toStatus: to, data });
    return updated;
  });
}

/** Record an attempt once per (provider, reference); replays return the original. */
export async function recordAttempt(
  db: Db,
  attempt: { intentId: string; providerId: string; method: string; externalRef: string },
  at: Date,
): Promise<AttemptRow> {
  // `at` comes from the service clock, which also decides attempt timeouts.
  const [inserted] = await db
    .insert(paymentAttempts)
    .values({ ...attempt, status: "submitted", createdAt: at, updatedAt: at })
    .onConflictDoNothing()
    .returning();
  if (inserted) return inserted;
  const existing = await db.query.paymentAttempts.findFirst({
    where: and(
      eq(paymentAttempts.providerId, attempt.providerId),
      eq(paymentAttempts.externalRef, attempt.externalRef),
    ),
  });
  return existing!;
}

export async function submittedAttempts(db: Db, intentId: string): Promise<AttemptRow[]> {
  return db.query.paymentAttempts.findMany({
    where: and(eq(paymentAttempts.intentId, intentId), eq(paymentAttempts.status, "submitted")),
    orderBy: asc(paymentAttempts.createdAt),
  });
}

export async function resolveAttempt(
  db: Db,
  attempt: AttemptRow,
  status: "confirmed" | "failed",
  failureReason?: string,
): Promise<void> {
  await db
    .update(paymentAttempts)
    .set({ status, failureReason: failureReason ?? null, updatedAt: new Date() })
    .where(and(eq(paymentAttempts.id, attempt.id), eq(paymentAttempts.status, "submitted")));
}
