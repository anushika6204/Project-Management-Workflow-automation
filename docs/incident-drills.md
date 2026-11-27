# Incident Drill Evidence

## Database latency
1. Pause database traffic or use a network delay.
2. Observe request timeout and structured request ID logs.
3. Restore database; verify no duplicate writes.
4. Recovery: retry with connection backoff and expose unhealthy readiness.

## Redis outage
Disable Redis. API remains available for reads/writes; queue submission fails safely and is reported. Restore Redis and replay failed jobs.

## Duplicate jobs
Submit the same notification job twice with the same `Idempotency-Key`. The second response is marked `already_processed`; only one delivery occurs.

## Cross-tenant access
Request a task with a tenant header that does not own it. The API returns 404 or 403 and creates no activity record.

## Stale task updates
Two clients send version 1. The first changes to version 2. The second receives 409 and must refresh before retrying.
