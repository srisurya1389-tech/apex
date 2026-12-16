# PHASE 1: CRITICAL FIXES REPORT — APEX TYRE LAB

**Audit Phase:** Phase 1 — Critical Bug Fixes & Functionality Restoration  
**Repository:** `APEX-TYRE-LAB` (no local `.git` repository initialized; baseline verified directly against working files)  
**Scope Rule:** Strictly Phase 1 critical fixes (Bugs 1–5) without altering Phase 2/3 components, database schema, Supabase config, UI theme, or strategy Monte Carlo engine.

---

## A. Executive Summary

All five P1/P2 defects identified in the technical audit have been fixed, regression-tested, and verified against both automated test suites and live FastAPI/Vite servers:

1. **Multivariate OLS Reporting Restored (Bug 1):** Fixed the `"coeffs"` vs `"coef"` dictionary key mismatch in `backend/app/services/reporting.py` so CSV exports and ReportLab PDF reports now include all multivariate OLS coefficients (`b0`, `b1_age`, `b2_age2`, `b3_fuel_proxy`, `b4_track_temp`), standard errors, residual $\sigma$, $R^2$, and diagnostic warnings, while degrading safely when regression is unavailable.
2. **Telemetry Labeling & Offline Fallback Fixed (Bug 2):** Updated `/api/telemetry/lap` and `/api/telemetry/compare` in `backend/app/main.py` to derive response source and `label` dynamically from actual returned source metadata (`fastf1` vs `simulated`), and added consistent `OfflineNetworkError` fallback to `simulate_telemetry` while preserving HTTP `400` (`InvalidSessionError`) and HTTP `404` (`MissingDataError`).
3. **Underdetermined Multivariate OLS Guarded (Bug 3):** Updated `fit_advanced` in `backend/app/services/degradation.py` to require $n > p$ ($n \ge 6$ for the 5-parameter model $T = b_0 + b_1 L + b_2 L^2 + b_3 F + b_4 W$) and inspect matrix rank $\operatorname{rank}(X)$ and condition number $\kappa(X)$, eliminating false $R^2 = 1.0$, $\sigma = 0.0$, $\kappa = 0.0$ artifacts on small or rank-deficient samples.
4. **Compound-Specific Prediction Bands Fixed (Bug 4):** Updated `analyse` in `backend/app/services/degradation.py` so each lap row uses its own compound's `fit_linear` predicted value and $\pm 1.96\hat{\sigma}_{\text{pred}}$ interval half-width rather than borrowing `overall_linear`'s band width.
5. **Empty Compound & Stint Filter Handling Fixed (Bug 5):** Updated `/api/degradation` in `backend/app/main.py`, `analyse` in `degradation.py`, `DegradationAnalysis` TypeScript interfaces in `frontend/src/types/index.ts`, and guards in `TyreDegradationLab.tsx` / `CommandCenter.tsx` so valid compound or stint filters returning zero matching laps return HTTP `200` (`empty_filter: true`) and render `EmptyState` without triggering error screens or mutating active filters.

---

## B. Bug-by-Bug Results

