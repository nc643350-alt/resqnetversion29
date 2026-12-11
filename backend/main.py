from contextlib import asynccontextmanager
from datetime import datetime, timezone
import os
import sqlite3
import uuid
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from database import db_session, init_db
from models import (
    ReportBatchSyncRequest,
    ReportCreate,
    ReportOut,
    ReportUpdate,
    SyncSingleResult,
    VolunteerOut,
)
from predictor import generate_predictive_insights
from scoring import calculate_priority, evaluate_report_flags, parse_iso_utc
from seed import seed_database


def row_to_report_out(row: sqlite3.Row, now: datetime | None = None) -> ReportOut:
    ref_now = now or datetime.now(timezone.utc)
    breakdown = calculate_priority(
        urgency=row["urgency"],
        people_affected=row["people_affected"],
        original_timestamp=row["original_timestamp"],
        assignment_status=row["assignment_status"],
        now=ref_now,
    )
    is_stale, delay_min = evaluate_report_flags(
        original_timestamp=row["original_timestamp"],
        server_received_timestamp=row["server_received_timestamp"],
        last_updated_timestamp=row["last_updated_timestamp"],
        assignment_status=row["assignment_status"],
        now=ref_now,
    )
    return ReportOut(
        id=row["id"],
        idempotency_key=row["idempotency_key"],
        reporter_name=row["reporter_name"],
        reporter_role=row["reporter_role"],
        category=row["category"],
        description=row["description"],
        people_affected=row["people_affected"],
        urgency=row["urgency"],
        latitude=row["latitude"],
        longitude=row["longitude"],
        location_name=row["location_name"] or "",
        image_data=row["image_data"],
        original_timestamp=row["original_timestamp"],
        server_received_timestamp=row["server_received_timestamp"],
        sync_status=row["sync_status"],
        assignment_status=row["assignment_status"],
        assigned_volunteer=row["assigned_volunteer"],
        assigned_volunteer_id=row["assigned_volunteer_id"],
        coordinator_notes=row["coordinator_notes"] or "",
        last_updated_timestamp=row["last_updated_timestamp"],
        priority_score=breakdown.final_score,
        priority_classification=breakdown.classification,
        priority_breakdown=breakdown,
        is_stale=is_stale,
        is_out_of_order=delay_min >= 5.0,
        arrival_delay_minutes=delay_min,
    )


def log_sync_event(
    conn: sqlite3.Connection,
    report_id: str,
    idempotency_key: str,
    event_type: str,
    detail: str,
) -> None:
    conn.execute(
        """
        INSERT INTO sync_events (report_id, idempotency_key, event_type, detail, created_at)
        VALUES (?, ?, ?, ?, ?)
        """,
        (report_id, idempotency_key, event_type, detail, datetime.now(timezone.utc).isoformat()),
    )


