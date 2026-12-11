import math
from datetime import datetime, timezone
from typing import Tuple

from models import PriorityBreakdown, PriorityClassification

URGENCY_SCORES = {
    "Critical": 100.0,
    "High": 75.0,
    "Medium": 50.0,
    "Low": 25.0,
}


def parse_iso_utc(ts: str) -> datetime:
    cleaned = ts.strip()
    if cleaned.endswith("Z"):
        cleaned = cleaned[:-1] + "+00:00"
    dt = datetime.fromisoformat(cleaned)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def classify_priority(score: int) -> PriorityClassification:
    if score >= 80:
        return "CRITICAL"
    if score >= 60:
        return "HIGH"
    if score >= 35:
        return "MEDIUM"
    return "LOW"


def calculate_priority(
    urgency: str,
    people_affected: int,
    original_timestamp: str,
    assignment_status: str,
    now: datetime | None = None,
) -> PriorityBreakdown:
    ref_now = now or datetime.now(timezone.utc)
    urgency_score = URGENCY_SCORES.get(urgency, 25.0)
    people_score = min(100.0, round(22.0 * math.log1p(max(0, people_affected)), 1))

    try:
        created_dt = parse_iso_utc(original_timestamp)
        age_hours = max(0.0, (ref_now - created_dt).total_seconds() / 3600.0)
    except Exception:
        age_hours = 0.0

    if assignment_status == "Resolved":
        age_score = 0.0
    else:
        # Gradually increases priority as unresolved reports age over 24h
        age_score = min(100.0, round((age_hours / 24.0) * 100.0, 1))

    raw_score = 0.68 * urgency_score + 0.20 * people_score + 0.12 * age_score
    final_score = max(0, min(100, round(raw_score)))
    classification = classify_priority(final_score)

    return PriorityBreakdown(
        urgency_score=round(urgency_score, 1),
        people_score=people_score,
        age_score=age_score,
        age_hours=round(age_hours, 2),
        final_score=final_score,
        classification=classification,
    )


def evaluate_report_flags(
    original_timestamp: str,
    server_received_timestamp: str,
    last_updated_timestamp: str,
    assignment_status: str,
    now: datetime | None = None,
) -> Tuple[bool, float]:
    """Return (is_stale, arrival_delay_minutes)."""
    ref_now = now or datetime.now(timezone.utc)
    is_stale = False
    arrival_delay_minutes = 0.0

    try:
        orig_dt = parse_iso_utc(original_timestamp)
        recv_dt = parse_iso_utc(server_received_timestamp)
        upd_dt = parse_iso_utc(last_updated_timestamp)

        arrival_delay_minutes = round(max(0.0, (recv_dt - orig_dt).total_seconds() / 60.0), 1)
        hours_since_update = (ref_now - upd_dt).total_seconds() / 3600.0
        if assignment_status != "Resolved" and hours_since_update >= 3.0:
            is_stale = True
    except Exception:
        pass

    return is_stale, arrival_delay_minutes
