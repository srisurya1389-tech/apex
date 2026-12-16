# DEPLOYMENT GUIDE — APEX TYRE LAB

This guide covers local development startup, production build generation, environment variables, database setup (SQLite & Supabase PostgreSQL 17), reverse-proxy deployment, and health verification.

---

## 1. Prerequisites

- **Python:** 3.11+ (tested on Python `3.14.6` on Windows 11)
- **Node.js & npm:** Node 20+ and npm (for Vite + TypeScript frontend)
- **Optional PostgreSQL:** Supabase PostgreSQL 17 project or self-hosted Postgres instance

---

## 2. Repository & Environment Configuration

Copy the appropriate template and configure only the variables you need. **Never commit `.env` or `backend/.env` to version control.** (`.gitignore` excludes `.env`, `**/.env`, `*.db`, `.fastf1-cache/`, `*.log`, and `*.zip`.)

### Supported Environment Variables (`.env.example` / `backend/.env.example`)

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `FASTF1_CACHE` | `.fastf1-cache` | Directory for FastF1 HTTP/telemetry disk cache |
| `APEX_CACHE_TTL_S` | `21600` | TTL in seconds (`6h`) for cached session rows in SQLAlchemy DB |
| `APEX_DB_PATH` | `apex_lab.db` | Local SQLite database path when `DATABASE_URL` is unset |
| `DATABASE_URL` | *(unset)* | PostgreSQL connection string (`postgresql+psycopg://postgres:[PASSWORD]@db.[REF].supabase.co:5432/postgres?sslmode=require`) |
| `SUPABASE_URL` | *(optional)* | Supabase project URL reported by `/api/health` status check |
| `SUPABASE_PUBLISHABLE_KEY` | *(optional)* | Supabase public publishable key (never use `service_role` in frontend) |
| `SUPABASE_SCHEMA` | `apex_tyre_lab` | Isolated PostgreSQL schema for APEX TYRE LAB tables |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed browser origins for FastAPI CORS middleware |

---

## 3. Database Setup

### Option A: Zero-Config Local SQLite (Default)
Leave `DATABASE_URL` unset. On FastAPI startup (`app/db.py`), SQLAlchemy automatically initializes `backend/apex_lab.db` with `cached_lap_sessions`, `saved_analyses`, and `session_load_jobs`.

### Option B: Supabase PostgreSQL 17 (`apex_tyre_lab` Schema)
1. Apply the RLS-enabled schema migration in `backend/supabase/migrations/001_apex_tyre_lab_schema.sql` against your Supabase Postgres database (via Supabase SQL Editor or MCP migration tool). This creates `circuits_catalog` (seeded with 14 GP rows), `cached_lap_sessions`, `saved_reports`, and `session_load_jobs` inside the isolated `apex_tyre_lab` schema.
2. Add `DATABASE_URL=postgresql+psycopg://...` inside `backend/.env` (never commit secrets).
3. Restart Uvicorn; verify via `GET /api/health` and `GET /api/supabase/status`. If PostgreSQL is unreachable, cache reads/writes degrade gracefully without crashing analytics requests.

---

## 4. Installation & Local Development Startup (Windows PowerShell)

### Backend Setup & Dev Server
```powershell
cd APEX-TYRE-LAB\backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### Frontend Setup & Dev Server
```powershell
cd APEX-TYRE-LAB\frontend
npm install
npm run dev
```

Vite serves the dashboard at `http://localhost:5173/` and proxies `/api/*` requests to `http://127.0.0.1:8000` (`frontend/vite.config.ts`).

---

## 5. Production Build & Server Deployment

### 1. Build Frontend Static Bundle
```powershell
cd APEX-TYRE-LAB\frontend
npm run build
```
This runs `tsc --noEmit && vite build` cleanly and generates static assets in `APEX-TYRE-LAB/frontend/dist/` (`index.html` + hashed JS/CSS assets).

### 2. Run Backend in Production Mode
Remove `--reload` and bind behind your reverse proxy or process manager (or use multiple workers when backed by Postgres):
```powershell
cd APEX-TYRE-LAB\backend
set CORS_ORIGINS=https://your-domain.example
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 2
```
> Note: On multi-worker deployments, background session jobs (`session_load_jobs`) stored in PostgreSQL allow consistent status polling across workers; single-worker Uvicorn is recommended if using local SQLite fallback to avoid write lock contention.

### 3. Single-Origin Reverse Proxy Pattern (Recommended)
Because the frontend calls relative `/api/...` routes directly, serve `frontend/dist/` statically via Nginx/Caddy/Vercel Rewrites and forward `/api/*` to the FastAPI Uvicorn upstream:

```nginx
server {
    listen 80;
    root /var/www/apex-tyre-lab/dist;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:8000/api/;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

---

## 6. Post-Deployment Health Checks

Verify startup and integration status with the following requests:
1. `GET /api/health` — Expect HTTP `200`, `{"status": "ok", "database": {..., "backend": "sqlite"|"postgresql"}}`.
2. `GET /api/supabase/status` — Verifies Supabase project config metadata and expected schema tables.
3. `GET /api/degradation?source=simulated&season=2024&event=British%20Grand%20Prix&session=R&driver=VER` — Verifies regression math & `+5` forecast output (`200`).
4. `GET /api/openf1/session-insights?source=fastf1&season=2024&event=British%20Grand%20Prix&session=R&driver=VER` — Verifies external OpenF1 HTTPS connectivity (or clean simulated fallback when offline).
5. `POST /api/reports/generate` — Verifies binary PDF rendering (`%PDF...` header, ReportLab) and CSV generation.
