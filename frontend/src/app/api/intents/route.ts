import { ownerQuery, registerIntentRequest } from "@/domain/api";
import { errorResponse, readJson } from "@/server/http";
import { intentDeps } from "@/server/intents/deps";
import { listIntents, registerCryptoIntent } from "@/server/intents/service";

export async function POST(request: Request): Promise<Response> {
  try {
    const body = registerIntentRequest.parse(await readJson(request));
    return Response.json(await registerCryptoIntent(await intentDeps(), body), { status: 201 });
  } catch (err) {
    return errorResponse(err, "POST /api/intents");
  }
}

export async function GET(request: Request): Promise<Response> {
  try {
    const { owner } = ownerQuery.parse(Object.fromEntries(new URL(request.url).searchParams));
    return Response.json(await listIntents(await intentDeps(), owner));
  } catch (err) {
    return errorResponse(err, "GET /api/intents");
  }
}
