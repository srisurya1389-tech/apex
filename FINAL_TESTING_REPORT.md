# FINAL TESTING REPORT — APEX TYRE LAB

**Execution Date:** Post-Phase 6 Config & Docs Hardening (`main.py` CORS env configurability, `.gitignore`, `.env.example`, `README.md`)  
**Scope:** Backend pytest suite, TypeScript type-checking & Vite production build, live FastAPI endpoint latency/behavior probes, negative edge-case checks, and browser automation check status.

---

## 1. Backend Automated Test Suite (`pytest`)

- **Command:** `.\.venv\Scripts\python.exe -m pytest -v` (directory: `APEX-TYRE-LAB\backend`, Python `3.14.6`, `pytest-9.2.0`)
- **Result:** **PASSED — 49 passed, 0 failed, 0 skipped in 26.22s** (`1` upstream deprecation warning from `anyio.pytest_plugin`: `_pytest.python.CallSpec2` notice for future pytest 10)
- **Verified Test Groups in `backend/tests/test_core.py`:**
  - **Core Math Engine (`10 modules` + edge cases):** `test_det`, `test_systems`, `test_svd`, `test_eigen`, `test_polynomials_and_reciprocal_and_lsq`, `test_math_module1_vectors_and_scalars` through `test_math_module9_and_10_reciprocal_and_svd`, `test_linear_algebra_identities_bounds_and_edge_cases`.
  - **Degradation & Numerical Verification:** `test_degradation`, `test_degradation_outlier_exclusion_toggle`, `test_degradation_underdetermined_and_rank_deficient`, `test_degradation_compound_specific_prediction_bands`, `test_manual_ols_exact_and_student_t_prediction_interval`, `test_forward_degradation_forecast_student_t_widening`.
  - **PCA, Telemetry & Circuit Geometry:** `test_performance_intelligence_pca_svd_and_distributions`, `test_pca_reports_fallback_flag`, `test_pca_constant_feature_no_warning_and_eigen_svd_identity`, `test_telemetry_lap_endpoint_simulated`, `test_telemetry_compare_endpoint_simulated`, `test_telemetry_fastf1_labels_and_offline_fallback`, `test_fastf1_missing_telemetry_channels_not_fabricated`, `test_circuit_track_endpoint_simulated`, `test_geojson_metric_curvature_and_fastf1_aspect_ratio`, `test_physical_circle_curvature_and_arc_length`.
  - **Data Infrastructure, FastF1/OpenF1 & Persistence:** `test_metadata_and_filtering_endpoints`, `test_fastf1_mocked_success_and_sqlalchemy_cache`, `test_fastf1_mocked_offline_fallback`, `test_fastf1_missing_data_and_invalid_session`, `test_background_session_load_and_polling`, `test_sqlalchemy_reports_and_strategy`, `test_supabase_status_and_bacinger_geojson_tracks`, `test_openf1_session_insights_live_mocked_and_fallback`, `test_data_validation_duplicates_bounds_compounds_and_missing_temp`, `test_fastf1_data_not_loaded_falls_back_and_no_fake_temp`, `test_openf1_driver_strictness_retry_and_cache`, `test_cache_ttl_json_nan_safety_and_db_unavailable`, `test_openf1_stint_summary_aggregation`, `test_empty_compound_and_stint_filters`.
  - **Strategy & Report Generation:** `test_strategy_total`, `test_strategy_simulator_custom_slopes_and_comparison`, `test_reports_generate_pdf_and_csv`.

> **Note:** FastF1 unit tests mock upstream FastF1 sessions for deterministic offline execution; OpenF1 network retry/cache unit tests use mock `httpx.Client` alongside separate live HTTP verification below.

---

## 2. Frontend Type-Check & Production Build

- **Command:** `npm run build` (`tsc --noEmit && vite build` in `APEX-TYRE-LAB\frontend`)
- **Result:** **PASSED — Exit Code `0` (`✓ built in 12.33s`, 3018 modules transformed)**
- **Output Artifacts:**
  - `dist/index.html`: `0.36 kB` (`gzip: 0.26 kB`)
  - `dist/assets/index-2aTh9BB7.css`: `31.33 kB` (`gzip: 6.21 kB`)
  - `dist/assets/index-4ftbYaPp.js`: `955.09 kB` (`gzip: 268.04 kB`)
