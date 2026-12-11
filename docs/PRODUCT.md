# Product

## Problem
Freelancers in countries like Argentina bill clients abroad and lose time and
money collecting: international transfers are slow and expensive, card
processors are often unavailable to them, and clients pay with whatever they
have. Each client wants a different method; each method lands the money
somewhere different.

## Promise
One link per invoice. The client picks how to pay among the methods that can
reach the freelancer's chosen destination; the freelancer chooses, per link,
whether to receive crypto in their wallet or fiat in a bank account.

## Users
- **Freelancer (owner):** creates links, shares them, tracks what is paid.
- **Client (payer):** opens a link, sees amount, fee and total, pays.

## What COBRO is not
Not an exchange, not a custodial wallet, not a bank. It does not hold funds:
crypto settles from the payer to the freelancer in one transaction; fiat will
settle through licensed providers.

## MVP scope (this hackathon)
- Crypto links in ADA on preprod: create, share, pay, receipt, dashboard.
- Settlement enforced by an Aiken validator; confirmation verified on chain.
- Fiat designed but not integrated (no provider chosen).

## After the MVP
Ordered in [ROADMAP.md](ROADMAP.md). The product themes:
- **Get paid in dollars:** stablecoin links, then links priced in USD and paid
  in ADA at an on-chain oracle price.
- **Trust without trusting COBRO:** a public page that shows each link's
  on-chain terms, and a receipt token in the payer's wallet.
- **Fit how freelancers bill:** invoice references, printable receipts, several
  invoices paid with one signature, installments, agency accounts with shared
  control.
- **Reach:** sharing to chats with link previews, a hosted app, Spanish and
  English checkout, ADA Handle names, an embeddable pay button.
- **Fiat:** the first provider behind the existing adapter.

## Success measures (to instrument later)
Links created, share-to-payment conversion, time from open to confirmed,
failed payment reasons.
