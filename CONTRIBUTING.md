# Contributing

## Ownership
Every module has one owner who approves changes to it; anyone can review.
See [docs/TEAM.md](docs/TEAM.md).

## Flow
1. Branch from `main`: `feat/<topic>`, `fix/<topic>`, `docs/<topic>`.
2. Keep a pull request to one concern. Update the spec, ADR or docs it makes
   stale in the same PR.
3. Before pushing: `just build && just test && just lint && just typecheck && just format-check`.
4. Open the PR with the template; CI must be green; the module owner approves.
5. Squash-merge with a [Conventional Commits](https://www.conventionalcommits.org)
   title (`feat(contracts): …`, `fix(api): …`).

## Rules
The code rules in [AGENTS.md](AGENTS.md) apply to people too: strict
TypeScript, no lint suppressions, no dead code, no fake data presented as real,
money as `bigint` base units, no secrets in the repo, nothing personal on chain.

## Changing the protocol
Validator changes start with a spec change (`spec/payment-intent.md`) and an
ADR if they change a decision. Datum or redeemer changes must update
`off-chain/src/datum.ts` and keep the parity test passing. A changed validator
has a new script address: it needs a new deployment record.
