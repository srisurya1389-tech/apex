# FINAL PROJECT DOCUMENTATION — APEX TYRE LAB

**Project Title:** APEX TYRE LAB — Formula 1 Tyre Degradation Analyzer & Performance Intelligence Platform  
**Version:** `0.3.0` (Post-Phase 6 Release Candidate)  
**Target Environment:** Academic Mathematics & Full-Stack Engineering Platform (Python FastAPI + React/TypeScript + SQLAlchemy/Supabase)

---

## 1. Project Overview

**APEX TYRE LAB** is a full-stack scientific analytics and interactive linear algebra platform built around Formula 1 tyre degradation, telemetry inspection, circuit geometry, deterministic strategy simulation, and applied numerical mathematics.

Every data payload and UI card distinguishes four explicit data provenance categories:
1. **`fastf1` (Historical F1 Data):** Loaded via the FastF1 adapter with local disk caching (`.fastf1-cache`) and SQLAlchemy lap persistence (`CachedLapSession`). When F1 LiveTiming/Ergast upstream endpoints return HTTP 401/offline errors, the backend transparently falls back to deterministic simulated data (`fallback: true`).
2. **`openf1` (External Live/Historical Session Insights):** Retrieved from `https://api.openf1.org/v1` (`sessions`, `drivers`, `stints`, `pit`, `laps`, `weather`) with strict driver matching, 3-attempt retry/backoff, TTL response caching, and offline simulated fallback.
3. **`simulated` (Offline Deterministic Engine):** Physically bounded synthetic laps, telemetry, and track profiles generated offline in `backend/app/data/simulated.py` and never presented as real F1 telemetry.
4. **`SIMULATION` (Race Strategy Model Projections):** Deterministic multi-stint lap-time accumulations parameterized by degradation slopes (`DEG` or fitted `k`) and user-supplied assumptions (`race_laps`, `pit_loss`, stints).

---

## 2. Problem Statement & Objectives

### Problem Statement
Tyre degradation governs Formula 1 race pace and pit-stop timing, yet raw lap times conflate tyre wear ($L$), quadratic cliff effects ($L^2$), fuel burn ($F$), track evolution ($W$), pit in/out laps, and safety-car traffic. Students and junior engineers rarely see how undergraduate linear algebra—least-squares SVD, rank/nullity, eigenvalues, PCA, affine transformations, and polynomial theory—powers real motorsport analytics end-to-end.

### Engineering Objectives
1. **Clean Data Pipeline:** Ingest historical FastF1 and OpenF1 feeds with strict validation (`validate_lap_dataframe`, `validate_telemetry_payload`, `validate_openf1_records`), outlier filtering (`flag_outliers`), persistent caching (`storage.py`), and honest simulated fallbacks.
2. **Defensible Regression & Analytics:** Quantify tyre degradation using thin-SVD OLS ($T = T_0 + kL$ and $T = b_0 + b_1 L + b_2 L^2 + b_3 F + b_4 W$) with finite-sample Student-$t$ 95% prediction bands, $+5$-lap forward degradation forecasts, correlation/covariance matrices, and Eigen/SVD Principal Component Analysis.
3. **Ten-Module Mathematics Workbench:** Provide interactive numerical solvers and step-by-step derivations across all 10 linear algebra & theory-of-equations syllabus topics without fabricating session data.
4. **Reproducible Reporting:** Generate structured CSV exports and styled multi-section PDF engineering reports via ReportLab reflecting exact dashboard metrics and data-source provenance.

---

## 3. System Architecture

