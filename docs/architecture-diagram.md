# Architecture diagram

```mermaid
flowchart LR
  Browser -->|HTTPS| Frontend[Next.js]
  Frontend -->|JWT + tenant header| API[Express API]
  API -->|SQL transactions| Postgres[(PostgreSQL)]
  API -->|enqueue| Redis[(Redis)]
  Redis --> Worker[BullMQ Worker]
  Worker --> Email[Email provider sandbox]
  API -->|service key| Analytics[FastAPI]
  Analytics --> Postgres
```

# Data-flow: task update

```mermaid
sequenceDiagram
  participant U as Browser
  participant F as Next.js
  participant A as Express
  participant D as PostgreSQL
  U->>F: Edit task
  F->>A: PUT /tasks/:id with access token and version
  A->>D: Validate tenant and compare version
  alt Stale version
    D-->>A: No matching row
    A-->>F: 409 Conflict
  else Current version
    D-->>A: Updated row and audit event
    A-->>F: 200 Updated task
  end
```