def upsert_report_with_idempotency(
    conn: sqlite3.Connection, payload: ReportCreate
) -> SyncSingleResult:
    now = datetime.now(timezone.utc)
    now_iso = now.isoformat()

    # 1. Duplicate Detection via idempotency_key (and primary ID fallback)
    existing = conn.execute(
        "SELECT * FROM reports WHERE idempotency_key = ?", (payload.idempotency_key,)
    ).fetchone()
    if existing is None and payload.id:
        existing = conn.execute(
            "SELECT * FROM reports WHERE id = ?", (payload.id,)
        ).fetchone()

    if existing is not None:
        report_out = row_to_report_out(existing, now)
        log_sync_event(
            conn,
            existing["id"],
            payload.idempotency_key,
            "DUPLICATE_IGNORED",
            f"Prevented duplicate insert for idempotency key {payload.idempotency_key}",
        )
        return SyncSingleResult(
            id=existing["id"],
            idempotency_key=payload.idempotency_key,
            status="duplicate_ignored",
            duplicate_ignored=True,
            is_out_of_order=report_out.is_out_of_order,
            report=report_out,
            message="Duplicate submission detected via idempotency key; existing record preserved.",
        )

    # 2. Check Out-of-Order Submission (original_timestamp older than latest server_received report)
    latest_row = conn.execute(
        "SELECT MAX(original_timestamp) as max_orig FROM reports"
    ).fetchone()
    is_out_of_order = False
    try:
        orig_dt = parse_iso_utc(payload.original_timestamp)
        if latest_row and latest_row["max_orig"]:
            max_orig_dt = parse_iso_utc(latest_row["max_orig"])
            if orig_dt < max_orig_dt:
                is_out_of_order = True
    except Exception:
        pass

    report_id = payload.id or f"RQN-{now.strftime('%Y')}-{str(uuid.uuid4())[:6].upper()}"
    conn.execute(
        """
        INSERT INTO reports (
            id, idempotency_key, reporter_name, reporter_role, category, description,
            people_affected, urgency, latitude, longitude, location_name, image_data,
            original_timestamp, server_received_timestamp, sync_status,
            assignment_status, assigned_volunteer, assigned_volunteer_id,
            coordinator_notes, last_updated_timestamp
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Sent', 'Unassigned', NULL, NULL, '', ?)
        """,
        (
            report_id,
            payload.idempotency_key,
            payload.reporter_name.strip(),
            payload.reporter_role.strip() or "Field Volunteer",
            payload.category,
            payload.description.strip(),
            payload.people_affected,
            payload.urgency,
            payload.latitude,
            payload.longitude,
            payload.location_name.strip(),
            payload.image_data,
            payload.original_timestamp,
            now_iso,
            now_iso,
        ),
    )

    inserted = conn.execute("SELECT * FROM reports WHERE id = ?", (report_id,)).fetchone()
    report_out = row_to_report_out(inserted, now)
    event_type = "SYNC_OUT_OF_ORDER" if is_out_of_order else "SYNC_CREATED"
    detail = (
        f"Report {report_id} synced out-of-order (original: {payload.original_timestamp}, server: {now_iso}); sorted chronologically by original timestamp."
        if is_out_of_order
        else f"Report {report_id} synchronized successfully."
    )
    log_sync_event(conn, report_id, payload.idempotency_key, event_type, detail)

    return SyncSingleResult(
        id=report_id,
        idempotency_key=payload.idempotency_key,
        status="created",
        duplicate_ignored=False,
        is_out_of_order=is_out_of_order or report_out.is_out_of_order,
        report=report_out,
        message=detail,
    )


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    with db_session() as conn:
        seed_database(conn, force_reset=False)
    yield


app = FastAPI(
    title="RESQNET API",
    description="Low-Connectivity Field Reporting & Disaster Response Hub API",
    version="1.0.0",
    lifespan=lifespan,
)

raw_origins = os.environ.get(
    "ALLOWED_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174",
)
allowed_origins = [
    origin.strip().rstrip("/")
    for origin in raw_origins.split(",")
    if origin.strip()
]
allow_origin_regex = os.environ.get(
    "ALLOW_ORIGIN_REGEX", r"^https://.*\.vercel\.app$"
).strip() or None

wildcard_only = allowed_origins == ["*"] and allow_origin_regex is None

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=allow_origin_regex,
    allow_credentials=not wildcard_only,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root_info() -> Dict[str, Any]:
    return {
        "service": "RESQNET API",
        "status": "running",
        "health_endpoint": "/api/health",
        "docs": "/docs",
    }


@app.get("/api/health")
def health_check() -> Dict[str, Any]:
    with db_session() as conn:
        total = conn.execute("SELECT COUNT(*) FROM reports").fetchone()[0]
    return {
        "status": "ok",
        "service": "RESQNET Backend",
        "server_time": datetime.now(timezone.utc).isoformat(),
        "total_reports": total,
    }


