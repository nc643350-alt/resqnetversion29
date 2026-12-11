# RESQNET — Production Deployment Guide (Vercel + Render)

This guide covers deploying the **RESQNET** frontend to **Vercel** and the **FastAPI** backend to **Render** without breaking offline-first functionality.

---

## 1. Root Directories

| Component | Root Directory | Key Files |
| :--- | :--- | :--- |
| **Frontend (React + Vite)** | `frontend` | `frontend/package.json`, `frontend/vercel.json`, `frontend/vite.config.ts`, `frontend/public/sw.js` |
| **Backend (FastAPI + SQLite)** | `backend` | `backend/main.py`, `backend/database.py`, `backend/requirements.txt`, `backend/Procfile` |
| **Blueprint / Templates** | Repository Root | `render.yaml`, `.env.example`, `.gitignore` |

---

## 2. Production Build & Start Commands

### Frontend (Vercel)
- **Root Directory**: `frontend`
- **Framework Preset**: `Vite`
- **Install Command**: `npm install`
- **Build Command**: `npm run build` (`tsc -b && vite build`)
- **Output Directory**: `dist`

### Backend (Render)
- **Root Directory**: `backend`
- **Runtime**: `Python 3` (configured to `3.12.8` in `render.yaml`)
- **Build Command**: `pip install -r requirements.txt`
- **Start Command**: `uvicorn main:app --host 0.0.0.0 --port $PORT --workers 1`
- **Health Check Path**: `/api/health`

---

## 3. Environment Variables

Never commit `.env` files with real credentials. Use `.env.example` templates as references.

### Vercel (Frontend)
| Variable | Example Value | Purpose |
| :--- | :--- | :--- |
| `VITE_API_URL` | `https://resqnet-backend.onrender.com` | Public HTTPS URL of your Render backend (no trailing slash). |

### Render (Backend)
| Variable | Example Value | Purpose |
| :--- | :--- | :--- |
| `PORT` | *(Auto-injected by Render)* | Port that Uvicorn binds to (`0.0.0.0:$PORT`). |
| `ALLOWED_ORIGINS` | `https://your-resqnet-app.vercel.app` | Comma-separated frontend origins allowed by CORS. |
| `ALLOW_ORIGIN_REGEX` | `^https://.*\.vercel\.app$` | Allows Vercel preview URLs over HTTPS (optional; set empty to restrict strictly to `ALLOWED_ORIGINS`). |
| `DB_PATH` | `./resqnet.db` *(or `/var/data/resqnet.db` with Disk)* | SQLite database file path. Parent directory is created automatically. |

---

## 4. Database Persistence & Production Recommendations

Currently, RESQNET uses **SQLite** (`backend/database.py`) configured with WAL mode and a `busy_timeout`.

### Important Caveat on Render Free Tier
Render Free web services run on an **ephemeral filesystem**. Any data written to `./resqnet.db` will be lost whenever the service redeploys, restarts, or spins down after inactivity (and re-seeded with the 24 demo reports on next boot).

### Recommended Production Configurations
1. **Quick Persistent SQLite (Render Paid Instance + Persistent Disk)**:
   - Attach a Render **Persistent Disk** mounted at `/var/data`.
   - Set `DB_PATH=/var/data/resqnet.db` in Render Environment Variables.
   - Keep `--workers 1` on Uvicorn so there are no multi-process SQLite write-lock conflicts.
2. **Recommended Production Database (Zero-Ephemeral, Multi-Worker Safe)**:
   - For true production durability or horizontal scaling, migrate `backend/database.py` from `sqlite3` to **PostgreSQL** (e.g., **Render Managed PostgreSQL**, **Neon**, or **Supabase**).
   - Store the connection string in `DATABASE_URL` (never in `.env.example` or git) and use `psycopg` / SQLAlchemy with connection pooling.

---

## 5. HTTPS, IndexedDB & Service Worker Notes

- **IndexedDB (`resqnet_offline_db`)**: Requires a secure context (`https://` or `localhost`). Vercel serves all deployments over HTTPS automatically, so offline report queuing (`Pending` / `Sent` / `Failed`) and cached dashboard snapshots work natively.
- **Service Worker (`frontend/public/sw.js`)**:
  - Intercepts same-origin navigation and static asset requests (`index.html`, `/assets/*`, `/manifest.webmanifest`) so reloading the app while offline loads the UI shell cleanly.
  - Explicitly bypasses cross-origin Render API calls (`url.origin !== self.location.origin`) and `/api/*` routes so API requests are never served stale from the SW static cache.
  - `frontend/vercel.json` sets `Cache-Control: no-cache, no-store, must-revalidate` on `/sw.js` so users immediately receive Service Worker updates on new deployments.
- **Map Tiles**: Leaflet uses `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png` (HTTPS), preventing mixed-content errors on Vercel.

---

## 6. Step-by-Step Deployment Order

### Step 1: Push Repository to GitHub
Ensure `.gitignore` excludes `.env`, `backend/.venv/`, `backend/resqnet.db`, and `frontend/node_modules/`.

### Step 2: Deploy Backend on Render
1. In the Render Dashboard, choose **New + → Blueprint** (uses `render.yaml`) **or** **New + → Web Service**.
2. Connect your GitHub repository.
3. If configuring manually:
   - **Root Directory**: `backend`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `uvicorn main:app --host 0.0.0.0 --port $PORT --workers 1`
   - **Health Check Path**: `/api/health`
4. Deploy and copy your live backend URL (e.g. `https://resqnet-backend.onrender.com`).
5. Verify `https://resqnet-backend.onrender.com/api/health` returns `{"status": "ok", ...}`.

### Step 3: Deploy Frontend on Vercel
1. In the Vercel Dashboard, click **Add New → Project** and import the same repository.
2. Set **Root Directory** to `frontend`.
3. Confirm Framework Preset is **Vite**, Build Command is `npm run build`, and Output Directory is `dist`.
4. Add Environment Variable:
   - `VITE_API_URL` = `https://resqnet-backend.onrender.com` *(your Render URL from Step 2, without trailing slash)*.
5. Click **Deploy** and copy your live Vercel URL (e.g. `https://resqnet-hub.vercel.app`).

### Step 4: Finalize Backend CORS on Render
1. Go back to your Render service → **Environment**.
2. Update `ALLOWED_ORIGINS` to your exact Vercel production URL (e.g. `https://resqnet-hub.vercel.app`).
3. Save changes (Render will redeploy briefly with updated CORS headers).

---

## 7. Post-Deployment Verification Checklist

1. Open your Vercel URL (`https://...vercel.app`) and check **Settings → Backend API Target** confirms your Render HTTPS URL.
2. Confirm **Main Dashboard** loads the 24 seeded reports with zero CORS or mixed-content errors in browser DevTools.
3. Switch the **Network Simulator** (or browser DevTools Network tab) to **Offline**, submit a report, reload the page over HTTPS, verify the app shell loads from Service Worker and the report remains `Pending` in IndexedDB.
4. Restore connectivity to **Online** and confirm the report automatically syncs to your Render backend (`Sent`) and appears on the Coordinator Dashboard.
