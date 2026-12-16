# PHASE 5: ADVANCED FEATURES AND GITHUB INTEGRATIONS REPORT — APEX TYRE LAB

**Phase:** Phase 5 — GitHub Repository Evaluation, Feature-Gap Analysis & Approved Improvements  
**Repository:** `APEX-TYRE-LAB` (baseline post-Phase-4: `47 passed` tests, clean Vite build)  
**Companion Gate Document:** `PHASE_5_INTEGRATION_PROPOSAL.md`

---

## 1. External GitHub Repository Evaluation Table

| Repository | URL | Stars | Last Push | Detected License | Architecture & Key Dependencies | Fit & Decision |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- |
| **`theOehrly/Fast-F1`** | https://github.com/theOehrly/Fast-F1 | 5,615 | 2026-11-29 | **MIT License** | Python library (`v3.10.0` latest) using `pandas`, `numpy`, `scipy`, `matplotlib`, `requests-cache`, `jolpica-f1`. Already integrated via `fastf1==3.4.4` in `fastf1_source.py`. | **Already Integrated** (keep existing adapter; version bump `3.4.4 -> 3.10.0` placed in *Requires Approval*). |
| **`mar-antaya/2027-f1-predictions`** | https://github.com/mar-antaya/2027-f1-predictions | 6 | 2026-12-11 | **NONE** (no license file) | Starter repo containing only `README.md` + image (no prediction Python code yet). Advocates saving inputs, stating assumptions, and comparing forecast vs actual. | **Not Recommended for code import** (unlicensed + no model code); reproducibility principles noted as reference only. |
| **`br-g/openf1`** | https://github.com/br-g/openf1 | 1,929 | 2026-12-09 | **CC BY-NC-SA 4.0** (root `LICENSE`; ShareAlike + NonCommercial) | Self-hosted FastAPI/MongoDB/MQTT server (`v1.10.4`; `motor`, `pymongo`, `aiomqtt`, `boto3`, `slowapi`, `fastf1_livetiming`). Already consumed via REST in `openf1_source.py`. | **Not Recommended to duplicate/self-host**; continue enhancing existing REST adapter (`openf1_source.py`). |
| **`IAmTomShaw/f1-race-replay`** | https://github.com/IAmTomShaw/f1-race-replay | 7,123 | 2026-12-01 | **NONE** (no license file) | Native Python desktop GUI app (`arcade`, `pyglet`, `pyside6`, `questionary`, `rich`, `fastf1`). README also notes upstream F1TV paywall telemetry limits. | **Not Recommended for import** (unlicensed + incompatible desktop GUI stack); web telemetry track scrubber concept placed in *Requires Approval*. |

---

## 2. Licence & Compatibility Findings

1. **MIT (`theOehrly/Fast-F1`):** Permissive and fully compatible with APEX TYRE LAB. No duplication was created; our existing `fastf1_source.py` wrapper handles it cleanly.
2. **CC BY-NC-SA 4.0 (`br-g/openf1`):** Copying backend source into APEX TYRE LAB would impose NonCommercial and ShareAlike obligations and pull in MongoDB/MQTT dependencies; consuming the hosted REST API (`https://api.openf1.org/v1`) via `httpx` inside `openf1_source.py` avoids both issues cleanly.
3. **Unlicensed (`mar-antaya/2027-f1-predictions`, `IAmTomShaw/f1-race-replay`):** GitHub API confirms `license: NONE` (no `LICENSE` file in root). Copying code is prohibited under default copyright and was strictly avoided.

---

## 3. Feature-Gap Analysis (12 Candidate Features)

