# WorkSphere

WorkSphere is a multi-tenant project-management and workflow-automation assessment implementation. It contains a Next.js frontend, Express business API, FastAPI analytics service, PostgreSQL schema, Redis/BullMQ worker, Docker Compose topology, tests, and assessment evidence.

## Quick start

1. Copy `.env.example` to `.env`.
2. Start containers: `docker compose up --build`.
3. Open `http://localhost:3000`.
4. API health: `http://localhost:3001/health`.
5. Analytics health: `http://localhost:8000/health`.

## Repository layout

- `frontend/` — Next.js App Router UI
- `api/` — Express REST API
- `analytics/` — FastAPI and streaming Python processor
- `database/` — PostgreSQL migrations
- `worker/` — BullMQ notification worker
- `docs/assessments/assessment-XX/` — separate evidence package for each assessment
- `docs/` — architecture, API, incidents, and submission evidence
- `.github/workflows/` — CI

## Node setup

```powershell
cd api
npm install
npm test
npm run dev
```

## Python setup

```powershell
python -m pip install -r analytics/requirements.txt
pytest analytics
```

## Tests

- API tests: `cd api && npm test`
- Analytics tests: `pytest analytics`
- Database integration: run migrations with Docker Compose

## Security and known limitations

The API demo enforces tenant context and optimistic task versions. Production authentication, persistent repositories, third-party providers, and hosted deployment require secrets and infrastructure. None are implemented with real credentials.

## Implementation status

- Implemented: authentication demo, RBAC middleware, tenant context, organizations, teams, invitations, projects, milestones, tasks, comments, attachment metadata, audit activity, optimistic locking, idempotent jobs, FastAPI analytics, streaming processor, Docker topology, and tests.
- In-memory limitation: Express business records are demo state and restart with the process. PostgreSQL migrations are included, but the service must be extended to use the `pg` repository layer for production persistence.
- Sandbox limitation: email/object storage/calendar/payment adapters are not connected to real providers and no real credentials are included.
- Deployment limitation: hosted DNS, TLS certificates, cloud secrets, monitoring, backup, restore evidence, and production approval gates require external infrastructure.
