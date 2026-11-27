import csv
import json
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator


def read_activity(path: str) -> Iterator[dict]:
    with open(path, "r", encoding="utf-8", newline="") as source:
        reader = csv.DictReader(source)
        required = {"task_id", "status", "due_at"}
        if not reader.fieldnames or not required.issubset(reader.fieldnames):
            raise ValueError("CSV requires task_id, status, and due_at columns")
        for line_number, row in enumerate(reader, start=2):
            try:
                yield row
            except Exception as exc:
                raise ValueError(f"Invalid row {line_number}: {exc}") from exc


def produce_report(input_path: str, output_path: str) -> dict:
    counts = defaultdict(int)
    overdue = []
    now = datetime.now(timezone.utc)
    for row in read_activity(input_path):
        status = row["status"].strip().lower()
        counts[status] += 1
        due = datetime.fromisoformat(row["due_at"].replace("Z", "+00:00"))
        if status != "done" and due < now:
            overdue.append(row["task_id"])
    report = {"status_counts": dict(counts), "overdue_task_ids": overdue, "overdue_count": len(overdue)}
    destination = Path(output_path)
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report
