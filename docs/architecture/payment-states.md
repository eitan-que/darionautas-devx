# Payment intent states

Source of truth: `frontend/src/domain/intent-status.ts` (tested in
`intent-status.test.ts`). Every change is written with compare-and-set on the
row's `version` and appended to `payment_events`.

```mermaid
stateDiagram-v2
    [*] --> open: registered (intent found on chain)
    open --> processing: payment_submitted
    open --> succeeded: payment_confirmed (unreported payment found on chain)
    open --> expired: deadline_passed
    open --> cancelled: cancelled_by_owner
    processing --> succeeded: payment_confirmed
    processing --> open: payment_failed (no attempt left)
    expired --> succeeded: payment_confirmed (late)
    expired --> cancelled: cancelled_by_owner
    succeeded --> [*]
    cancelled --> [*]
```

## Situations and how they are handled

| Situation | Handling |
| --- | --- |
| Payer reports the same tx twice | One attempt per (provider, external ref); the second report changes nothing. |
| Payer reports a tx that does not pay this intent | Verified on chain; the attempt fails (`does_not_spend_intent`, `recipient_not_paid`, `fee_not_paid`) and the intent returns to `open`. |
| Tx reported but never included | After 15 min (TTL is 10 min) the attempt fails with `not_included`; the intent reopens. |
| Paid but never reported (payer closed the tab) | On read, the server checks whether the intent UTxO was spent and by what; a settling spend confirms the intent. |
| Owner cancels on chain | The spend does not settle, so the intent becomes `cancelled`. |
| Deadline passes while `processing` | Not expired: a payment may be in flight. Decided when the attempt resolves. |
| Confirmation arrives after `expired` | Accepted (`expired → succeeded`): money moved, the record must say so. On chain this cannot happen for crypto (the validator rejects late payments) but a fiat provider can confirm late. |
| Fiat confirmation after `cancelled` | Not applied; logged as `payment_confirmed_on_closed_intent` for a human (refund). |
| Repeated webhook delivery | `webhook_events` unique (provider, event id); a replay returns `duplicate`. If processing throws, the record is removed so the provider's retry is processed. |
| Two requests reconcile the same intent at once | Compare-and-set on `version`; the loser re-reads the row. |
| Chain provider down | Reconciliation is skipped and the stored state returned; the next read retries. |

## Why lazy reconciliation
There is no worker or queue (ADR 0002): reads of an intent (checkout, receipt,
dashboard) reconcile it. Pages poll while `processing`. A background job would
only be needed for notifications (e.g. email on payment), which do not exist yet
(planned: ROADMAP P2-5).