| # | Candidate Feature | Classification | Evidence in Existing Codebase |
| :---: | :--- | :--- | :--- |
| 1 | **Tyre degradation forecasting** | **Incomplete $\to$ Completed Low-Risk Part** | `degradation.py` fitted OLS only on observed tyre ages; Phase 5 added `forecast_linear` (`+5` future ages with widening Student-$t$ prediction bands) via `compound_forecasts`. |
| 2 | **Stint comparison** | **Already implemented** | `TyreDegradationLab.tsx` Stint Comparison chart + `per_stint_linear`, `TelemetryLab.tsx` stint breakdown, + Phase 5 OpenF1 `stint_summary`. |
| 3 | **Driver & teammate comparison** | **Already implemented** | `PerformanceIntelligence.tsx` (8-driver average bar chart, quartiles, PCA), `TelemetryLab.tsx` driver comparison overlay (`/api/telemetry/compare`). |
| 4 | **Race strategy comparison** | **Already implemented** | `StrategySimulator.tsx` side-by-side 2+ strategies, lap-time pace chart, cumulative gap chart, plain-English `explain_comparison`. |
| 5 | **Pit-stop strategy simulation** | **Already implemented** *(deterministic)* | `strategy.py` (`simulate`) + editable form for stops, stint lengths, pit loss, and fitted Tyre Lab compound slopes; Monte Carlo deferred pending approval. |
| 6 | **Lap-time prediction** | **Incomplete $\to$ Completed Linear Forecast Part** | In-sample fitted lap times + 95% Student-$t$ bands exist; forward tyre-age prediction `compound_forecasts` added in Phase 5; ML multi-race lap prediction is **Unnecessary** without historical training data. |
| 7 | **Tyre compound performance comparison** | **Already implemented** | `TyreDegradationLab.tsx` Compound Comparison chart & `per_compound_linear` + `PerformanceIntelligence.tsx` Compound Comparison table. |
| 8 | **Circuit-specific degradation analysis** | **Already implemented** | `circuits.py` (`abrasion`, `thermal_stress`, `lateral_load`, `downforce`, `deg_multiplier`), GeoJSON `CircuitIntelligence.tsx`, + metric curvature $\kappa$. |
| 9 | **Telemetry comparison** | **Already implemented** | `TelemetryLab.tsx` + `/api/telemetry/compare` (speed, throttle, brake, RPM, gear + delta curves + OpenF1 pit/weather insights). |
| 10 | **Mathematical model explainability** | **Already implemented** | `TyreDegradationLab.tsx` assumptions/collinearity warnings, `PerformanceIntelligence.tsx` Eigen/SVD PCA notes, `MathematicsEngine` 10 step-by-step modules. |
| 11 | **Historical race comparison** | **Missing but valuable** *(Deferred)* | Single-session global filters & report snapshots work, while cross-season/cross-race side-by-side comparison requires a new multi-session route/view (*Requires Approval*). |
| 12 | **Exportable technical reports** | **Already implemented** | `ReportsExports.tsx` + `reporting.py` styled ReportLab PDFs with charts, combined CSV exports, JSON archive, and SQLite persistence. |

---

## 4. Integration Proposal Summary

