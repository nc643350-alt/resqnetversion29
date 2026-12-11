import os
import sqlite3
from contextlib import contextmanager
from typing import Iterator

DB_PATH = os.environ.get(
    "DB_PATH",
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "resqnet.db"),
)


def get_connection() -> sqlite3.Connection:
    db_dir = os.path.dirname(os.path.abspath(DB_PATH))
    if db_dir:
        os.makedirs(db_dir, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=30.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA busy_timeout=5000;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


@contextmanager
def db_session() -> Iterator[sqlite3.Connection]:
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    with db_session() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS reports (
                id TEXT PRIMARY KEY,
                idempotency_key TEXT UNIQUE NOT NULL,
                reporter_name TEXT NOT NULL,
                reporter_role TEXT DEFAULT 'Field Volunteer',
                category TEXT NOT NULL,
                description TEXT NOT NULL,
                people_affected INTEGER NOT NULL CHECK(people_affected >= 0),
                urgency TEXT NOT NULL CHECK(urgency IN ('Low', 'Medium', 'High', 'Critical')),
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                location_name TEXT DEFAULT '',
                image_data TEXT,
                original_timestamp TEXT NOT NULL,
                server_received_timestamp TEXT NOT NULL,
                sync_status TEXT DEFAULT 'Sent',
                assignment_status TEXT DEFAULT 'Unassigned' CHECK(assignment_status IN ('Unassigned', 'Assigned', 'In Progress', 'Resolved')),
                assigned_volunteer TEXT,
                assigned_volunteer_id TEXT,
                coordinator_notes TEXT DEFAULT '',
                last_updated_timestamp TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_reports_original_ts ON reports(original_timestamp DESC);
            CREATE INDEX IF NOT EXISTS idx_reports_category ON reports(category);
            CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(assignment_status);
            CREATE INDEX IF NOT EXISTS idx_reports_idempotency ON reports(idempotency_key);

            CREATE TABLE IF NOT EXISTS volunteers (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                specialization TEXT NOT NULL,
                phone TEXT NOT NULL,
                zone TEXT NOT NULL,
                status TEXT DEFAULT 'Available',
                latitude REAL NOT NULL,
                longitude REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS historical_telemetry (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                zone_name TEXT NOT NULL,
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                hours_ago INTEGER NOT NULL,
                category TEXT NOT NULL,
                report_count INTEGER NOT NULL,
                people_affected INTEGER NOT NULL,
                avg_urgency_score REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS sync_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                report_id TEXT NOT NULL,
                idempotency_key TEXT NOT NULL,
                event_type TEXT NOT NULL,
                detail TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            """
        )
