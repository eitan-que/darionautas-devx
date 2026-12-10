import { z } from "zod";

import { INTENT_STATUSES } from "./intent-status";

// Request and response shapes of the HTTP API (docs/api/README.md). Requests
// are validated with these schemas on the server; amounts travel as decimal
// strings because JSON has no bigint.

const hex = (bytes: number) =>
  z.string().regex(new RegExp(`^[0-9a-f]{${bytes * 2}}$`), `must be ${bytes} bytes of lowercase hex`);

export const DESCRIPTION_MAX = 140;

export const registerIntentRequest = z.object({
  intentId: hex(32),
  description: z.string().trim().min(1, "describe what the payment is for").max(DESCRIPTION_MAX),
  ownerAddress: z.string().regex(/^addr(_test)?1[0-9a-z]+$/, "must be a bech32 Shelley address"),
  signature: z.object({
    signature: z.string().regex(/^[0-9a-f]+$/),
    key: z.string().regex(/^[0-9a-f]+$/),
  }),
});
export type RegisterIntentRequest = z.infer<typeof registerIntentRequest>;

export const submitPaymentRequest = z.object({ txHash: hex(32) });
export type SubmitPaymentRequest = z.infer<typeof submitPaymentRequest>;

export const ownerQuery = z.object({ owner: hex(28) });

export type IntentView = {
  id: string;
  settlement: "crypto" | "fiat";
  status: (typeof INTENT_STATUSES)[number];
  description: string;
  recipient: string;
  ownerKeyHash: string;
  asset: string;
  /** Base units, decimal string. */
  amount: string;
  fee: string;
  deadline: string;
  createdAt: string;
  settledTxHash: string | null;
};

export type IntentListView = {
  intents: IntentView[];
  /** Sum of succeeded intents, base units. */
  totalReceived: string;
  /** Sum of open and processing intents, base units. */
  totalPending: string;
};

export type ApiErrorBody = { error: { code: string; message: string } };