```text
React 18 / TypeScript SPA (Vite :5173)
 ├── layouts/MainLayout.tsx          # Sidebar (8 routes), Global TopBar filters, Data-Source badge
 ├── pages/
 │    ├── CommandCenter.tsx          # KPI summary, lap progression, fitted +5-lap curve, mini strategy & circuit
 │    ├── TyreDegradationLab.tsx     # Model 1 (T0+kL), Model 2 (b0..b4), compound bands, +5 forecasts, residuals
 │    ├── TelemetryLab.tsx           # Distance-normalized traces, missing-channel guards, OpenF1 stint summary
 │    ├── CircuitIntelligence.tsx    # Dynamic bacinger GeoJSON rendering, metric curvature, 2D affine transform
 │    ├── StrategySimulator.tsx      # Form-based multi-strategy stint builder & cumulative gap chart (SIMULATION)
 │    ├── PerformanceIntelligence.tsx# Driver comparison, covariance/correlation heatmaps, Eigen & SVD PCA
 │    ├── MathematicsEngine.tsx      # 10 interactive syllabus modules (Modules1to5.tsx & Modules6to10.tsx)
 │    └── ReportsExports.tsx         # CSV + styled ReportLab PDF generation & SQLite/Postgres snapshot archive
 └── Vite /api proxy (or reverse proxy) ───▶ FastAPI Backend (:8000)
                                              ├── app/main.py            # 35+ REST endpoints, CORS_ORIGINS
                                              ├── app/data/              # fastf1_source, openf1_source, simulated, validation
                                              ├── app/services/          # degradation, strategy, intelligence, circuits, reporting, session_loader, storage
                                              ├── app/mathematics/       # core.py (10 syllabus modules + polynomial/least-squares)
                                              └── app/db.py              # SQLAlchemy ORM (SQLite fallback / Supabase PostgreSQL 17)
```

---

## 4. Technology Stack

| Layer | Technologies & Pinned Versions |
| :--- | :--- |
| **Frontend** | React `18.3.1`, TypeScript `5.6.3`, Vite `6.0.3`, Tailwind CSS `3.4.19`, React Router DOM `7.18.7`, Recharts `2.15.0`, Framer Motion `11.18.2`, Lucide React `1.85.0` |
| **Backend API** | FastAPI `0.115.6`, Uvicorn `0.34.0`, Pydantic `2.10.4` |
| **Scientific & Data** | NumPy `2.1.3`, SciPy `1.14.1`, Pandas `2.2.3`, FastF1 `3.4.4`, HTTPX `0.28.1` |
| **Database & Persistence** | SQLAlchemy `>=2.0.0`, `psycopg[binary] >=3.2.0` (Supabase PostgreSQL 17 with RLS on `apex_tyre_lab` schema, SQLite `apex_lab.db` fallback) |
| **Reporting & Testing** | ReportLab `>=4.2.0`, Pytest `8.3.4` (`pytest 9.2.0` observed in `.venv`) |
| **Circuit Geometry** | `bacinger/f1-circuits` MIT-licensed GeoJSON files bundled under `backend/app/data/f1_circuits/` |

---

## 5. Folder Structure Summary

```text
APEX-TYRE-LAB/
 ├── backend/
 │    ├── app/
 │    │    ├── main.py                     # FastAPI app, request models, CORS_ORIGINS, REST endpoints
 │    │    ├── db.py                       # Engine selection (Postgres / SQLite), CachedLapSession, SavedAnalysis, SessionLoadJob
 │    │    ├── data/
 │    │    │    ├── fastf1_source.py       # FastF1 loader & DataNotLoadedError -> OfflineNetworkError handling
 │    │    │    ├── openf1_source.py       # Live OpenF1 client, retries, TTL cache, _compute_stint_summary
 │    │    │    ├── simulated.py           # Deterministic lap, telemetry, and metric equirectangular track layouts
 │    │    │    ├── validation.py          # DataFrame/telemetry/OpenF1 validation & normalization rules
 │    │    │    └── f1_circuits/           # GeoJSON circuit tracks
 │    │    ├── services/
 │    │    │    ├── degradation.py         # MAD outlier flagging, thin-SVD OLS, Student-t PIs, forecast_linear
 │    │    │    ├── strategy.py            # Deterministic stint race simulator & explain_comparison
 │    │    │    ├── intelligence.py        # Sample covariance, Pearson correlation, Eigen & SVD PCA
 │    │    │    ├── circuits.py            # Circuit catalog & GeoJSON coordinate loader
 │    │    │    ├── reporting.py           # Structured CSV & ReportLab multi-section PDF builder
 │    │    │    ├── session_loader.py      # Synchronous & deduplicated background session orchestration
 │    │    │    └── storage.py             # Cache read/write with APEX_CACHE_TTL_S, _json_safe, DB-outage bypass
 │    │    ├── mathematics/core.py        # Modules 1–10 numerical implementations + auxiliary poly/lsq
 │    │    └── supabase/migrations/       # 001_apex_tyre_lab_schema.sql (4 RLS tables in apex_tyre_lab)
 │    ├── tests/test_core.py               # 49 unit, mathematical identity, API & integration tests
 │    └── requirements.txt
 ├── frontend/
 │    ├── src/
 │    │    ├── layouts/MainLayout.tsx      # Navigation, TopBar filter synchronization & Outlet context
 │    │    ├── hooks/useApi.ts             # Shared data fetching, background job polling, report persistence
 │    │    ├── pages/*.tsx                 # All 8 dashboard views
 │    │    ├── components/                 # KpiCard, ChartCard, CircuitMapSvg, math/Modules1to5 & Modules6to10
 │    │    ├── services/api.ts             # JSON fetch helpers
 │    │    └── types/                      # Shared TypeScript interfaces
 │    ├── package.json
 │    └── vite.config.ts
 ├── docs/ARCHITECTURE.md
 ├── .env.example & backend/.env.example
 ├── PHASE_1_CRITICAL_FIXES_REPORT.md .. PHASE_5_ADVANCED_FEATURES_REPORT.md
 └── README.md
```

