# Deployments

`<network>.json` per network, written by `just -f off-chain/Justfile
settings-init`: the Settings instance, the treasury, and the payment_intent
policy id and script address derived from them. All public chain data; commit
it for preprod. `devnet.json` is gitignored (a devnet resets).

The frontend server reads the file for `CARDANO_NETWORK` (or `devnet.json`
when `INDEXER_URL` is set). No file means not deployed.