| Bug | Previous Behavior | Correction | Files Changed | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Bug 1: Multivariate OLS Reporting** | `reporting.py` queried `adv.get("coeffs")`, which returned `{}` because `degradation.py` emits `"coef"`, omitting all multivariate coefficients from CSV & PDF exports. | Changed both CSV and PDF exporters to read `adv.get("coef") or adv.get("coeffs") or {}` and handle empty/insufficient-sample coefficients cleanly. | `backend/app/services/reporting.py`, `backend/tests/test_core.py` | **VERIFIED FIXED** |
| **Bug 2: FastF1 Telemetry Labeling & Offline Fallback** | `/api/telemetry/lap` and `/api/telemetry/compare` hardcoded offline wording even on FastF1 success and raised HTTP `503` on offline telemetry errors. | Separated `InvalidSessionError` (400), `MissingDataError` (404), and `OfflineNetworkError` (simulated fallback with `fallback=True`); derived `label` from actual `source` and `fallback`. | `backend/app/main.py`, `backend/tests/test_core.py` | **VERIFIED FIXED** |
| **Bug 3: Underdetermined Multivariate OLS** | `fit_advanced` ran unconstrained OLS when $n \le p$ ($p=5$), returning misleading $R^2=1.0$, $\sigma=0.0$, and zero/arbitrary diagnostics. | Guarded `n == 0` and `n <= p` with `insufficient_samples=True`, empty `coef`/`se`, `sigma=None`, `condition_number=None`; computed `rank = np.linalg.matrix_rank(X)` and collinearity/rank warnings for $n > p$. | `backend/app/services/degradation.py`, `frontend/src/types/index.ts`, `frontend/src/pages/TyreDegradationLab.tsx`, `frontend/src/pages/CommandCenter.tsx`, `backend/tests/test_core.py` | **VERIFIED FIXED** |
| **Bug 4: Compound-Specific Prediction Bands** | `analyse` computed per-compound `linear_pred` while applying `overall_lin["band_half"][idx]` instead of the compound's own prediction band. | Stored `(pred_val, bh)` per DataFrame row index inside `comp_predictions` directly from each compound's `fit_linear` run and emitted matching `linear_band_low`/`linear_band_high`. | `backend/app/services/degradation.py`, `backend/tests/test_core.py` | **VERIFIED FIXED** |
| **Bug 5: Empty Compound/Stint Filter Handling** | `/api/degradation` raised HTTP `404` when a valid compound/stint filter matched 0 laps, displaying error screens in Command Center and Tyre Degradation Lab. | `degradation.analyse` returns `empty_filter: True` with `n_laps: 0` on empty DataFrames; `/api/degradation` returns HTTP `200`; `TyreDegradationLab.tsx` renders `EmptyState` and `CommandCenter.tsx` renders `ChartCard` empty state with filters intact. | `backend/app/services/degradation.py`, `backend/app/main.py`, `frontend/src/types/index.ts`, `frontend/src/pages/TyreDegradationLab.tsx`, `frontend/src/pages/CommandCenter.tsx`, `backend/tests/test_core.py` | **VERIFIED FIXED** |

---

## C. Code Changes

- `backend/app/services/reporting.py`:
  - `build_laps_and_degradation_csv` (line 150): Reads `adv.get("coef") or adv.get("coeffs") or {}` and emits an explicit `"UNAVAILABLE"` row with warning context when unavailable.
  - `build_engineering_pdf` (lines 466–490): Reads `adv.get("coef") or adv.get("coeffs") or {}`, formats `sigma` and `r2` safely when numeric or `"N/A"`, and renders diagnostic notes / unavailable explanation cleanly.
- `backend/app/services/degradation.py`:
  - `fit_advanced` (lines 87–176): Enforces `n > p` ($p = 5$), checks `rank = int(np.linalg.matrix_rank(X))` and `np.linalg.cond(X)`, returns structured `insufficient_samples`, `rank`, `rank_deficient`, nullable `sigma` / `condition_number`, and diagnostic warnings.
  - `analyse` (lines 179–313): Returns structured `empty_filter: True` payload when `df.empty`; builds `comp_predictions[row_idx] = (float(pred_val), float(bh))` inside the per-compound loop so `linear_pred` and `[linear_band_low, linear_band_high]` share the exact same fitted compound model.
- `backend/app/main.py`:
  - `degr` (lines 219–237): Removed zero-lap HTTP `404` and returns `degradation.analyse(df, ...)` with `"No laps match the selected compound/stint filter."` when `df.empty`.
  - `telemetry_lap` (lines 292–327) & `telemetry_compare` (lines 330–402): Implemented `OfflineNetworkError` fallback to `simulate_telemetry`, preserved `InvalidSessionError` (400) and `MissingDataError` (404), and computed response `label` dynamically from `fallback` and `actual_source`.
- `frontend/src/types/index.ts` (lines 88–117): Extended `DegradationAnalysis` with `empty_filter?: boolean`, nullable `overall_linear`, nullable `sigma` and `condition_number`, `rank?: number`, `n_obs?: number`, `n_params?: number`, `insufficient_samples?: boolean`, and `rank_deficient?: boolean`.
- `frontend/src/pages/TyreDegradationLab.tsx` (lines 220–225, 464–470): Added `EmptyState` view when `degradation.n_laps === 0 || degradation.empty_filter`, guarded `Save Snapshot` when `n_laps === 0`, and displayed `'Insufficient samples (n <= 5)'` in Model 2 header badge when underdetermined.
- `frontend/src/pages/CommandCenter.tsx` (lines 562–570): Guarded variance insight readout with `!degradation.advanced.insufficient_samples` (displaying `'N/A'` when underdetermined), while existing `ChartCard` empty handling surfaces empty filtered series cleanly.
- `backend/tests/test_core.py` (lines 716–734, 860–997): Updated `test_reports_generate_pdf_and_csv` to decode ReportLab ASCII85+FlateDecode PDF streams and verify multivariate coefficients; added `test_telemetry_fastf1_labels_and_offline_fallback`, `test_degradation_underdetermined_and_rank_deficient`, `test_degradation_compound_specific_prediction_bands`, and `test_empty_compound_and_stint_filters`.

