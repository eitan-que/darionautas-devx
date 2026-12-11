# Pitch

ROADMAP [P0-4](../ROADMAP.md#p0-4-pitch-and-business-model) · Owner: Guido ·
Status: **Draft**, pending the source check below.

| File | What |
| --- | --- |
| [`deck.html`](deck.html) | Source: one `<section>` per slide, 16:9, design tokens from [`docs/design`](../design/README.md). |
| [`cobro-pitch.pdf`](cobro-pitch.pdf) | Rendered deck, 11 slides. Regenerate it after every change to the source. |

## Render the PDF

Any Chromium-based browser, from this folder:

```bash
chromium --headless --no-pdf-header-footer --print-to-pdf=cobro-pitch.pdf deck.html
```

(or open `deck.html` and print to PDF with margins "None" and background
graphics on). The deck uses the system font; Geist is used if installed.

## Slides

1. Title · 2. Problem · 3. Product · 4. How it works · 5. Demo flow ·
6. Business model · 7. Who pays · 8. What it costs today · 9. Status ·
10. Roadmap and team · 11. Sources.

The status slide copies the [README status table](../../README.md#status);
update both together.

## Third-party fees

Every figure quoted in the deck, with its public source and the date it was
read. Fees vary by country, volume, currency and account age.

| # | Figure used | Source | Read |
| --- | --- | --- | --- |
| 1 | PayPal Argentina, receiving commercial transactions: 5.40 % + fixed fee; fixed fee for USD: USD 0.30 | [PayPal AR, Comisiones para vendedores](https://www.paypal.com/ar/business/paypal-business-fees) | 2026-12-11 |
| 2 | PayPal Argentina: 3.5 % to convert a received balance; withdrawals only to a peso account in the holder's name, with a transfer fee | [PayPal AR, Comisiones para consumidores](https://www.paypal.com/ar/digital-wallet/paypal-consumer-fees); [help article 394](https://www.paypal.com/ar/cshelp/article/%C2%BFc%C3%B3mo-puedo-retirar-fondos-de-paypal-a-mi-cuenta-bancaria-help394) | 2026-12-11 |
| 3 | Payoneer: payer's credit card up to 3.99 % + USD 0.49; ACH bank debit (US payers only) 1 %; withdrawal with currency conversion 1.2–4 % | [Payoneer, Pricing](https://www.payoneer.com/pricing/) | 2026-12-11 |
| 4 | Chase personal accounts, international wire in USD: USD 40 online, USD 50 with a banker | [Chase, Additional Banking Services and Fees for Personal Accounts (PDF)](https://www.chase.com/content/dam/chase-ux/documents/personal/checking/ABSF-en.pdf) | 2026-12-11 |
| 5 | Other institutions may deduct their own fees from a wire | Same Chase schedule | 2026-12-11 |
| 6 | Cardano minimum fee = 44 lovelace/byte + 155,381 lovelace; simple transfer about 0.16–0.20 ADA | [cardano.org, Fees and transactions](https://cardano.org/fees-and-transactions/); [Cardano developer docs, Fees](https://developers.cardano.org/docs/developers/curriculum/fundamentals/core-concepts/fees/) | 2026-12-11 |

**How these were obtained.** The figures were read on 2026-12-11 from the
search engine's copy of each official page above; the pages themselves could
not be opened from the environment the draft was written in. Before the deck is
presented, open each link, confirm the figure, and update the date here and on
slide 11. That check is what moves P0-4 from Draft to done.

## Worked example (slides 7 and 8)

A USD 500 invoice from a US client to a freelancer in Argentina. Illustrative,
not a quote.

| Route | Calculation | Cost |
| --- | --- | --- |
| PayPal | 500 × 5.40 % + 0.30 = 27.30; (500 − 27.30) × 3.5 % = 16.54; plus a bank-withdrawal fee not quantified | ≥ USD 43.84 (8.8 %) |
| Payoneer, card | 500 × 3.99 % + 0.49 = 20.44; (500 − 20.44) × 1.2 %…4 % = 5.75…19.18 | USD 26.19–39.62 (5.2–7.9 %) |
| Payoneer, ACH | 500 × 1 % = 5.00; 495 × 1.2 %…4 % = 5.94…19.80 | USD 10.94–24.80 (2.2–5.0 %) |
| Wire from Chase | 40 online; intermediary and receiving-bank fees not quantified | ≥ USD 40 (8 %) |
| COBRO | max(1 % of the amount, 1.5 ADA), paid by the client, plus the network fee | 1 % + network fee |

Not compared, on purpose:

- **ADA in USD.** No price source has been chosen
  ([ADR 0004](../decisions/0004-crypto-amounts-and-fx.md)), so the deck never
  converts ADA amounts to dollars. COBRO's fee is compared as a percentage.
- **Selling ADA for pesos.** The exchange's fee and spread are not included;
  the deck says so. Stablecoin links (P1-9) remove the price risk.
- **COBRO's own network fee.** The Pay transaction runs a script, so it costs
  more than a simple transfer. To be measured on preprod (P0-1, P0-5) and
  added here.
- **Card processors.** Whether an Argentina-based freelancer can open an
  account with a given processor was not verified, so no processor is named.

## Business model

COBRO's fee comes from [ADR 0005](../decisions/0005-fee-policy.md) and
`frontend/src/domain/fees.ts`: max(1 % rounded up, 1.5 ADA), paid by the
client on top of the amount. The 1.5 ADA floor makes the fee 3 % on a 50 ADA
link and exactly 1 % from 150 ADA. The fee is provisional and is reviewed
before any mainnet use (ROADMAP, Later 2).
