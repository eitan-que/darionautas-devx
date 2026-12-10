# Roadmap

Ordered by priority. Owners in brackets.

## Now (hackathon)
1. Deploy Settings + payment_intent to preprod, commit `deployments/preprod.json`,
   fill the README table [Lucas] — needs a funded preprod wallet and a key.
2. Run the full flow in a browser with a real wallet on preprod; fix what breaks
   [Eitan, Lucas].
3. Confirm the `devnet` CI job is green on GitHub [Lucas].
4. Cancel from the dashboard (the builder exists) [Eitan].

## Next
5. Rate limiting on `/api/chain` and `/api/intents`; signed sessions for the
   owner list [Jose].
6. Stablecoin links (validator already supports native assets) and a price
   source for fiat reference amounts (ADR 0004) [Guido, Lucas].
7. Choose a fiat provider for the first corridor and integrate it behind
   `FiatProviderAdapter` [Guido, Jose].
8. Managed PostgreSQL and a production deployment [Jose].

## Later
9. Notifications (email/Telegram) on payment, which needs a background worker.
10. Reclaim-to-owner for expired intents (spec, known limitations) [Lucas].
11. External audit before mainnet.
