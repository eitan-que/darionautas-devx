import "server-only";

import type { IntentView } from "@/domain/api";

import { AppError } from "../http";

import { intentDeps } from "./deps";
import { getIntent } from "./service";

/** An intent for a server-rendered page; null when it does not exist. */
export async function loadIntent(intentId: string): Promise<IntentView | null> {
  if (!/^[0-9a-f]{64}$/.test(intentId)) return null;
  try {
    return await getIntent(await intentDeps(), intentId);
  } catch (err) {
    if (err instanceof AppError && err.status === 404) return null;
    throw err;
  }
}
