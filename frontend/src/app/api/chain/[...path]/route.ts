import { chainUpstream } from "@/server/chain/upstream";
import { log } from "@/server/log";

// Blockfrost-compatible proxy for the browser's transaction builder, so the
// provider key never reaches the client. Only the endpoints MeshJS needs to
// build and submit COBRO transactions are forwarded.

const READS = [
  /^addresses\/[a-z0-9_]+\/utxos(\/[0-9a-f]+)?$/,
  /^epochs\/(latest|\d+)\/parameters$/,
  /^blocks\/latest$/,
  /^txs\/[0-9a-f]{64}(\/utxos)?$/,
  /^scripts\/[0-9a-f]{56}(\/cbor|\/json)?$/,
  /^genesis$/,
];
const FORWARDED_QUERY = ["page", "count", "order"];

function upstreamUrl(base: string, path: string, search: URLSearchParams): string {
  const query = new URLSearchParams();
  for (const key of FORWARDED_QUERY) {
    const value = search.get(key);
    if (value !== null && /^[a-z0-9]{1,8}$/.test(value)) query.set(key, value);
  }
  const qs = query.toString();
  return `${base}/${path}${qs ? `?${qs}` : ""}`;
}

const unavailable = () =>
  Response.json({ error: { code: "no_chain_provider", message: "No chain provider is configured." } }, { status: 503 });

export async function GET(request: Request, ctx: RouteContext<"/api/chain/[...path]">): Promise<Response> {
  const path = (await ctx.params).path.join("/");
  if (!READS.some((re) => re.test(path))) return new Response("Not found", { status: 404 });
  const upstream = chainUpstream();
  if (upstream === null) return unavailable();
  const response = await fetch(upstreamUrl(upstream.baseUrl, path, new URL(request.url).searchParams), {
    headers: upstream.headers,
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  return new Response(response.body, {
    status: response.status,
    headers: { "content-type": response.headers.get("content-type") ?? "application/json" },
  });
}

export async function POST(request: Request, ctx: RouteContext<"/api/chain/[...path]">): Promise<Response> {
  if ((await ctx.params).path.join("/") !== "tx/submit") return new Response("Not found", { status: 404 });
  const upstream = chainUpstream();
  if (upstream === null) return unavailable();
  const body = await request.arrayBuffer();
  if (body.byteLength === 0 || body.byteLength > 16_384) return new Response("Bad transaction", { status: 400 });
  const response = await fetch(`${upstream.baseUrl}/tx/submit`, {
    method: "POST",
    headers: { ...upstream.headers, "content-type": "application/cbor" },
    body,
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) log.warn("tx_submit_rejected", { status: response.status });
  return new Response(response.body, {
    status: response.status,
    headers: { "content-type": response.headers.get("content-type") ?? "application/json" },
  });
}
