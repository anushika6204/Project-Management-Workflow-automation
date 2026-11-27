# Architecture

## System boundaries

- **Next.js**: presentation and role-specific navigation.
- **Express**: authoritative API for organizations, memberships, projects, tasks, comments, attachments, and audit activity.
- **PostgreSQL**: system of record for business entities and activity history.
- **FastAPI**: analytics and export processing. It does not duplicate authoritative task state.
- **Redis/BullMQ**: retryable notification and analytics jobs.
- **Object storage/email provider**: integration boundaries; sandbox adapters and secrets are documented as limitations.

## Concurrency control

Task updates use an integer `version` column and conditional update semantics. A stale version returns HTTP 409 rather than overwriting another user's changes. Activity and update commit in one database transaction in the production implementation.

## Idempotency

External-event and notification jobs use `event_id` or `idempotency-key` uniqueness. Retries receive the same result or no-op, preventing duplicate notifications.