@app.get("/api/reports", response_model=List[ReportOut])
def list_reports(
    category: Optional[str] = Query(default=None),
    priority: Optional[str] = Query(default=None),
    assignment_status: Optional[str] = Query(default=None),
    location: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    date_from: Optional[str] = Query(default=None),
    date_to: Optional[str] = Query(default=None),
    sort_by: str = Query(default="priority"),
) -> List[ReportOut]:
    now = datetime.now(timezone.utc)
    with db_session() as conn:
        rows = conn.execute("SELECT * FROM reports").fetchall()

    results = [row_to_report_out(r, now) for r in rows]

    if category and category != "All":
        results = [r for r in results if r.category == category]
    if priority and priority != "All":
        results = [r for r in results if r.priority_classification == priority.upper()]
    if assignment_status and assignment_status != "All":
        results = [r for r in results if r.assignment_status == assignment_status]
    if location:
        loc_q = location.lower().strip()
        results = [r for r in results if loc_q in r.location_name.lower()]
    if search:
        q = search.lower().strip()
        results = [
            r
            for r in results
            if q in r.id.lower()
            or q in r.description.lower()
            or q in r.location_name.lower()
            or q in r.reporter_name.lower()
            or q in r.category.lower()
        ]
    if date_from:
        try:
            df = parse_iso_utc(date_from if "T" in date_from else f"{date_from}T00:00:00Z")
            results = [r for r in results if parse_iso_utc(r.original_timestamp) >= df]
        except Exception:
            pass
    if date_to:
        try:
            dt = parse_iso_utc(date_to if "T" in date_to else f"{date_to}T23:59:59Z")
            results = [r for r in results if parse_iso_utc(r.original_timestamp) <= dt]
        except Exception:
            pass

    if sort_by == "original_timestamp":
        results.sort(key=lambda r: r.original_timestamp, reverse=True)
    elif sort_by == "original_timestamp_asc":
        results.sort(key=lambda r: r.original_timestamp)
    elif sort_by == "people_affected":
        results.sort(key=lambda r: (r.people_affected, r.priority_score), reverse=True)
    elif sort_by == "last_updated":
        results.sort(key=lambda r: r.last_updated_timestamp, reverse=True)
    else:
        # Default: priority descending, unresolved before resolved, then original_timestamp
        results.sort(
            key=lambda r: (
                0 if r.assignment_status != "Resolved" else 1,
                -r.priority_score,
                r.original_timestamp,
            )
        )

    return results


