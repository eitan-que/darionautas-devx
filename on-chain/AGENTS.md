# on-chain · Aiken validators (owner: Lucas)

Adds to the root `AGENTS.md`.

- Spec first: `spec/payment-intent.md` states every rule the validator
  enforces. Change both in the same commit.
- Layout: `validators/payment_intent.ak` (handlers only), `lib/cobro/intent.ak`
  (the rules, as pure functions), `lib/cobro/types.ak` (datum, redeemers),
  `lib/cobro/fixtures.ak` (test transactions only), tests in
  `lib/cobro/intent.test.ak` and at the bottom of the validator.
- Every rule gets a passing test and a failing test (`fail` tests).
- The datum and redeemer shapes are the ABI `off-chain/src/datum.ts` encodes.
  Changing them breaks the off-chain parity test
  (`intent_id` vector) on purpose: update both.
- Validators make no assumptions about off-chain behaviour and read only the
  transaction (no oracles, no HTTP).
- Commands: `aiken check` (tests), `aiken build` (writes the blueprint),
  `aiken fmt`.
