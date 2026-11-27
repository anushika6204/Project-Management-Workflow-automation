# Assessment 12 - Testing strategy
Current tests cover API tenant isolation, stale update conflicts, idempotency, FastAPI authentication, analytics calculations, and streaming CSV processing.
- Node: `cd api && npm test`
- Python: `pytest analytics`
- Next: `cd frontend && npm test && npm run build`
- Playwright remains an external browser environment step and should run in CI with the application started.
- Python evidence: **4 passed** in the current workspace; full details in `docs/test-results.md`.
