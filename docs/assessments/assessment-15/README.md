# Assessment 15 - Architecture and incident response
Architecture and incident drills are in `docs/architecture.md` and `docs/incident-drills.md`.
- Drills: database latency, Redis outage, duplicate jobs, email failure, stale updates, and cross-tenant access.
- Root-cause principle: capture request ID, tenant ID, dependency, version, and idempotency key.
