import os
from datetime import datetime
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(title="WorkSphere Analytics", version="1.0")

class TaskActivity(BaseModel):
    task_id: str = Field(min_length=1)
    status: str
    assignee_id: str | None = None
    cycle_started_at: datetime | None = None
    completed_at: datetime | None = None
    due_at: datetime | None = None

class AnalyticsRequest(BaseModel):
    organization_id: str = Field(min_length=1)
    tasks: list[TaskActivity]

def require_service_key(x_service_key: str | None) -> None:
    if x_service_key != os.getenv("SERVICE_API_KEY", "replace-with-a-random-service-key"):
        raise HTTPException(status_code=401, detail="Invalid service credentials")

@app.get("/health")
def health():
    return {"status": "ok"}

@app.get("/ready")
def ready():
    return {"status": "ready"}

@app.post("/api/v1/analytics")
def analyze(payload: AnalyticsRequest, x_service_key: str | None = Header(default=None)):
    require_service_key(x_service_key)
    now = datetime.now(payload.tasks[0].due_at.tzinfo if payload.tasks and payload.tasks[0].due_at else None)
    overdue = sum(1 for task in payload.tasks if task.due_at and task.due_at < now and task.status != "done")
    completed = [task for task in payload.tasks if task.completed_at and task.cycle_started_at]
    cycle_times = [(task.completed_at - task.cycle_started_at).total_seconds() / 3600 for task in completed]
    workload: dict[str, int] = {}
    for task in payload.tasks:
        if task.status != "done" and task.assignee_id:
            workload[task.assignee_id] = workload.get(task.assignee_id, 0) + 1
    return {
        "organization_id": payload.organization_id,
        "project_health": "at_risk" if overdue else "healthy",
        "overdue_tasks": overdue,
        "average_cycle_time_hours": round(sum(cycle_times) / len(cycle_times), 2) if cycle_times else 0,
        "workload": workload
    }
