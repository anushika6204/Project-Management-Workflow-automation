# Assessment 08 - Third-party integrations
Integration boundaries are documented in `docs/architecture.md`. Webhook signature verification and sandbox provider adapters should use provider SDK secrets; no real credentials or mock live deliveries are included.
- Required adapters: email, object storage, calendar/webhook.
- Idempotency: `processed_events` and HTTP idempotency key.
