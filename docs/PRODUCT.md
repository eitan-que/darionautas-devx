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

## Success measures (to instrument later)
Links created, share-to-payment conversion, time from open to confirmed,
failed payment reasons.