- **Advisory Notice:** Vite emits a chunk-size advisory warning (`>500 kB`) due to charting/animation vendor bundling inside the single production chunk; build exits cleanly with zero TypeScript or bundler errors.

---

## 3. Live FastAPI Endpoint & Latency Verification (`http://127.0.0.1:8000`)

All requests executed against running Uvicorn (`app.main:app`) after Phase 6 configuration edits:

| Endpoint | Method | Status | Observed Latency | Verified Output / Behavior |
| :--- | :--- | :---: | :---: | :--- |
| `/api/health` | `GET` | `200` | `118.7 ms` | `backend: "sqlite"`, `schema: "main"`, `supabase_url_configured: true` |
| `/api/supabase/status` | `GET` | `200` | `3.7 ms` | `339 bytes` (`rls_enabled: true`, 4 schema tables listed) |
| `/api/seasons` | `GET` | `200` | `27.9 ms` | `33 bytes` (`[2022, 2023, 2024, 2025]`) |
| `/api/events?season=2024&source=simulated` | `GET` | `200` | `28.9 ms` | `6666 bytes` (circuit calendar) |
| `/api/sessions` | `GET` | `200` | `4.7 ms` | `292 bytes` (`R`, `Q`, `FP1`–`FP3`, `S`) |
| `/api/drivers` | `GET` | `200` | `27.1 ms` | `816 bytes` (driver metadata) |
| `/api/stints` | `GET` | `200` | `102.4 ms` | `219 bytes` (stint options) |
| `/api/laps` (valid simulated) | `GET` | `200` | `26.3 ms` | `11272 bytes` |
| `/api/laps` (`compound=SOFT&stint=99` empty filter) | `GET` | `200` | `55.5 ms` | `laps_len: 0`, `cached: true`, clean empty result without 404/500 |
| `/api/degradation` (`source=simulated`) | `GET` | `200` | `57.0 ms` | `compound_forecasts`: `['HARD', 'MEDIUM']` (`+5` horizon) |
| `/api/degradation` (`source=fastf1`) | `GET` | `200` | `5488.9 ms` | `source: "simulated"`, `fallback: true`, clear FastF1 HTTP 401/unloaded fallback `message`, `n_laps: 52`, `n_used: 48` |
| `/api/telemetry` | `GET` | `200` | `39.5 ms` | `11403 bytes` |
| `/api/telemetry/lap?lap=10` | `GET` | `200` | `23.7 ms` | `9224 bytes` |
| `/api/telemetry/compare?driver_a=VER&driver_b=HAM` | `GET` | `200` | `6.2 ms` | `9435 bytes` |
| `/api/circuits` | `GET` | `200` | `3.7 ms` | `6642 bytes` (catalog metadata) |
| `/api/circuit/track` | `GET` | `200` | `26.6 ms` | `15560 bytes` (GeoJSON track + metric curvature) |
| `/api/performance/pca` | `GET` | `200` | `459.6 ms` | `8299 bytes` (Eigen + SVD PCA + correlation/covariance) |
| `/api/openf1/session-insights?source=fastf1` | `GET` | `200` | `2642.8 ms` | **Live HTTPS `source="openf1"`**, `stints=3` aggregated |
| `/api/reports/export.csv` | `GET` | `200` | `53.8 ms` | `4779 bytes` (combined CSV) |
| `/api/strategy/simulate` | `POST` | `200` | `7.2 ms` | `3209 bytes` (`SIMULATION` comparison) |
| `/api/math/vectors` | `POST` | `200` | `4.2 ms` | `928 bytes` |
| `/api/math/vector-spaces` | `POST` | `200` | `34.0 ms` | `966 bytes` |
| `/api/math/matrices` | `POST` | `200` | `5.6 ms` | `725 bytes` |
| `/api/math/linear-transformations` | `POST` | `200` | `8.8 ms` | `786 bytes` |
| `/api/math/linear-systems` (`method="gaussian"`) | `POST` | `200` | `97.2 ms` | `solution=[1.818181..., 1.727272...]`, `residual_norm=0.0` |
| `/api/math/linear-systems` (singular `[[1,2],[2,4]]`) | `POST` | `422` | `3.7 ms` | Rejects cleanly: `{"detail":"Singular system: zero pivot encountered."}` |
| `/api/math/linear-systems` (invalid `method="gauss"`) | `POST` | `422` | `4.5 ms` | Pydantic schema rejection (`244 bytes`) |
| `/api/math/eigenvalues` | `POST` | `200` | `5.3 ms` | `801 bytes` |
| `/api/math/theory-equations-1` | `POST` | `200` | `5.9 ms` | `2961 bytes` |
| `/api/math/theory-equations-2` (`method="sturm"`) | `POST` | `200` | `24.8 ms` | `roots=[-2,2,-1,1]`, Sturm verified |
| `/api/math/reciprocal` | `POST` | `200` | `38.4 ms` | `3032 bytes` |
| `/api/math/svd` | `POST` | `200` | `3.8 ms` | `868 bytes` |
| `/api/reports/generate` (`format="pdf"`) | `POST` | `200` | `122.0 ms` | Valid binary PDF (`%PDF` header, `13682 bytes`) |

