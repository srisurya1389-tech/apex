# APEX TYRE LAB

Formula 1 Tyre Degradation Analytics, Race Strategy Simulator, Performance Intelligence & 10-Module Mathematics Engine built with **FastAPI**, **Supabase PostgreSQL / SQLAlchemy (SQLite fallback)**, **OpenF1 + FastF1**, **bacinger/f1-circuits GeoJSON**, **ReportLab**, **React**, **TypeScript**, **Tailwind CSS**, and **Recharts**.

---

## 1. Windows 11 Setup (PowerShell)

### Prerequisites
- **Python 3.11+** (tested with Python 3.14)
- **Node.js 20+** and **npm**
- Windows PowerShell

### Terminal 1 — Backend (FastAPI + SQLite + ReportLab)
```powershell
cd APEX-TYRE-LAB\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

> Note: If PowerShell execution policy blocks activation, run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` in that window, or invoke `.\.venv\Scripts\python.exe` directly without activating.

### Terminal 2 — Frontend (Vite + React + Tailwind CSS)
```powershell
cd APEX-TYRE-LAB\frontend
npm install
npm run dev
```

### URLs
- **Web Dashboard:** http://localhost:5173/
- **Interactive Swagger API Docs:** http://127.0.0.1:8000/docs

### Running Tests & Type-Check Build
```powershell
# Backend test suite (with mocked FastF1, SQLite persistence, all 10 math modules & PDF/CSV exports)
cd APEX-TYRE-LAB\backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend TypeScript check + production Vite bundle
cd APEX-TYRE-LAB\frontend
npm run build
```

---

## 2. Data Labelling & FastF1 Limitations

Every API payload and UI view distinguishes between four data categories:
- **Real (`fastf1`)**: Loaded from FastF1 telemetry with local disk caching (`backend/.fastf1-cache`) and SQLite lap caching (`CachedLapSession`).
- **Simulated (`simulated`)**: Deterministic synthetic lap, telemetry, and track-coordinate data generated offline (`backend/app/data/simulated.py`).
- **Model-Estimated**: Regression slopes ($T = T_0 + kL$ and multivariate $T = b_0 + b_1 L + b_2 L^2 + b_3 F + b_4 W$) fitted cleanly via OLS with outlier exclusion toggles.
- **SIMULATION**: Race strategy comparisons (`POST /api/strategy/simulate`) are model projections, **not** official team strategy telemetry.

### FastF1 Operational Limitations
1. **Network & Upstream Dependency**: Downloading live seasons/events/telemetry requires internet access to F1/Ergast endpoints. When offline or rate-limited, the backend logs the failure, falls back gracefully to clearly labelled `simulated` data, and flags `fallback: true`.
2. **Initial Cold-Load Latency**: First-time FastF1 session downloads (especially telemetry channels) can take 10–40 seconds. Use `POST /api/sessions/load` and poll `GET /api/sessions/load/{job_id}` for slow background loads; subsequent calls hit `.fastf1-cache` and SQLite.
3. **Confounded Degradation Slope ($k$)**: Even after excluding pit, safety-car, and traffic spikes (>3 robust MAD $\sigma$), linear slope $k$ represents observed lap-time trend per lap of tyre age and still embeds residual fuel burn and track evolution.

---

## 3. API Endpoints Reference

