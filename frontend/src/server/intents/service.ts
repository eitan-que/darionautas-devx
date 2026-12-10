import "server-only";

import { deserializeAddress, parseIntentDatum } from "cobro-off-chain";

import type { IntentListView, IntentView, RegisterIntentRequest } from "@/domain/api";
import { feeForAda } from "@/domain/fees";
import { canTransition } from "@/domain/intent-status";
import { registrationMessage, utf8ToHex } from "@/domain/registration";

import type { ChainReader } from "../chain/reader";
import type { Db } from "../db/client";
import { type Deployment, networkId } from "../deployment";
import { AppError } from "../http";
import { log } from "../log";

import {
  applyIntentEvent,
  type AttemptRow,
  ConcurrentUpdateError,
  findIntent,
  insertIntent,
  type IntentRow,
  listIntentsByOwner,
  recordAttempt,
  resolveAttempt,
  submittedAttempts,
} from "./repository";
import { checkSettlement } from "./settlement";

// Application service for Payment Intents. Route handlers call these functions
// with their dependencies, so tests swap the chain for a fake and the database
// for an in-memory PGlite.

export type IntentDeps = {
  db: Db;
  chain: ChainReader | null;
  deployment: Deployment | null;
  now: () => Date;
  verifySignature: (
    messageHex: string,
    signature: { signature: string; key: string },
    address: string,
  ) => Promise<boolean>;
};

const CARDANO_PROVIDER = { providerId: "cobro-cardano", method: "cardano_wallet" } as const;
/** A submitted payment not on chain after this long has expired (its TTL is 10 min). */
const ATTEMPT_TIMEOUT_MS = 15 * 60_000;

export function toView(row: IntentRow): IntentView {
  return {
    id: row.id,
    settlement: row.settlement,
    status: row.status,
    description: row.description,
    recipient: row.recipient,
    ownerKeyHash: row.ownerKeyHash,
    asset: row.asset,
    amount: row.amount.toString(),
    fee: row.fee.toString(),
    deadline: row.deadline.toISOString(),
    createdAt: row.createdAt.toISOString(),
    settledTxHash: row.settledTxHash,
  };
}

function requireCrypto(deps: IntentDeps): { chain: ChainReader; deployment: Deployment } {
  if (deps.deployment === null) {
    throw new AppError(503, "not_deployed", "COBRO contracts are not deployed on this network yet.");
  }
  if (deps.chain === null) {
    throw new AppError(503, "no_chain_provider", "No chain provider is configured on the server.");
  }
  return { chain: deps.chain, deployment: deps.deployment };
}

/**
 * Attach a private description to an intent the owner already published on
 * chain. The owner proves control of the key named in the datum by signing the
 * registration message; terms are taken from the chain, never from the client.
 */
export async function registerCryptoIntent(deps: IntentDeps, request: RegisterIntentRequest): Promise<IntentView> {
  const { chain, deployment } = requireCrypto(deps);
  const message = utf8ToHex(registrationMessage(request.intentId, request.description));
  if (!(await deps.verifySignature(message, request.signature, request.ownerAddress))) {
    throw new AppError(401, "bad_signature", "The wallet signature does not match this payment link.");
  }

  const unit = deployment.paymentIntent.policyId + request.intentId;
  const [utxo] = await chain.utxosWithAsset(deployment.paymentIntent.scriptAddress, unit);
  if (utxo === undefined || utxo.inlineDatum === null) {
    throw new AppError(
      409,
      "not_on_chain_yet",
      "The payment link is not visible on chain yet. Retry in a few seconds.",
    );
  }
  const datum = parseIntentDatum(utxo.inlineDatum, networkId(deployment.network));
  const signer = deserializeAddress(request.ownerAddress).pubKeyHash;
  const deadline = new Date(datum.deadline);

  if (datum.intentId !== request.intentId) throw new AppError(422, "datum_mismatch", "On-chain intent id mismatch.");
  if (datum.owner.kind !== "key" || datum.owner.hash !== signer) {
    throw new AppError(403, "not_owner", "Only the wallet that owns the payment link can register it.");
  }
  if (datum.asset.policyId !== "")
    throw new AppError(422, "unsupported_asset", "Only ADA payment links are supported.");
  if (datum.fee < feeForAda(datum.amount)) {
    throw new AppError(422, "fee_too_low", "The on-chain fee is below COBRO's fee for this amount.");
  }
  if (deadline <= deps.now()) throw new AppError(422, "expired", "The payment link has already expired.");

  const { row, created } = await insertIntent(deps.db, {
    id: datum.intentId,
    settlement: "crypto",
    ownerKeyHash: signer,
    recipient: datum.recipient,
    asset: "ADA",
    amount: datum.amount,
    fee: datum.fee,
    description: request.description,
    deadline,
    status: "open",
    utxoTxHash: utxo.txHash,
    utxoOutputIndex: utxo.outputIndex,
  });
  if (created) log.info("intent_registered", { intentId: row.id, amount: row.amount });
  return toView(row);
}

