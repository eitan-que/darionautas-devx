# Security

COBRO runs on testnets only. The contracts are not audited, and
contracts-library is pre-release. Do not use it with real funds.

## Reporting
Report vulnerabilities privately to the maintainers through GitHub's
"Report a vulnerability" (private advisory) on this repository, not in public
issues.

## Model
- **Keys:** COBRO never sees wallet keys; wallets sign. Provider keys live only
  in server env files (`frontend/.env.local`, `off-chain/.env.local`), which are
  gitignored. The browser reaches the chain through `/api/chain`, an allowlisted
  proxy.
- **On-chain data is public:** datums contain the owner key hash, recipient
  address, amount, fee and deadline. Descriptions stay in the database. No bank
  or personal data is ever written on chain.
- **Immutable recipient:** the recipient is in the datum; nobody (COBRO
  included) can redirect a link after creation.
- **Confirmation:** only from chain data (the settling transaction spends the
  intent UTxO and pays tagged outputs) or, for fiat, verified webhooks. Client
  reports, URLs and return pages are not evidence (ADR 0006).
- **Client input is not trusted:** amounts and recipients come from the chain;
  requests are validated with zod; registration requires a CIP-8 signature by
  the datum's owner key.
- **Idempotency and races:** unique constraints on attempts and webhook events;
  compare-and-set status updates.
- **Pause:** the Settings admin can pause creating and paying links; cancelling
  always works, so deposits cannot be locked.

## Known gaps before any production use
- `/api/chain` and `/api/intents` have no rate limiting (planned: ROADMAP P1-1).
- `GET /api/intents?owner=` is unauthenticated and returns descriptions
  (planned: ROADMAP P1-4).
- PGlite is single-instance; production needs managed PostgreSQL (planned:
  ROADMAP P1-5).
- A malicious chain provider could report false data; production should use a
  provider COBRO controls or cross-checks.
- No external audit of the validator (ROADMAP, Later).

See [docs/ROADMAP.md](docs/ROADMAP.md).
