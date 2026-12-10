import { errorResponse } from "@/server/http";
import { intentDeps } from "@/server/intents/deps";
import { getIntent } from "@/server/intents/service";

export async function GET(_request: Request, ctx: RouteContext<"/api/intents/[intentId]">): Promise<Response> {
  try {
    const { intentId } = await ctx.params;
    return Response.json(await getIntent(await intentDeps(), intentId));
  } catch (err) {
    return errorResponse(err, "GET /api/intents/[intentId]");
  }
}
