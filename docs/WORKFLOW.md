# Workflow

## For people
Branch → PR (template) → CI green → owner approval → squash merge. Details in
[CONTRIBUTING.md](../CONTRIBUTING.md).

## For coding agents
Agents follow the root [AGENTS.md](../AGENTS.md) ("How an agent works in this
repo"): Context → Plan → Implement → Test → Document → Deliver. Module
specifics are in `on-chain/AGENTS.md`, `off-chain/AGENTS.md` and
`frontend/AGENTS.md`. `CLAUDE.md` only imports `AGENTS.md`, so every agent
reads the same rules.

Practical rules:
- One agent per area of files at a time; two agents never edit the same files
  in parallel.
- An agent's summary lists the commands it ran and their results, and what it
  did not verify.
- Agents do not push, deploy or create accounts unless a person asks.

## Definition of done
Code, tests and docs updated together; `just build`, `just test`, `just lint`,
`just typecheck`, `just format-check` pass; the status table in the README is
still true.
