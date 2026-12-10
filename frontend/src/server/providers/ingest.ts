import "server-only";

import { and, eq } from "drizzle-orm";

import { canTransition } from "@/domain/intent-status";

import type { Db } from "../db/client";
import { paymentAttempts, webhookEvents } from "../db/schema";
import { applyIntentEvent, findIntent, resolveAttempt, submittedAttempts } from "../intents/repository";
import { log } from "../log";

import type { ProviderEvent } from "./fiat-adapter";

// Apply a verified provider event exactly once. Providers retry deliveries, so
// the (provider, event id) pair is recorded first; a replay is acknowledged
// without side effects. If processing fails, the record is removed so the
// provider's retry is processed again.

export type IngestResult = "applied" | "duplicate" | "unknown_payment";

export async function ingestProviderEvent(db: Db, providerId: string, event: ProviderEvent): Promise<IngestResult> {
  const [fresh] = await db
    .insert(webhookEvents)
    .values({ providerId, eventId: event.eventId })
    .onConflictDoNothing()
    .returning();
  if (!fresh) return "duplicate";

  try {
    return await apply(db, providerId, event);
  } catch (err) {
    await db.delete(webhookEvents).where(eq(webhookEvents.id, fresh.id));
    throw err;
  }
}

async function apply(db: Db, providerId: string, event: ProviderEvent): Promise<IngestResult> {
  const attempt = await db.query.paymentAttempts.findFirst({
    where: and(eq(paymentAttempts.providerId, providerId), eq(paymentAttempts.externalRef, event.externalRef)),
  });
  const intent = attempt && (await findIntent(db, attempt.intentId));
  if (!attempt || !intent) {
    log.warn("webhook_unknown_payment", { providerId, eventId: event.eventId });
    return "unknown_payment";
  }

  if (event.kind === "payment_succeeded") {
    await resolveAttempt(db, attempt, "confirmed");
    if (canTransition(intent.status, "payment_confirmed")) {
      await applyIntentEvent(db, intent, "payment_confirmed", {}, { providerId, eventId: event.eventId });
    } else {
      // e.g. a provider confirming after the owner cancelled: money moved but
      // the intent is closed. Needs a human (refund), never a silent overwrite.
      log.error("payment_confirmed_on_closed_intent", { intentId: intent.id, status: intent.status, providerId });
    }
    return "applied";
  }

  await resolveAttempt(db, attempt, "failed", "provider_reported_failure");
  const pending = await submittedAttempts(db, intent.id);
  if (intent.status === "processing" && pending.length === 0) {
    await applyIntentEvent(db, intent, "payment_failed", {}, { providerId, eventId: event.eventId });
  }
  return "applied";
}
