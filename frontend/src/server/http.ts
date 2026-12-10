import "server-only";

import { ZodError } from "zod";

import type { ApiErrorBody } from "@/domain/api";
import { InvalidTransitionError } from "@/domain/intent-status";

import { log } from "./log";

// One error type for expected failures and one place that turns any thrown
// value into an HTTP response, so handlers stay small and never leak internals.

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function errorResponse(err: unknown, route: string): Response {
  if (err instanceof AppError) {
    return Response.json({ error: { code: err.code, message: err.message } } satisfies ApiErrorBody, {
      status: err.status,
    });
  }
  if (err instanceof ZodError) {
    const message = err.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; ");
    return Response.json({ error: { code: "invalid_request", message } } satisfies ApiErrorBody, { status: 400 });
  }
  if (err instanceof InvalidTransitionError) {
    return Response.json({ error: { code: "invalid_state", message: err.message } } satisfies ApiErrorBody, {
      status: 409,
    });
  }
  log.error("unhandled_error", { route, message: err instanceof Error ? err.message : String(err) });
  return Response.json(
    { error: { code: "internal", message: "Something went wrong on our side." } } satisfies ApiErrorBody,
    {
      status: 500,
    },
  );
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError(400, "invalid_json", "The request body is not valid JSON.");
  }
}
