# 0003 · Blockfrost-compatible API behind a server proxy

**Status:** Accepted · **Owner:** Jose

## Context
The browser builds transactions with MeshJS (the wallet must sign them) and the
server verifies payments. Both need chain data. The hackathon requires running
against preprod with a provider key (e.g. Demeter).

## Alternatives
1. Give the browser the provider key (`NEXT_PUBLIC_…`). Leaks the key.
2. Build transactions on the server. Possible, but the payer's wallet must still
   be read and sign; more round trips and more server code.
3. **One Blockfrost-compatible upstream, used by the server directly and by the
   browser through `/api/chain/*`, an allowlisted proxy that adds the key.**

## Decision
Option 3. Upstream priority: `INDEXER_URL` (local Yaci devnet, written to the
root `.env` by the devnet component), then `DEMETER_API_KEY` (Demeter's
Blockfrost-compatible endpoint), then `BLOCKFROST_PROJECT_ID`.

## Justification
Keeps keys server-side, reuses Mesh's `BlockfrostProvider` unchanged, and the
same code path works on devnet and preprod. The proxy forwards only the read
endpoints Mesh needs plus `POST tx/submit` (≤16 KB), so it is not an open proxy.

## Consequences
- Koios is **not supported**: its API is not Blockfrost-compatible. Supporting
  it means a second `ChainReader` and a Koios-backed provider in the browser.
- The proxy is unauthenticated and unthrottled: anyone can spend the key's quota
  through it. **Pending before any public deployment:** rate limiting
  (tracked as ROADMAP P1-1).