---

## D. Mathematical Corrections

### 1. Multivariate OLS Sample-Size & Conditioning Guard (`fit_advanced`)

The multivariate degradation model estimates $p = 5$ parameters:

$$T_i = b_0 + b_1 L_i + b_2 L_i^2 + b_3 F_i + b_4 W_i + \varepsilon_i, \qquad X \in \mathbb{R}^{n \times 5}$$

When $n \le p$ ($n \le 5$), the degrees of freedom $\nu = n - p \le 0$ cause OLS to interpolate the response or become underdetermined, yielding spurious $\hat{\sigma} = 0$, $R^2 = 1.0$, and undefined residual variance $\hat{\sigma}^2 = \frac{1}{n-p}\sum_{i=1}^n r_i^2$. `fit_advanced` now rejects $n \le 5$ (`insufficient_samples = True`, `coef = {}`, `sigma = None`, `condition_number = None`). When $n > 5$, matrix rank $\operatorname{rank}(X)$ and condition number $\kappa(X)$ are reported, flagging rank-deficient designs where $\operatorname{rank}(X) < 5$ (for example, within a single stint where $L_i + F_i = \text{const}$).

### 2. Compound-Specific Prediction Intervals (`analyse`)

For each compound group $c$ with $n_c \ge 2$ clean laps, `fit_linear` computes OLS estimates on $X_c = [\mathbf{1}, L_c]$ with residual variance $\hat{\sigma}_c^2 = \frac{1}{n_c - 2}\sum r_{c,i}^2$ and observation-level prediction interval half-width:

$$h_{c,i} = 1.96 \sqrt{\hat{\sigma}_c^2 \left(1 + x_{c,i}^\top (X_c^\top X_c)^+ x_{c,i}\right)}$$

Previously, `analyse` computed compound-specific fitted values $\hat{T}_{c,i}$ but sliced $h_{\text{overall}, i}$ from the pooled regression across all compounds. Each observation indexed by `row.Index` now retains its compound-matched pair $(\hat{T}_{c,i}, h_{c,i})$, preventing low-variance compounds (e.g., Hard) and high-variance compounds (e.g., Soft) from leaking variance into each other's bands.

---

## E. Test Results

| Check / Test | Before (Baseline) | After Phase 1 | Result |
| :--- | :--- | :--- | :--- |
| Backend full suite (`pytest -v`) | `32 passed, 1 warning in 33.00s` | `36 passed, 1 warning in 14.31s` | **PASSED** (0 failed) |
| `test_reports_generate_pdf_and_csv` | Passed (only verified linear slope & CSV/PDF headers; omitted multivariate check) | Verified CSV (`b0`..`b4_track_temp`) & decoded ASCII85+FlateDecode PDF streams (`b1_age`, `b4_track_temp`) + fallback empty case | **PASSED** |
| `test_telemetry_fastf1_labels_and_offline_fallback` | Not implemented | Verified mocked FastF1 labels, offline simulated fallback (`fallback=True`), `400` (`InvalidSessionError`), `404` (`MissingDataError`) on `/lap` & `/compare` | **PASSED** |
| `test_degradation_underdetermined_and_rank_deficient` | Not implemented | Verified $n \in \{3,4,5\}$ insufficient guard, single-stint rank deficiency ($\operatorname{rank}(X) < 5$), and multi-stint valid fit ($n > 5$) | **PASSED** |
| `test_degradation_compound_specific_prediction_bands` | Not implemented | Verified Soft scatter ($\pm 1.5\text{s}$, mean band width $> 5.0\text{s}$) vs Hard scatter ($\pm 0.02\text{s}$, mean band width $< 0.25\text{s}$) remain isolated | **PASSED** |
| `test_empty_compound_and_stint_filters` | Not implemented | Verified `/api/degradation` returns HTTP `200` (`empty_filter=True`, `n_laps=0`) on missing compound (`SOFT` for VER British GP) and nonexistent stint (`99`) | **PASSED** |
| Frontend TypeScript + Vite build (`tsc --noEmit && npm run build`) | Clean before edits | `tsc --noEmit` exit `0`; `vite build` `✓ built in 13.42s` (`dist/assets/index-C9L_clns.js 944.44 kB`) | **PASSED** |
| Live FastAPI & Vite endpoints | Not probed post-Phase-1 | `/api/health` (`ok`), `/api/reports/export.csv` (`b1_age=True`, `b4_track_temp=True`), `/api/reports/generate` (`%PDF-`, `13660` bytes), `/api/degradation` empty filters (`empty_filter=True`, `N_LAPS=0`), `/api/telemetry/lap` & `/compare` (`source=simulated`, `fallback=True`), UI `/command` & `/degradation` (`200 200`) | **PASSED** |

