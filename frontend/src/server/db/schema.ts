import { bigint, index, integer, jsonb, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

import { INTENT_STATUSES } from "@/domain/intent-status";

// PostgreSQL schema (docs/architecture/data-model.md). Amounts are base units
// in int8; ids of crypto intents are the on-chain intent ids.

export const paymentIntents = pgTable(
  "payment_intents",
  {
    id: text("id").primaryKey(),
    settlement: text("settlement", { enum: ["crypto", "fiat"] }).notNull(),
    ownerKeyHash: text("owner_key_hash").notNull(),
    recipient: text("recipient").notNull(),
    asset: text("asset").notNull(),
    amount: bigint("amount", { mode: "bigint" }).notNull(),
    fee: bigint("fee", { mode: "bigint" }).notNull(),
    description: text("description").notNull(),
    deadline: timestamp("deadline", { withTimezone: true }).notNull(),
    status: text("status", { enum: INTENT_STATUSES }).notNull(),
    /** The UTxO that holds the intent on chain (crypto). */
    utxoTxHash: text("utxo_tx_hash"),
    utxoOutputIndex: integer("utxo_output_index"),
    settledTxHash: text("settled_tx_hash"),
    /** Incremented on every status change (optimistic concurrency). */
    version: integer("version").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("payment_intents_owner_idx").on(t.ownerKeyHash)],
);

export const paymentAttempts = pgTable(
  "payment_attempts",
  {
    id: serial("id").primaryKey(),
    intentId: text("intent_id")
      .notNull()
      .references(() => paymentIntents.id),
    providerId: text("provider_id").notNull(),
    method: text("method").notNull(),
    /** Provider reference: the transaction hash for Cardano. */
    externalRef: text("external_ref").notNull(),
    status: text("status", { enum: ["submitted", "confirmed", "failed"] }).notNull(),
    failureReason: text("failure_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("payment_attempts_provider_ref_idx").on(t.providerId, t.externalRef)],
);

/** Append-only audit log of everything that happened to an intent. */
export const paymentEvents = pgTable(
  "payment_events",
  {
    id: serial("id").primaryKey(),
    intentId: text("intent_id")
      .notNull()
      .references(() => paymentIntents.id),
    type: text("type").notNull(),
    fromStatus: text("from_status"),
    toStatus: text("to_status"),
    data: jsonb("data").$type<Record<string, string | number | boolean | null>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("payment_events_intent_idx").on(t.intentId)],
);

/** Provider webhook deliveries already processed, for idempotency. */
export const webhookEvents = pgTable(
  "webhook_events",
  {
    id: serial("id").primaryKey(),
    providerId: text("provider_id").notNull(),
    eventId: text("event_id").notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("webhook_events_provider_event_idx").on(t.providerId, t.eventId)],
);
