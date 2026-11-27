# ER diagram

```mermaid
erDiagram
  ORGANIZATION ||--o{ MEMBERSHIP : contains
  USER ||--o{ MEMBERSHIP : belongs
  ORGANIZATION ||--o{ PROJECT : owns
  PROJECT ||--o{ MILESTONE : has
  PROJECT ||--o{ TASK : has
  MILESTONE o|--o{ TASK : groups
  USER o|--o{ TASK : assigned
  TASK ||--o{ COMMENT : has
  TASK ||--o{ ATTACHMENT : has
  TASK ||--o{ TASK_ACTIVITY : produces
  ORGANIZATION ||--o{ AUDIT_EVENT : records
```