---

## F. API Compatibility

All existing API endpoint paths and HTTP methods remain intact. Changes are backward-compatible:
- `/api/degradation` keeps all response keys (`n_laps`, `n_used`, `n_outliers`, `overall_linear`, `per_compound_linear`, `per_stint_linear`, `advanced`, `series`, `laps_table`, `source`, `fallback`, `message`, `note`, `assumptions`) and adds optional/diagnostic fields (`empty_filter`, `insufficient_samples`, `rank`, `n_obs`, `n_params`, `rank_deficient`), returning HTTP `200` instead of `404` when filters match zero laps while retaining `400` / `404` for invalid session identifiers or genuinely missing base telemetry.
- `/api/telemetry/lap` and `/api/telemetry/compare` preserve existing JSON keys (`source`, `fallback`, `message`, `label`, channels, `delta`) and return simulated fallback rather than `503` when `OfflineNetworkError` occurs.
- `/api/reports/generate` and `/api/reports/export.csv` preserve request parameters, headers, media types, and CSV/PDF layout while populating multivariate coefficient rows cleanly.

---

## G. Remaining Issues

- **Pytest warning:** `anyio` emits `PytestRemovedIn10Warning: _pytest.python.CallSpec2 has been renamed to CallSpec` (upstream pytest-9 / anyio plugin warning; unrelated to Phase 1 fixes).
- **Bundle chunk size notice:** `vite build` emits an informational warning that `dist/assets/index-C9L_clns.js` is `944.44 kB` (> 500 kB); code-splitting was not modified per Phase 1 scope restrictions.
- **Browser visual re-screenshot:** HTTP `200` on Vite routes `/command` and `/degradation` and full TypeScript + Vite build verification succeeded; interactive Chromium UI screenshots were not re-captured after the empty-filter guard edits.

---

## H. Phase 1 Completion

| Task | Classification | Verification Evidence |
| :--- | :--- | :--- |
| Bug 1: Multivariate OLS Reporting (`reporting.py`) | **VERIFIED FIXED** | `test_reports_generate_pdf_and_csv` + live CSV & `13,660`-byte PDF HTTP checks |
| Bug 2: FastF1 Telemetry Labeling & Offline Fallback (`main.py`) | **VERIFIED FIXED** | `test_telemetry_fastf1_labels_and_offline_fallback` + live `/lap` & `/compare` probes |
| Bug 3: Underdetermined Multivariate OLS (`degradation.py`) | **VERIFIED FIXED** | `test_degradation_underdetermined_and_rank_deficient` ($n=3,4,5$, rank-deficient, full) |
| Bug 4: Compound-Specific Prediction Bands (`degradation.py`) | **VERIFIED FIXED** | `test_degradation_compound_specific_prediction_bands` |
| Bug 5: Empty Compound & Stint Filter Handling (`main.py`, `degradation.py`, UI) | **VERIFIED FIXED** | `test_empty_compound_and_stint_filters` + live HTTP checks + `tsc` & `vite build` |

**Phase 1 Verified Completion:** **5 / 5 = 100%** (all critical Phase 1 bugs fixed, tested, and verified after final edits).

---

## I. Phase 2 Readiness

The codebase is stable (`36/36` backend tests passing, clean frontend build, live FastAPI + Vite operational) and ready for **Phase 2 (Complete Existing Functionality)** work deferred out of Phase 1:
1. Eliminate remaining Command Center hardcoded UI elements (e.g., static telemetry cards/gauges or `±0.22s` / `88%` summary values if not driven dynamically by session endpoints) and inspect interactive empty-filter rendering across secondary pages.
2. Replace remaining stubbed circuit / track geometry fallbacks with validated `bacinger/f1-circuits` GeoJSON metadata and consistent unit scaling in `circuits.py` / `CircuitIntelligence.tsx`.
3. Complete full end-to-end persistence wiring (Supabase PostgreSQL + RLS vs SQLite fallback) and extended OpenF1 live timing / weather / stint verification.
4. Implement Phase 3–5 enhancements (numerical edge-case hardening across all math/PCA modules, Monte Carlo strategy simulation, and CI/production packaging).
