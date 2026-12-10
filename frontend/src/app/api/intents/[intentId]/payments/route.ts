import { submitPaymentRequest } from "@/domain/api";
import { errorResponse, readJson } from "@/server/http";
import { intentDeps } from "@/server/intents/deps";
import { submitCryptoPayment } from "@/server/intents/service";

// The payer's browser reports the transaction it submitted. This is a hint:
// the intent only becomes "succeeded" once the transaction is verified on chain.
export async function POST(request: Request, ctx: RouteContext<"/api/intents/[intentId]/payments">): Promise<Response> {
  try {
    const { intentId } = await ctx.params;
    const { txHash } = submitPaymentRequest.parse(await readJson(request));
    return Response.json(await submitCryptoPayment(await intentDeps(), intentId, txHash), { status: 202 });
  } catch (err) {
    return errorResponse(err, "POST /api/intents/[intentId]/payments");
  }
}