---

## 6. Mathematical Methods & Engineering Features

- **Outlier Detection:** Robust Median Absolute Deviation ($|\Delta t| > 3 \cdot 1.4826\,\text{MAD}$) excludes pit in/out laps, safety cars, and traffic anomalies (user-toggleable).
- **Simple & Multivariate OLS via Thin SVD:** Avoids squaring matrix condition numbers ($\kappa(X^\top X) = \kappa(X)^2$), computes exact finite-sample Student-$t$ 95% prediction intervals $\hat{y} \pm t_{0.975, n-p}\hat{\sigma}\sqrt{1+h_i}$, adjusted $R^2_{\text{adj}}$, condition number warnings, underdetermined guards ($n > p$), and $+5$-lap linear forecasts.
- **Principal Component Analysis & Linear Algebra Workbench:** Standardizes multi-driver metrics cleanly, derives covariance & correlation matrices without `0/0` constant-feature failures, verifies $\lambda_k = \sigma_k^2/N$, and computes interactive step-by-step outputs for all 10 syllabus modules.
- **Database Schema (`apex_tyre_lab`):** Four tables verified on Supabase PostgreSQL 17 (`circuits_catalog`, `cached_lap_sessions`, `saved_reports`, `session_load_jobs`) with local SQLite (`apex_lab.db`) automatic fallback.

---

## 7. Known Scope & Honest Limitations

1. **Upstream FastF1 LiveTiming Constraint:** Historical FastF1 requests (`source="fastf1"`) from this workstation frequently receive upstream HTTP 401 (`DataNotLoadedError` when Formula 1 timing streams require session authentication/cache). The backend handles this safely by logging the upstream message and serving clearly labelled simulated fallback data (`fallback: true`).
2. **Local Runtime Default Database:** Without `DATABASE_URL` configured in `backend/.env`, `/api/health` runs against local SQLite (`apex_lab.db`), while live OpenF1 insights (`https://api.openf1.org/v1`) operate cleanly over HTTPS (`stint_summary` verified live).
3. **Simplified Strategy Simulator:** Strategy comparisons (`POST /api/strategy/simulate`) are deterministic linear/fuel approximations (`SIMULATION` only) and do not model probabilistic safety cars, traffic/undercut interaction, or tire thermal graining.
4. **In-Stint Collinearity & Discrete Curvature:** Single-stint multivariate OLS exhibits exact collinearity between tyre age $L$ and remaining fuel proxy $F$ ($L+F=\text{const}$), handled via SVD minimum-norm solve + collinearity warnings. GeoJSON curvature values reflect smoothed polyline vertices.
5. **Frontend Bundle Size:** Production build outputs a single minified JS chunk of `955.09 kB` (`268.04 kB` gzipped), triggering Vite's default `>500 kB` advisory warning (non-blocking).
6. **Live Browser Rendering Unverified:** Chrome DevTools MCP could not attach during testing (`DevToolsActivePort` missing), so runtime DOM interaction must follow the manual browser checklist in `FINAL_TESTING_REPORT.md`.
