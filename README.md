# RESQNET — Low-Connectivity Field Reporting & Response Hub

RESQNET is an offline-first disaster response and field reporting platform engineered for floods, cyclones, and emergency operations where cellular/internet connectivity is intermittent or unavailable.

Field volunteers can submit emergency reports with GPS coordinates and photos completely offline (persisted in **IndexedDB** + cached via **Service Worker**), monitor synchronization queues (`Pending`, `Sent`, `Failed`), and track coordinator response. Coordinators and administrators triage emergencies using an **Intelligent Priority Scoring Engine (0–100)**, **Duplicate Idempotency Protection**, **Out-of-Order Chronological Ordering**, an interactive **Leaflet Disaster Map**, **Recharts Analytics**, and a **Predictive Demand & Risk Forecasting Engine**.

---

## Technology Stack

### Frontend
- **React 18 + TypeScript + Vite**
- **Tailwind CSS v4**
- **Lucide React** icons
- **Recharts** analytics & predictive charts
- **Leaflet + OpenStreetMap** live disaster map
- **IndexedDB** (`resqnet_offline_db`) for zero-loss offline report storage and caching
- **Service Worker** (`public/sw.js`) for app shell caching & background sync signaling

### Backend
- **Python FastAPI + Uvicorn**
- **SQLite** (`backend/resqnet.db`) with WAL mode & idempotency unique index
- **Pydantic v2** validation

---

## Project Structure

```
Aquag/
├── backend/
│   ├── main.py             # FastAPI endpoints, idempotent sync, out-of-order handling
│   ├── database.py         # SQLite schema & connection session manager
│   ├── models.py           # Pydantic schemas & enums
│   ├── scoring.py          # Intelligent Priority Scoring (Urgency + People + Age)
│   ├── predictor.py        # Predictive Demand & High-Risk Zone Forecasting Engine
│   ├── seed.py             # 24 realistic sample reports, 8 volunteers, historical telemetry
│   └── requirements.txt
├── frontend/
│   ├── public/
│   │   ├── sw.js           # Service Worker for offline shell caching
│   │   └── manifest.webmanifest
│   ├── src/
│   │   ├── context/ResqnetContext.tsx
│   │   ├── lib/
│   │   │   ├── api.ts
│   │   │   ├── idb.ts
│   │   │   └── networkSimulator.ts
│   │   ├── components/
│   │   │   ├── Layout.tsx
│   │   │   ├── ReportDetailModal.tsx
│   │   │   ├── StatusBadges.tsx
│   │   │   └── ToastContainer.tsx
│   │   └── pages/          # All 11 application pages
│   └── package.json
└── README.md
```

---

## Installation & Setup

### 1. Start the Backend (FastAPI + SQLite)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```
On first startup, the backend automatically initializes `resqnet.db` and seeds **24 realistic disaster reports**, **8 volunteer units**, and **historical zone telemetry**.
Interactive API docs are available at `http://127.0.0.1:8000/docs`.

### 2. Start the Frontend (React + Vite)
In a separate terminal:
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. Vite proxies `/api/*` requests directly to `http://127.0.0.1:8000`.

---

## Backend REST API Documentation

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health check, server time, and report count |
| `GET` | `/api/reports` | List reports with filters (`category`, `priority`, `assignment_status`, `location`, `search`, `date_from`, `date_to`, `sort_by`) |
| `GET` | `/api/reports/{id}` | Retrieve single report with full priority breakdown |
| `POST` | `/api/reports` | Submit a single report with idempotency duplicate check |
| `POST` | `/api/reports/sync` | Batch-sync offline reports chronologically with `idempotency_key` deduplication |
| `PATCH` | `/api/reports/{id}` | Assign volunteer, update status (`Unassigned`, `Assigned`, `In Progress`, `Resolved`), or notes; rejects stale updates (`409`) |
| `GET` | `/api/dashboard/summary` | Overview KPIs and Attention Required alerts |
| `GET` | `/api/volunteers` | Field volunteer units with active caseloads |
| `GET` | `/api/analytics` | Aggregated Recharts series (categories, timeline, performance, resolution) |
| `GET` | `/api/predictions` | Forecasted Food/Water/Medical/Shelter demand surges, confidence scores, and high-risk zones |
| `GET` | `/api/sync-events` | Audit trail of sync creations, ignored duplicates, out-of-order arrivals, and rejected stale updates |
| `POST` | `/api/demo/reset` | Reset and reseed the 24 demonstration reports |

---

## How to Demonstrate Offline Functionality (Hackathon Scenario)

1. Open **Network Simulator** (or use the quick `Sim:` bar in the top header) and switch connectivity to **OFFLINE**.
2. Go to **Submit Emergency Report** and use the quick-fill buttons (or enter manually) to submit three reports:
   - Critical Medical emergency affecting **15** people
   - Drinking water shortage affecting **50** people
   - Rescue request affecting **8** people
3. Observe the red **OFFLINE MODE ACTIVE** banner — all 3 reports are saved immediately to **IndexedDB** without failing or losing data.
4. Open **Offline Sync Queue** to confirm all 3 reports appear with status **PENDING**.
5. Switch the Network Simulator back to **ONLINE**.
6. Watch RESQNET automatically flush the IndexedDB queue to `/api/reports/sync`: all 3 reports transition to **SENT**, receive server timestamps, and appear on the **Main Dashboard** and **Emergency Reports** table with calculated Priority Scores (`0–100`).
7. **Duplicate Prevention Demo**: In **Offline Sync Queue**, click **Test Duplicate Resend** on any `Sent` report — the backend detects the matching `idempotency_key` and logs `DUPLICATE_IGNORED` without creating duplicate records.
8. **Out-of-Order & Stale Protection Demo**: Use the backdate selector in **Submit Emergency Report** to submit an older report while online (sorted chronologically by `original_timestamp`), or click **Test Stale Update Protection** inside any report detail modal to see the server reject an older overwrite (`409 Conflict`).
9. **Predictive Risk & Resource Demo**: Check the **Main Dashboard**, **Live Disaster Map** (dashed indigo Predicted Risk Zones), and **Analytics & Forecasts** for forecasted demand surges clearly distinguished from confirmed reports.