See companion deliverable [PHASE_5_INTEGRATION_PROPOSAL.md](file:///c:/Users/haris/Downloads/APEX-TYRE-LAB/APEX-TYRE-LAB/PHASE_5_INTEGRATION_PROPOSAL.md):
- **Approved Low-Risk Improvements (2):** Forward Tyre-Age OLS Forecast (`+5` laps with Student-$t$ intervals) and OpenF1 Stint Pace Summary aggregation.
- **Deferred — Requires Approval (4):** `fastf1 3.4.4 -> 3.10.0` upgrade (`jolpica-f1`), Monte Carlo stochastic pit strategy mode, side-by-side historical cross-race comparison view, and interactive web track replay scrubbing.
- **Not Recommended (3):** Direct code import from `f1-race-replay` or `2027-f1-predictions` (unlicensed/stack mismatch), and self-hosting `br-g/openf1` (redundant + CC BY-NC-SA 4.0).

---

## 5. Approved Changes Implemented

1. **Forward Tyre-Age OLS Forecast (`backend/app/services/degradation.py`, `frontend/src/types/index.ts`, `frontend/src/pages/TyreDegradationLab.tsx`):**
   - Added `forecast_linear(age, t, horizon=5)` computing extrapolated linear lap time predictions $\hat{T}(L^*) = \hat{T}_0 + \hat{k}L^*$ for $L^* = \max(L)+1 \dots \max(L)+5$ and finite-sample 95% Student-$t$ half-widths $t_{0.975, n-2}\hat{\sigma}\sqrt{1 + x^{*\top}(X^\top X)^+ x^*}$ using the SVD pseudoinverse factor from `_ols_with_se`.
   - Exposed `compound_forecasts` inside `analyse` (for compounds with $n \ge 3$ clean laps) and added a `MODEL-ESTIMATED EXTRAPOLATION` forecast grid card inside `TyreDegradationLab.tsx` (also removed a duplicate empty-table fallback block inside Model 2's `<tbody>`).
2. **OpenF1 Stint Pace Aggregation (`backend/app/data/openf1_source.py`, `frontend/src/types/index.ts`, `frontend/src/pages/TelemetryLab.tsx`):**
   - Added `_compute_stint_summary(stints, laps)` joining OpenF1 stint lap ranges `[lap_start, lap_end]` with validated non-pit-out lap durations to compute `laps_counted`, `avg_lap_time`, and `best_lap_time` in both live `fetch_openf1_session_insights` and `simulated_openf1_insights`.
   - Rendered per-stint pace chips inside `TelemetryLab.tsx` OpenF1 panel.

---

## 6. New Dependencies

**None.** Zero external dependencies and zero external GitHub repositories were added in Phase 5; all approved improvements reuse existing `numpy`, `scipy`, `httpx`, `FastAPI`, and `React` libraries.

---

## 7. Tests & Verification Results

| Check | Scope / Command | Outcome | Observed Output |
| :--- | :--- | :---: | :--- |
| **Backend full test suite** | `.\.venv\Scripts\python.exe -m pytest -v` | **PASSED** | **`49 passed, 1 warning in 15.59s`** (0 failed; 47 baseline + `test_forward_degradation_forecast_student_t_widening` & `test_openf1_stint_summary_aggregation`). |
| **Frontend TypeScript + Vite build** | `.\node_modules\.bin\tsc.cmd --noEmit && npm run build` | **PASSED** | Exit code `0`; `✓ built in 10.52s` (`dist/assets/index-4ftbYaPp.js 955.09 kB`). |
| **Live `/api/degradation` forecast probe** | `GET /api/degradation?source=simulated&event=British%20Grand%20Prix&driver=VER` | **PASSED** | `FORECAST_COMPS: {'HARD': 5, 'MEDIUM': 5}`; `MEDIUM` age `20`: `92.216s [92.017, 92.415]`. |
| **Live `/api/openf1/session-insights` probe** | `GET /api/openf1/session-insights?source=fastf1&event=British%20Grand%20Prix&driver=VER` | **PASSED** | Live OpenF1 session `9558`: S1 `MEDIUM` (`26` laps, avg `93.664s`), S2 `INTERMEDIATE` (`11` laps, avg `101.295s`), S3 `HARD` (`13` laps, avg `89.387s`). |
| **Live `/api/reports/generate` PDF check** | `POST /api/reports/generate` (`format="pdf"`) | **PASSED** | `PDF_REPORT_OK: True 13682` (`%PDF-` valid). |

---

## 8. Features Deferred or Rejected

- **Deferred (`PHASE_5_INTEGRATION_PROPOSAL.md` Tier 2, awaiting user approval):** FastF1 `3.4.4 -> 3.10.0` upgrade, Monte Carlo strategy simulation, multi-race/multi-season comparison endpoint & view, interactive telemetry track replay scrubbing.
- **Rejected (`Tier 3`):** Direct code import from unlicensed `mar-antaya/2027-f1-predictions` and `IAmTomShaw/f1-race-replay`; self-hosting `br-g/openf1` server stack.

---

## 9. Remaining Limitations

1. Linear forward extrapolation (`+5` tyre-age laps) assumes linear wear continues beyond observed stint lengths without capturing sudden thermal cliff transitions unless multi-stint data exhibits curvature.
2. FastF1 `v3.4.4` historical `s.load()` still awaits user approval to test upgrading to `v3.10.0` (while `api.openf1.org/v1` and FastF1 2024 schedule calls work live).
3. Interactive Chromium DOM/screenshot testing remains blocked locally without Chrome `DevToolsActivePort`.