/** Record a payment the payer says they submitted, then verify it on chain. */
export async function submitCryptoPayment(deps: IntentDeps, intentId: string, txHash: string): Promise<IntentView> {
  requireCrypto(deps);
  const intent = await findIntent(deps.db, intentId);
  if (intent === undefined) throw new AppError(404, "not_found", "Payment link not found.");
  await recordAttempt(deps.db, { intentId, ...CARDANO_PROVIDER, externalRef: txHash }, deps.now());
  let current = intent;
  if (canTransition(current.status, "payment_submitted")) {
    current = await applyIntentEvent(deps.db, current, "payment_submitted", {}, { txHash });
  }
  return toView(await reconcile(deps, current));
}

export async function getIntent(deps: IntentDeps, intentId: string): Promise<IntentView> {
  const intent = await findIntent(deps.db, intentId);
  if (intent === undefined) throw new AppError(404, "not_found", "Payment link not found.");
  return toView(await reconcile(deps, intent));
}

export async function listIntents(deps: IntentDeps, ownerKeyHash: string): Promise<IntentListView> {
  const rows = await listIntentsByOwner(deps.db, ownerKeyHash);
  const current = await Promise.all(rows.map((row) => reconcile(deps, row)));
  const sum = (statuses: string[]) =>
    current.filter((r) => statuses.includes(r.status)).reduce((total, r) => total + r.amount, 0n);
  return {
    intents: current.map(toView),
    totalReceived: sum(["succeeded"]).toString(),
    totalPending: sum(["open", "processing"]).toString(),
  };
}

/**
 * Bring an intent up to date with the chain and the clock. Best effort: when
 * the chain provider fails, the stored state is returned and the next read
 * tries again. A concurrent update means another request already did the work.
 */
export async function reconcile(deps: IntentDeps, intent: IntentRow): Promise<IntentRow> {
  try {
    return await reconcileOnce(deps, intent);
  } catch (err) {
    if (err instanceof ConcurrentUpdateError) return (await findIntent(deps.db, intent.id)) ?? intent;
    log.warn("reconcile_failed", { intentId: intent.id, message: err instanceof Error ? err.message : String(err) });
    return intent;
  }
}

async function reconcileOnce(deps: IntentDeps, start: IntentRow): Promise<IntentRow> {
  let intent = start;
  if (deps.chain !== null && deps.deployment !== null && intent.settlement === "crypto") {
    for (const attempt of await submittedAttempts(deps.db, intent.id)) {
      intent = await checkAttempt(deps, intent, attempt);
    }
    if ((intent.status === "open" || intent.status === "expired") && intent.utxoTxHash !== null) {
      intent = await detectUnreportedSpend(deps, intent);
    }
  }
  if (intent.status === "open" && intent.deadline <= deps.now()) {
    intent = await applyIntentEvent(deps.db, intent, "deadline_passed");
  }
  return intent;
}

function termsOf(intent: IntentRow, deployment: Deployment) {
  return {
    intentId: intent.id,
    utxo: { txHash: intent.utxoTxHash!, outputIndex: intent.utxoOutputIndex! },
    recipient: intent.recipient,
    treasury: deployment.treasury,
    amount: intent.amount,
    fee: intent.fee,
  };
}

async function checkAttempt(deps: IntentDeps, intent: IntentRow, attempt: AttemptRow): Promise<IntentRow> {
  const tx = await deps.chain!.transaction(attempt.externalRef);
  if (tx === null) {
    if (deps.now().getTime() - attempt.createdAt.getTime() < ATTEMPT_TIMEOUT_MS) return intent;
    return failAttempt(deps, intent, attempt, "not_included");
  }
  const check = checkSettlement(tx, termsOf(intent, deps.deployment!));
  if (!check.settles) return failAttempt(deps, intent, attempt, check.reason);
  await resolveAttempt(deps.db, attempt, "confirmed");
  if (!canTransition(intent.status, "payment_confirmed")) return intent;
  log.info("payment_confirmed", { intentId: intent.id, txHash: tx.hash });
  return applyIntentEvent(deps.db, intent, "payment_confirmed", { settledTxHash: tx.hash }, { txHash: tx.hash });
}

async function failAttempt(
  deps: IntentDeps,
  intent: IntentRow,
  attempt: AttemptRow,
  reason: string,
): Promise<IntentRow> {
  await resolveAttempt(deps.db, attempt, "failed", reason);
  const pending = await submittedAttempts(deps.db, intent.id);
  if (intent.status !== "processing" || pending.length > 0) return intent;
  return applyIntentEvent(deps.db, intent, "payment_failed", {}, { txHash: attempt.externalRef, reason });
}

/** The intent UTxO was spent without anyone telling us: payment or cancel. */
async function detectUnreportedSpend(deps: IntentDeps, intent: IntentRow): Promise<IntentRow> {
  const spender = await deps.chain!.spentBy({ txHash: intent.utxoTxHash!, outputIndex: intent.utxoOutputIndex! });
  if (spender === null) return intent;
  const tx = await deps.chain!.transaction(spender);
  if (tx === null) return intent;
  if (checkSettlement(tx, termsOf(intent, deps.deployment!)).settles) {
    await recordAttempt(deps.db, { intentId: intent.id, ...CARDANO_PROVIDER, externalRef: spender }, deps.now()).then(
      (a) => resolveAttempt(deps.db, a, "confirmed"),
    );
    return applyIntentEvent(deps.db, intent, "payment_confirmed", { settledTxHash: spender }, { txHash: spender });
  }
  return applyIntentEvent(deps.db, intent, "cancelled_by_owner", {}, { txHash: spender });
}
