# off-chain · MeshJS transaction builders and CLI (owner: Lucas)

Adds to the root `AGENTS.md`.

- `src/index.ts` is a browser-safe library (`cobro-off-chain`) imported by
  `frontend/`. Node-only code (env, mnemonic wallets, files) stays in
  `src/node.ts` and `src/cli.ts`, exported as `cobro-off-chain/node`.
- `src/datum.ts` mirrors `on-chain/lib/cobro/types.ak`; keep the parity test.
- Tests: `*.test.ts` run offline (`contract.offline.test.ts` evaluates the real
  scripts locally); `contract.integration.test.ts` runs only against a devnet
  (`INDEXER_URL`) and is driven by `devnet/scripts/devnet-test.sh`.
- `settings-init` writes `../deployments/<network>.json`; that file is read by
  the frontend. Its shape (`DeploymentRecord` in `src/node.ts`) is an interface:
  change it together with `frontend/src/server/deployment.ts`.
- Secrets (`MNEMONIC`, `DEMETER_API_KEY`) only in `off-chain/.env.local`.
