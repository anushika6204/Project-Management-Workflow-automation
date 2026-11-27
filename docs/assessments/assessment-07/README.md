# Assessment 07 - Real-time updates and job queues
BullMQ worker in `worker/` uses stable job IDs, exponential backoff, completed-job limits, and failed-job retention. API idempotency is implemented.
- Run: `cd worker && npm install && npm start`
- Retry evidence: repeated idempotency key and worker configuration.