@app.get("/api/reports/{report_id}", response_model=ReportOut)
def get_report(report_id: str) -> ReportOut:
    with db_session() as conn:
        row = conn.execute("SELECT * FROM reports WHERE id = ?", (report_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Report not found")
    return row_to_report_out(row)


@app.post("/api/reports", response_model=SyncSingleResult)
def create_report(payload: ReportCreate) -> SyncSingleResult:
    with db_session() as conn:
        return upsert_report_with_idempotency(conn, payload)


@app.post("/api/reports/sync")
def sync_reports_batch(payload: ReportBatchSyncRequest) -> Dict[str, Any]:
    results: List[SyncSingleResult] = []
    # Sort incoming batch chronologically by original_timestamp before processing
    ordered = sorted(payload.reports, key=lambda r: r.original_timestamp)
    with db_session() as conn:
        for item in ordered:
            results.append(upsert_report_with_idempotency(conn, item))

    created_count = sum(1 for r in results if r.status == "created")
    duplicate_count = sum(1 for r in results if r.duplicate_ignored)
    return {
        "synced_at": datetime.now(timezone.utc).isoformat(),
        "total_received": len(results),
        "created_count": created_count,
        "duplicate_count": duplicate_count,
        "results": [r.model_dump() for r in results],
    }


@app.patch("/api/reports/{report_id}", response_model=ReportOut)
def update_report(report_id: str, payload: ReportUpdate) -> ReportOut:
    now = datetime.now(timezone.utc)
    now_iso = now.isoformat()
    with db_session() as conn:
        existing = conn.execute("SELECT * FROM reports WHERE id = ?", (report_id,)).fetchone()
        if existing is None:
            raise HTTPException(status_code=404, detail="Report not found")

        # Out-of-order / stale update protection: never overwrite newer info with older update
        if payload.client_updated_at:
            try:
                client_dt = parse_iso_utc(payload.client_updated_at)
                current_dt = parse_iso_utc(existing["last_updated_timestamp"])
                if client_dt < current_dt:
                    log_sync_event(
                        conn,
                        report_id,
                        existing["idempotency_key"],
                        "STALE_UPDATE_REJECTED",
                        f"Rejected stale update ({payload.client_updated_at}) older than server state ({existing['last_updated_timestamp']}).",
                    )
                    raise HTTPException(
                        status_code=409,
                        detail=f"Out-of-order update rejected: client timestamp {payload.client_updated_at} is older than latest state {existing['last_updated_timestamp']}.",
                    )
            except HTTPException:
                raise
            except Exception:
                pass

        new_status = payload.assignment_status or existing["assignment_status"]
        new_vol_name = (
            payload.assigned_volunteer
            if payload.assigned_volunteer is not None
            else existing["assigned_volunteer"]
        )
        new_vol_id = (
            payload.assigned_volunteer_id
            if payload.assigned_volunteer_id is not None
            else existing["assigned_volunteer_id"]
        )
        # If volunteer assigned while still Unassigned, promote to Assigned automatically
        if (
            payload.assigned_volunteer
            and payload.assignment_status is None
            and existing["assignment_status"] == "Unassigned"
        ):
            new_status = "Assigned"

        new_notes = (
            payload.coordinator_notes
            if payload.coordinator_notes is not None
            else existing["coordinator_notes"]
        )
        new_urgency = payload.urgency or existing["urgency"]

        conn.execute(
            """
            UPDATE reports
            SET assignment_status = ?,
                assigned_volunteer = ?,
                assigned_volunteer_id = ?,
                coordinator_notes = ?,
                urgency = ?,
                last_updated_timestamp = ?
            WHERE id = ?
            """,
            (
                new_status,
                new_vol_name,
                new_vol_id,
                new_notes,
                new_urgency,
                now_iso,
                report_id,
            ),
        )

        # Update volunteer status if assigned/resolved
        if new_vol_id:
            active_for_vol = conn.execute(
                "SELECT COUNT(*) FROM reports WHERE assigned_volunteer_id = ? AND assignment_status IN ('Assigned', 'In Progress')",
                (new_vol_id,),
            ).fetchone()[0]
            vol_status = "Deployed" if active_for_vol > 0 else "Available"
            conn.execute("UPDATE volunteers SET status = ? WHERE id = ?", (vol_status, new_vol_id))

        updated = conn.execute("SELECT * FROM reports WHERE id = ?", (report_id,)).fetchone()
        return row_to_report_out(updated, now)


@app.get("/api/volunteers", response_model=List[VolunteerOut])
def list_volunteers() -> List[VolunteerOut]:
    with db_session() as conn:
        vols = conn.execute("SELECT * FROM volunteers ORDER BY name").fetchall()
        counts = {
            r["assigned_volunteer_id"]: r["cnt"]
            for r in conn.execute(
                """
                SELECT assigned_volunteer_id, COUNT(*) as cnt
                FROM reports
                WHERE assigned_volunteer_id IS NOT NULL
                  AND assignment_status IN ('Assigned', 'In Progress')
                GROUP BY assigned_volunteer_id
                """
            ).fetchall()
        }

    return [
        VolunteerOut(
            id=v["id"],
            name=v["name"],
            specialization=v["specialization"],
            phone=v["phone"],
            zone=v["zone"],
            status=v["status"],
            latitude=v["latitude"],
            longitude=v["longitude"],
            active_assignments=counts.get(v["id"], 0),
        )
        for v in vols
    ]


@app.get("/api/dashboard/summary")
def dashboard_summary() -> Dict[str, Any]:
    now = datetime.now(timezone.utc)
    with db_session() as conn:
        rows = conn.execute("SELECT * FROM reports").fetchall()

    reports = [row_to_report_out(r, now) for r in rows]
    total_reports = len(reports)
    critical_emergencies = sum(1 for r in reports if r.priority_classification == "CRITICAL")
    critical_unresolved = [
        r for r in reports if r.priority_classification == "CRITICAL" and r.assignment_status != "Resolved"
    ]
    unassigned_requests = [r for r in reports if r.assignment_status == "Unassigned"]
    assigned_requests = [r for r in reports if r.assignment_status in ("Assigned", "In Progress")]
    resolved_emergencies = [r for r in reports if r.assignment_status == "Resolved"]
    stale_reports = [r for r in reports if r.is_stale]
    old_unassigned = [
        r
        for r in reports
        if r.assignment_status == "Unassigned" and r.priority_breakdown.age_hours >= 4.0
    ]

    attention_map: Dict[str, Dict[str, Any]] = {}
    for r in reports:
        reasons: List[str] = []
        if r.priority_classification == "CRITICAL" and r.assignment_status != "Resolved":
            reasons.append("Critical unresolved emergency")
        if r.assignment_status == "Unassigned":
            reasons.append("Unassigned request")
        if r.is_stale:
            reasons.append("Not updated in 3+ hours")
        if r.priority_breakdown.age_hours >= 6.0 and r.assignment_status != "Resolved":
            reasons.append(f"Open for {round(r.priority_breakdown.age_hours, 1)}h")
        if reasons:
            attention_map[r.id] = {
                "report": r.model_dump(),
                "attention_reasons": reasons,
            }

    attention_required = sorted(
        attention_map.values(),
        key=lambda x: x["report"]["priority_score"],
        reverse=True,
    )

    return {
        "total_reports": total_reports,
        "critical_emergencies": critical_emergencies,
        "critical_unresolved_count": len(critical_unresolved),
        "assigned_count": len(assigned_requests),
        "unassigned_count": len(unassigned_requests),
        "resolved_count": len(resolved_emergencies),
        "stale_count": len(stale_reports),
        "old_unassigned_count": len(old_unassigned),
        "total_people_affected": sum(r.people_affected for r in reports if r.assignment_status != "Resolved"),
        "attention_required": attention_required[:12],
    }


@app.get("/api/analytics")
def analytics_overview() -> Dict[str, Any]:
    now = datetime.now(timezone.utc)
    with db_session() as conn:
        rows = conn.execute("SELECT * FROM reports").fetchall()
        vols = conn.execute("SELECT * FROM volunteers").fetchall()

    reports = [row_to_report_out(r, now) for r in rows]

    # 1. Requests by category + people affected
    cat_map: Dict[str, Dict[str, Any]] = {}
    for r in reports:
        if r.category not in cat_map:
            cat_map[r.category] = {"category": r.category, "count": 0, "people_affected": 0, "critical": 0}
        cat_map[r.category]["count"] += 1
        cat_map[r.category]["people_affected"] += r.people_affected
        if r.priority_classification == "CRITICAL":
            cat_map[r.category]["critical"] += 1
    by_category = sorted(cat_map.values(), key=lambda x: x["count"], reverse=True)

    # 2. Critical vs Non-critical
    critical_count = sum(1 for r in reports if r.priority_classification == "CRITICAL")
    high_count = sum(1 for r in reports if r.priority_classification == "HIGH")
    medium_count = sum(1 for r in reports if r.priority_classification == "MEDIUM")
    low_count = sum(1 for r in reports if r.priority_classification == "LOW")
    critical_vs_non = [
        {"name": "Critical (80-100)", "value": critical_count, "color": "#DC2626"},
        {"name": "High (60-79)", "value": high_count, "color": "#F59E0B"},
        {"name": "Medium (35-59)", "value": medium_count, "color": "#2563EB"},
        {"name": "Low (0-34)", "value": low_count, "color": "#16A34A"},
    ]

    # 3. Reports received over time (grouped by 4-hour chronological buckets from original_timestamp)
    timeline_buckets: Dict[str, Dict[str, Any]] = {}
    for r in sorted(reports, key=lambda x: x.original_timestamp):
        try:
            dt = parse_iso_utc(r.original_timestamp)
            bucket_hour = (dt.hour // 4) * 4
            label = dt.strftime(f"%m/%d {bucket_hour:02d}:00")
        except Exception:
            label = "Recent"
        if label not in timeline_buckets:
            timeline_buckets[label] = {"time": label, "reports": 0, "critical": 0, "people": 0}
        timeline_buckets[label]["reports"] += 1
        timeline_buckets[label]["people"] += r.people_affected
        if r.priority_classification in ("CRITICAL", "HIGH"):
            timeline_buckets[label]["critical"] += 1

    # 4. Resolved vs Unresolved
    resolved_n = sum(1 for r in reports if r.assignment_status == "Resolved")
    in_progress_n = sum(1 for r in reports if r.assignment_status == "In Progress")
    assigned_n = sum(1 for r in reports if r.assignment_status == "Assigned")
    unassigned_n = sum(1 for r in reports if r.assignment_status == "Unassigned")
    resolution_breakdown = [
        {"status": "Unassigned", "count": unassigned_n, "fill": "#DC2626"},
        {"status": "Assigned", "count": assigned_n, "fill": "#F59E0B"},
        {"status": "In Progress", "count": in_progress_n, "fill": "#2563EB"},
        {"status": "Resolved", "count": resolved_n, "fill": "#16A34A"},
    ]

    # 5. Assignment performance per volunteer team
    vol_perf = []
    for v in vols:
        v_reports = [r for r in reports if r.assigned_volunteer_id == v["id"]]
        vol_perf.append(
            {
                "volunteer": v["name"].split("—")[0].strip(),
                "full_name": v["name"],
                "active": sum(1 for r in v_reports if r.assignment_status in ("Assigned", "In Progress")),
                "resolved": sum(1 for r in v_reports if r.assignment_status == "Resolved"),
                "people_helped": sum(r.people_affected for r in v_reports),
            }
        )

    return {
        "by_category": by_category,
        "priority_distribution": critical_vs_non,
        "timeline": list(timeline_buckets.values()),
        "resolution_breakdown": resolution_breakdown,
        "resolved_vs_unresolved": [
            {"name": "Resolved", "value": resolved_n, "color": "#16A34A"},
            {"name": "Unresolved", "value": len(reports) - resolved_n, "color": "#DC2626"},
        ],
        "assignment_performance": vol_perf,
        "total_people_affected": sum(r.people_affected for r in reports),
    }


@app.get("/api/predictions")
def get_predictions() -> Dict[str, Any]:
    with db_session() as conn:
        return generate_predictive_insights(conn)


@app.get("/api/sync-events")
def get_sync_events(limit: int = Query(default=40, ge=1, le=200)) -> List[Dict[str, Any]]:
    with db_session() as conn:
        rows = conn.execute(
            "SELECT * FROM sync_events ORDER BY id DESC LIMIT ?", (limit,)
        ).fetchall()
    return [dict(r) for r in rows]


@app.post("/api/demo/reset")
def reset_demo_data() -> Dict[str, Any]:
    with db_session() as conn:
        seed_database(conn, force_reset=True)
        count = conn.execute("SELECT COUNT(*) FROM reports").fetchone()[0]
    return {"status": "reset", "reports_seeded": count}


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("PORT", "8000"))
    uvicorn.run("main:app", host="0.0.0.0", port=port)