---

## 4. Browser UI Verification Status & Manual Checklist

### Automated Browser Status: **BLOCKED**
Automated browser inspection via `chrome_devtools` could not execute because Google Chrome remote debugging was unavailable on the test machine (`ENOENT: no such file or directory, open 'C:\Users\haris\AppData\Local\Google\Chrome\User Data\DevToolsActivePort'`). Consequently, live DOM layout, Recharts hover interactions, and viewport screenshots remain **not verified automatically** in Phase 6.

### Manual Browser Verification Checklist (Run Before Live Demo)
With backend (`127.0.0.1:8000`) and frontend (`http://localhost:5173`) running:
1. **TopBar & Provenance:** Switch `Source` (`Simulated` -> `FastF1`), `Season` (`2024`), `Race` (`British Grand Prix`), `Driver` (`VER`), `Compound`, and `Stint`; confirm Data Source badge accurately reflects `Simulated` or `Fallback (FastF1 offline)` and no page crashes when selecting empty compound/stint combinations (`EmptyState` renders).
2. **Command Center (`/command`):** Verify 4 KPI cards (`Average Lap Time`, `Laps Used / Total`, `Stints`, `Data Source`), `Lap Time Progression` tooltip shows single clean dark box without vertical scrollbar, and mini degradation chart includes dashed `+5` forecast extension.
3. **Tyre Degradation Lab (`/degradation`):** Toggle `Exclude Outliers`; confirm Model 1 (`T0 + kL`, `Adj. R²`), Model 2 (`b0..b4`, collinearity badge), compound-specific prediction bands, `+5` forecast points, and residuals update consistently.
4. **Telemetry Lab (`/telemetry`):** Verify speed/throttle/brake/RPM traces render cleanly and OpenF1 `Stint Pace & Pit Summary` cards load for live `fastf1` source mode (or clearly show offline fallback).
5. **Circuit Intelligence (`/circuits`):** Verify actual `bacinger/f1-circuits` outline renders for selected GP and rotation/scale sliders transform SVG preview cleanly without altering displayed metric track length (`m`) or max curvature (`m^-1`).
6. **Strategy Simulator (`/strategy`) & Performance Intelligence (`/performance`):** Verify multi-stint form adds/compares 2+ strategies with `SIMULATION` banner, and PCA recalculates correlation/covariance heatmaps and scree variance when variable checkboxes toggle.
7. **Mathematics Engine (`/math`):** Expand Modules 1–10 and click `Calculate` on sample presets (`200 OK` outputs, vector plot / Recharts polynomial curve, steps list).
8. **Reports & Exports (`/reports`):** Click CSV download and `Generate PDF Report`; verify non-empty valid file downloads and `Saved Reports` list updates.
