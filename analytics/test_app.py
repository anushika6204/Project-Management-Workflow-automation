from fastapi.testclient import TestClient
from app import app
import os

os.environ.setdefault("SERVICE_API_KEY", "replace-with-a-random-service-key")

client = TestClient(app)

def test_health():
    assert client.get("/health").status_code == 200

def test_analytics_requires_service_key():
    response = client.post("/api/v1/analytics", json={"organization_id": "org-1", "tasks": []})
    assert response.status_code == 401

def test_analytics_calculates_result():
    response = client.post(
        "/api/v1/analytics",
        headers={"x-service-key": "replace-with-a-random-service-key"},
        json={"organization_id": "org-1", "tasks": [{"task_id": "t1", "status": "todo", "assignee_id": "u1"}]}
    )
    assert response.status_code == 200
    assert response.json()["project_health"] == "healthy"
