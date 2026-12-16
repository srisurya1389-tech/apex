# APEX TYRE LAB — System Architecture

## High-Level Overview

```
React / TypeScript SPA (Vite :5173)
  ├── layouts/MainLayout.tsx      <-- Global TopBar filters, data-source state, Outlet context
  ├── pages/*                     <-- 8 route views (/command, /degradation, /telemetry,
  │                                   /circuits, /strategy, /performance, /math, /reports)
  └── Vite /api proxy ───────────▶ FastAPI Backend (:8000)
                                     ├── app/main.py            <-- Pydantic schemas & REST routes
                                     ├── app/data/              <-- FastF1 loader + simulated generator
                                     ├── app/services/          <-- Degradation, Strategy, PCA/SVD,
                                     │                              Session loader, Reporting, Storage
                                     ├── app/mathematics/       <-- 10 syllabus modules + OLS/LSQ
                                     └── app/db.py (SQLite)     <-- CachedLapSession, SavedAnalysis,
                                                                    SessionLoadJob
```

---

## Backend (`APEX-TYRE-LAB/backend/app/`)

### 1. Entrypoint & Routing (`main.py`)
Exposes JSON, CSV (`PlainTextResponse`), and binary PDF (`Response` with `application/pdf`) endpoints. All validation errors use Pydantic v2 schemas or `HTTPException` (`400`, `404`, `422`, `503`).

### 2. Data Layer (`app/data/`)
- **`fastf1_source.py`**: Enables disk caching in `backend/.fastf1-cache`, loads FastF1 session laps/drivers/telemetry/track coordinates, and raises typed exceptions (`InvalidSessionError`, `MissingDataError`, `OfflineNetworkError`).
- **`openf1_source.py`**: Connects to `https://api.openf1.org/v1` (`sessions`, `drivers`, `stints`, `pit`, `laps`, `weather`) for live/historical pit durations, tyre stints, weather, and sector speed traps, with seamless offline simulated fallback.
- **`f1_circuits/` (`bacinger/f1-circuits`)**: Official GeoJSON geometries (`gb-1948`, `mc-1929`, `it-1922`, `be-1925`, `bh-2002`, `jp-1962`, etc.) projected with aspect-preserving equirectangular scaling and curvature-derived corner speed profiles.
- **`simulated.py`**: Deterministic offline data generators (`simulate_laps`, `simulate_telemetry`, `simulate_circuit_position`) and circuit/compound priors (`DEG`, `OFFSET`, `DRIVERS`, `CIRCUITS`).

### 3. Domain Services (`app/services/`)
- **`degradation.py`**:
  - Outlier detection (`flag_outliers`) flags pit in/out laps, safety-car spikes, and traffic anomalies exceeding $3\sigma_{\text{MAD}}$ from stint median.
  - Fits per-compound & per-stint simple linear models ($T = T_0 + kL$) with OLS standard errors (`k_se`) and $R^2$.
  - Fits multivariate quadratic OLS ($T = b_0 + b_1 L + b_2 L^2 + b_3 F + b_4 W$) reporting standard errors, $\sigma$, residual series, and collinearity diagnostics.
- **`strategy.py`**: Deterministic stint-by-stint lap accumulator (`simulate`) computing cumulative time arrays, pit-loss totals, track time, and plain-English gap analysis (`explain_comparison`). Always tagged `SIMULATION`.
- **`intelligence.py`**: Computes multi-driver feature matrices across selectable metrics, sample covariance (`np.cov`), Pearson correlation (`np.corrcoef`), correlation-matrix eigen-decomposition (`np.linalg.eigh`), standardized SVD (`np.linalg.svd`), distributions, and plain-English interpretations.
- **`reporting.py`**:
  - `build_laps_and_degradation_csv`: Exports filtered laps alongside per-compound, per-stint, and multivariate OLS summaries in one CSV.
  - `build_engineering_pdf`: Uses **ReportLab** (`SimpleDocTemplate`, `Table`, `LinePlot`, `VerticalBarChart`) to compile race/driver metadata, stint breakdown, vector charts, degradation regression tables, simulated strategy comparison, mathematics verification summary, assumptions, and explicit data-source labels.
- **`session_loader.py` & `storage.py` & `db.py`**: SQLAlchemy 2.0 ORM supporting SQLite locally (configurable via `APEX_DB_PATH` / database URL for future PostgreSQL migration). Stores `CachedLapSession`, `SavedAnalysis`, and `SessionLoadJob`.

### 4. Mathematics Engine (`app/mathematics/core.py`)
Pure NumPy/SciPy numerical implementations for all 10 syllabus modules (Vectors, Vector Spaces, Matrices & Determinants, Linear Transformations, Linear Systems, Eigenvalues/Eigenvectors, Theory of Equations I & II, Reciprocal Equations, and SVD), each returning structured numerical results, `steps[]`, visualization coordinates (`plot_points`, `error_history`, `basis_images`), and a plain-English `explanation`.

---

## Frontend (`APEX-TYRE-LAB/frontend/src/`)

- **Routing (`App.tsx`)**: 8 routes inside `MainLayout` (`/command`, `/degradation`, `/telemetry`, `/circuits`, `/strategy`, `/performance`, `/math`, `/reports`).
- **Global Filter State (`layouts/MainLayout.tsx` + `hooks/useApi.ts`)**: Synchronizes `sourceMode`, `season`, `event`, `session`, `driver`, `compound`, `stint`, and `excludeOutliers` across pages, polling `GET /api/sessions/load/{job_id}` during background session loads.
- **Mathematics Engine (`pages/MathematicsEngine.tsx` + `components/math/`)**: Modular 10-section interactive workbench replacing JSON textboxes with typed numeric matrix/vector/coefficient forms, SVG 2D vector plots, and Recharts curves.
- **Reports & Exports (`pages/ReportsExports.tsx`)**: Connects PDF/CSV report customization checkboxes to `POST /api/reports/generate` (Blob download + SQLite history refresh), alongside direct `GET /api/reports/export.csv`, JSON archive export, and print support.
