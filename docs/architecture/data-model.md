# Data model

Schema: `frontend/src/server/db/schema.ts`; migrations: `frontend/drizzle/`.

```mermaid
erDiagram
    payment_intents ||--o{ payment_attempts : has
    payment_intents ||--o{ payment_events : logs
    payment_intents {
        text id PK "on-chain intent id (crypto)"
        text settlement "crypto | fiat"
        text owner_key_hash "freelancer's payment key hash"
        text recipient "bech32 address"
        text asset
        int8 amount "base units"
        int8 fee
        text description "private, never on chain"
        timestamptz deadline
        text status
        text utxo_tx_hash
        int utxo_output_index
        text settled_tx_hash
        int version "compare-and-set"
    }
    payment_attempts {
        serial id PK
        text intent_id FK
        text provider_id
        text method
        text external_ref "tx hash or provider ref; unique with provider"
        text status "submitted | confirmed | failed"
        text failure_reason
    }
    payment_events {
        serial id PK
        text intent_id FK
        text type
        text from_status
        text to_status
        jsonb data
    }
    webhook_events {
        serial id PK
        text provider_id
        text event_id "unique with provider"
    }
```

## Entities from the brief, and why some are not tables

| Entity | Where it lives |
| --- | --- |
| User | No table. A freelancer is identified by their wallet's payment key hash, proven by signatures. Accounts (email, profile) arrive with fiat payouts, which need KYC through the provider. |
| PaymentIntent | `payment_intents`; for crypto, the terms are also on chain and the chain wins. |
| PaymentAttempt | `payment_attempts`. |
| PaymentEvent | `payment_events`, append-only. |
| WebhookEvent | `webhook_events`, for idempotency. |
| PaymentMethod, PaymentProvider | Code, not data: capabilities in `domain/capabilities.ts`. |
| Wallet | The CIP-30 wallet in the browser. COBRO stores no keys. |
| Payout | No table. Crypto pays the recipient directly in the settling transaction. Fiat payouts come with a provider. |

## What is public
Everything in an intent's on-chain datum is public: owner key hash, recipient
address, amount, fee, deadline. The description, attempts and events are only
in the database. No bank or personal data is stored on chain, ever.
