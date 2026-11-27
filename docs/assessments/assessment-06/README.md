# Assessment 06 - FastAPI analytics service
`analytics/app.py` provides project health, overdue, cycle-time, workload, health, and readiness endpoints.
- Run: `cd analytics && pip install -r requirements.txt && uvicorn app:app --reload`
- Test: `pytest analytics/test_app.py`
- Authentication: X-Service-Key header.
