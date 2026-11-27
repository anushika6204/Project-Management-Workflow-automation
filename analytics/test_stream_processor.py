import csv
from datetime import datetime, timedelta, timezone
from pathlib import Path
from stream_processor import produce_report

def test_stream_report(tmp_path: Path):
    source = tmp_path / "activity.csv"
    with source.open("w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=["task_id", "status", "due_at"])
        writer.writeheader()
        writer.writerow({"task_id": "t1", "status": "todo", "due_at": (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()})
        writer.writerow({"task_id": "t2", "status": "done", "due_at": (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()})
    report = produce_report(str(source), str(tmp_path / "report.json"))
    assert report["overdue_count"] == 1
