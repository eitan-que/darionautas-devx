# Architecture decision records

One file per decision: context, problem, alternatives, decision, justification,
consequences. A decision is changed by a new ADR that supersedes it, never by
editing history.

| # | Decision | Status |
| --- | --- | --- |
| [0001](0001-one-utxo-per-intent.md) | One UTxO and one NFT per payment intent | Accepted |
| [0002](0002-persistence.md) | PostgreSQL through Drizzle; PGlite locally | Accepted |
| [0003](0003-chain-provider.md) | Blockfrost-compatible API behind a server proxy | Accepted |
| [0004](0004-crypto-amounts-and-fx.md) | Crypto links priced in ADA; FX deferred | Accepted |
| [0005](0005-fee-policy.md) | 1 % fee, 1.5 ADA floor, paid by the payer | Provisional |
| [0006](0006-confirmation-from-chain-only.md) | Payments are confirmed from the chain or signed webhooks only | Accepted |
| [0007](0007-nextjs-monolith.md) | Next.js app is both frontend and backend | Accepted |
| [0008](0008-stablecoin-links.md) | Stablecoin links: USDM on mainnet, a labelled test token on preprod | Proposed |
| [0009](0009-cip68-receipt-token.md) | CIP-68 receipt token, minted by a separate script in the Pay transaction | Proposed |