| Group | Method & Path | Purpose |
| :--- | :--- | :--- |
| **Health & Metadata** | `GET /api/health` | Service health check |
| | `GET /api/seasons` | Supported F1 seasons |
| | `GET /api/events?season=&source=` | Grand Prix calendar & circuit metadata |
| | `GET /api/sessions?season=&event=` | Session options (`R`, `Q`, `FP1`–`FP3`, `S`) |
| | `GET /api/drivers?source=&season=&event=&session=` | Driver list |
| | `GET /api/stints?source=&season=&event=&session=&driver=&compound=` | Stint breakdown options |
| **Async Loading** | `POST /api/sessions/load` | Enqueue background session load |
| | `GET /api/sessions/load/{job_id}` | Poll background load job status |
| **Laps & Degradation** | `GET /api/laps` | Filtered lap rows + source/fallback status |
| | `GET /api/degradation?exclude_outliers=true` | Simple linear (`T0 + kL`) & multivariate OLS (`b0..b4`), SEs, $R^2$, residuals, collinearity warning & assumptions |
| **Telemetry & Circuits** | `GET /api/telemetry` | Stint metrics & lap timing |
| | `GET /api/telemetry/lap` | Distance-normalized speed, throttle, brake, RPM & gear channels |
| | `GET /api/telemetry/compare` | Two-driver / two-lap delta overlay |
| | `GET /api/circuits` | Reference circuit parameters |
| | `GET /api/circuit/track` | Track X/Y coordinates, sector boundaries & speed profile |
| **Strategy & PCA** | `POST /api/strategy/simulate` | Multi-strategy form simulation with custom slopes & plain-English explanation (`SIMULATION`) |
| | `GET /api/performance/pca?variables=` | Driver & compound stats, distributions, covariance/correlation matrices, Eigen/SVD PCA & plain-English summary |
| **Mathematics Engine** | `POST /api/math/vectors` | Module 1: Scalars, magnitudes, dot/cross product, projection, angle |
| | `POST /api/math/vector-spaces` | Module 2: Basis, span, linear independence, target span test |
| | `POST /api/math/matrices` | Module 3: Determinant, rank, nullity, trace, transpose, inverse, product |
| | `POST /api/math/linear-transformations` | Module 4: Kernel, image, rank-nullity, $T(v)$, composition, inverse, change of basis $P^{-1}AP$ |
| | `POST /api/math/linear-systems` | Module 5: Gaussian, Gauss-Jordan, LU (`PA=LU`), Jacobi & Gauss-Seidel |
| | `POST /api/math/eigenvalues` | Module 6: Characteristic polynomial, eigenvalues, eigenvectors, invariants |
| | `POST /api/math/theory-equations-1` | Module 7: Polynomial roots, complete Vieta relations, translation/scale/reciprocal/depression |
| | `POST /api/math/theory-equations-2` | Module 8: Descartes' rule of signs, Cauchy/Lagrange/Fujiwara bounds, Sturm root counting |
| | `POST /api/math/reciprocal` | Module 9: Type I/II classification, $y = x + 1/x$ solver, reciprocal pairs & harmonic speed |
| | `POST /api/math/svd` | Module 10: $A = U \Sigma V^T$, Frobenius error & rank-$k$ energy retention |
| | `POST /api/math/polynomials` & `/least-squares` | Auxiliary polynomial curve fit & QR least-squares |
| **Reports & Exports** | `GET /api/reports` | List SQLite saved analysis snapshots |
| | `POST /api/reports` | Save analysis snapshot to SQLite |
| | `DELETE /api/reports/{report_id}` | Delete a saved snapshot |
| | `GET /api/reports/export.csv` | Direct CSV export of filtered laps + degradation models |
| | `POST /api/reports/generate` | Generate & download styled **ReportLab PDF** or combined **CSV**, optionally archiving metadata to SQLite |

---

## 4. Environment Configuration & Documentation Suite

Configure optional backend settings via `backend/.env` (see `.env.example` / `backend/.env.example`):
- `FASTF1_CACHE`: Disk cache folder (default `.fastf1-cache`)
- `APEX_CACHE_TTL_S`: Cached session TTL in seconds (default `21600`)
- `APEX_DB_PATH` / `DATABASE_URL`: Local SQLite fallback or Supabase PostgreSQL 17 connection URL
- `CORS_ORIGINS`: Comma-separated allowed frontend origins (default `http://localhost:5173,http://127.0.0.1:5173`)

### Engineering & Academic Documentation
- [FINAL_PROJECT_DOCUMENTATION.md](./FINAL_PROJECT_DOCUMENTATION.md) — System overview, architecture, data pipeline & limitations
- [FINAL_TESTING_REPORT.md](./FINAL_TESTING_REPORT.md) — Backend, frontend build, API endpoint, mathematical & browser test evidence
- [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) — Local, production build, environment & reverse-proxy deployment instructions
- [MATHEMATICS_IMPLEMENTATION_MAPPING.md](./MATHEMATICS_IMPLEMENTATION_MAPPING.md) — Syllabus mapping across all 10 modules & F1 analytics
- [PROJECT_DEMO_GUIDE.md](./PROJECT_DEMO_GUIDE.md) — Step-by-step live demonstration & viva walkthrough

### Third-Party Data & Attribution
- **FastF1** (MIT License), **OpenF1 API** (CC BY-NC-SA 4.0 / public API), and **bacinger/f1-circuits** GeoJSON tracks (MIT License).

