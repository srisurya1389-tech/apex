# PHASE 5: INTEGRATION PROPOSAL & APPROVAL GATE — APEX TYRE LAB

**Phase:** Phase 5 — Advanced Features & External Repository Evaluation Gate  
**Baseline:** `47 passed, 1 warning` backend pytest tests; clean TypeScript & Vite build.  
**Policy:** No unapproved external repository code or unapproved major feature is implemented automatically. Only strictly scoped, mathematically grounded low-risk improvements inside the existing stack proceed; all other integrations await explicit user sign-off.

---

## Section A — Repository Assessment Summary (Verified via GitHub API)

| Repository | License Status | Maintenance | Architecture & Fit | Decision Tier |
| :--- | :--- | :--- | :--- | :--- |
| `theOehrly/Fast-F1` | **MIT** (verified `LICENSE`) | Active (`v3.10.0`, pushed `2026-11-29`) | Python package already used in `fastf1_source.py` (`v3.4.4` in `requirements.txt`). Latest `v3.x` supports `jolpica-f1` instead of retired `ergast.com`. | Upgrade `v3.4.4 -> v3.10.0` **Requires Approval** |
| `mar-antaya/2027-f1-predictions` | **NONE** (no license file) | Active (`2026-12-11`, 6 stars) | Contains only `README.md` + image (no model code yet); documents forecast-vs-actual reproducibility guidelines. | **Not Recommended** for code import (reproducibility principles used as concept reference only) |
| `br-g/openf1` | **CC BY-NC-SA 4.0** (verified `LICENSE`; ShareAlike + NonCommercial) | Active (`v1.10.4`, pushed `2026-12-09`) | Self-hosted FastAPI/MongoDB/MQTT backend powering `api.openf1.org/v1`. APEX TYRE LAB already consumes the REST API via `openf1_source.py`. | **Not Recommended** to self-host/duplicate; keep improving existing `openf1_source.py` REST consumer |
| `IAmTomShaw/f1-race-replay` | **NONE** (no license file) | Active (`2026-12-01`, 7,123 stars) | Native Python desktop GUI (`arcade`, `pyglet`, `pyside6`, `fastf1`); F1TV paywall caveat noted in README. | **Not Recommended** (unlicensed + desktop GUI stack incompatible); interactive web telemetry replay concept **Requires Approval** |

---

## Section B — Categorized Proposals

### Tier 1: Approved Low-Risk Improvements (Proceed Within Existing Architecture)

#### 1.1 Forward Tyre-Age OLS Forecast (`+1..+5` Laps) with Exact Student-$t$ Prediction Intervals
- **Problem it solves:** `degradation.py` currently computes in-sample OLS fits (`linear_pred` and Student-$t$ intervals) only for observed tyre ages in the session, without exposing out-of-sample forward tyre-age lap predictions requested under *"Tyre degradation forecasting"* / *"Lap-time prediction"*.
- **Existing implementation:** `backend/app/services/degradation.py` (`fit_linear`, `_ols_with_se`, `analyse`) + `frontend/src/pages/TyreDegradationLab.tsx`.
- **Proposed solution:** Extend `analyse` with an additive `forecast_horizon` dictionary inside each compound entry (or top-level `compound_forecasts`) computing $\hat{T}(L^*) = \hat{T}_0 + \hat{k} L^*$ and exact finite-sample Student-$t$ 95% prediction intervals $\pm t_{0.975, n-2}\hat{\sigma}\sqrt{1 + [1, L^*](X^\top X)^+[1, L^*]^\top}$ for $L^* \in [\max(L)+1, \max(L)+5]$ using the already-verified thin SVD factor of $X$, displayed clearly as `"Model-Estimated Forward Projection"` in `TyreDegradationLab.tsx`.
- **Repository or dependency:** None (reuses `numpy`, `scipy.stats.t`, existing FastAPI/React stack).
- **Licence status:** N/A (first-party code).
- **Technical compatibility:** 100% backward-compatible additive field on `/api/degradation`.
- **Expected benefits:** Real quantified lap-time projection with widening extrapolation uncertainty (`h(L*)` increases cleanly with distance from $\bar{L}$), strengthening mathematical explainability.
- **Risks:** Low; linear extrapolation outside observed stint ages is clearly labeled as a linear assumption caveat.
- **Files likely to change:** `backend/app/services/degradation.py`, `frontend/src/types/index.ts`, `frontend/src/pages/TyreDegradationLab.tsx`, `backend/tests/test_core.py`.
- **Estimated complexity:** Low (~1–2 hours).

#### 1.2 OpenF1 Live Stint Pace Summary Enrichment
- **Problem it solves:** `/api/openf1/session-insights` returns raw `stints` (compound & lap spans) and raw `laps`, forcing users to inspect individual lap arrays manually without aggregated stint pace metrics from OpenF1's real API data.
- **Existing implementation:** `backend/app/data/openf1_source.py` + `frontend/src/pages/TelemetryLab.tsx` OpenF1 Insights card.
- **Proposed solution:** Compute deterministic `stint_summary` (`stint`, `compound`, `laps_counted`, `avg_lap_time`, `best_lap_time`) directly from validated OpenF1 `laps` joined on `lap_start..lap_end` inside `openf1_source.py` (with identical simulated-fallback contract), displayed cleanly in `TelemetryLab.tsx`.
- **Repository or dependency:** None (uses existing `api.openf1.org/v1` JSON fetched in `openf1_source.py`).
- **Licence status:** OpenF1 API data consumption via existing adapter (no server code copied).
- **Technical compatibility:** Additive optional field (`stint_summary`) preserving all existing OpenF1 JSON fields.
- **Expected benefits:** Immediate side-by-side comparison between real OpenF1 stint pace and FastF1/simulated telemetry inside Telemetry Lab.
- **Risks:** Very low; skips laps outside stint intervals safely and keeps empty arrays safe.
- **Files likely to change:** `backend/app/data/openf1_source.py`, `frontend/src/types/index.ts`, `frontend/src/pages/TelemetryLab.tsx`, `backend/tests/test_core.py`.
- **Estimated complexity:** Low (~1 hour).

---

### Tier 2: Requires User Approval (DO NOT Implement Without Explicit Sign-Off)

#### 2.1 Upgrade `fastf1` (`3.4.4 -> 3.10.0`) for Jolpica-F1 & Current Upstream Timing Compatibility
- **Problem it solves:** `fastf1==3.4.4` hits retired `ergast.com` (`HTTP 404`) and older `livetiming` session handlers, whereas `theOehrly/Fast-F1 v3.10.0` migrates schedule/first-lap lookups to `jolpica-f1` and updates timing parsers.
- **Existing implementation:** `backend/requirements.txt` (`fastf1==3.4.4`), `backend/app/data/fastf1_source.py`.
- **Proposed solution:** Bump `fastf1>=3.10.0` in `requirements.txt`, upgrade inside `.venv`, and re-test all FastF1 endpoints + mocked unit tests. *(Note: F1TV telemetry restrictions upstream may still require fallback or user auth depending on session.)*
- **Repository or dependency:** `theOehrly/Fast-F1` (`PyPI: fastf1==3.10.0`).
- **Licence status:** **MIT License** (verified).
- **Technical compatibility:** High, though dependency resolution (`pandas`, `requests-cache`, Python 3.14 wheels) must be regression-tested.
- **Expected benefits:** Eliminates deprecated Ergast errors and keeps FastF1 parser aligned with modern F1 timing endpoints.
- **Risks:** Medium — version upgrade across transitive dependencies (`pandas`/`matplotlib`) and potential API behavior shifts.
- **Files likely to change:** `backend/requirements.txt`, `backend/app/data/fastf1_source.py`, `backend/tests/test_core.py`.
- **Estimated complexity:** Medium (~2–3 hours).

#### 2.2 Probabilistic Monte Carlo Strategy & Pit-Window Simulation
- **Problem it solves:** `StrategySimulator.tsx` / `strategy.py` currently run a single deterministic equation (`lap_time = base + offset + deg*age + fuel_gain*(N - lap)`), missing Safety Car probabilities, pit-lane variance, and strategy sensitivity bands.
- **Existing implementation:** `backend/app/services/strategy.py`, `frontend/src/pages/StrategySimulator.tsx`.
- **Proposed solution:** Add an optional Monte Carlo mode (`n_trials` seeded simulations sampling SC deployment windows, traffic noise, and pit-loss jitter) with win-probability distribution and 10th/50th/90th percentile finish times — following forecast-vs-actual reproducibility separation rules noted in `mar-antaya/2027-f1-predictions`.
- **Repository or dependency:** None (`numpy.random.default_rng`); zero external packages needed.
- **Licence status:** First-party code (no external code copied).
- **Technical compatibility:** Optional request flag on `/api/strategy/simulate` + toggle on `StrategySimulator.tsx`.
- **Expected benefits:** Turns deterministic arithmetic comparison into realistic risk-aware pit strategy evaluation while keeping `SIMULATION ONLY` boundaries explicit.
- **Risks:** Medium — runtime scaling if trial count is unbounded; must keep simulation assumptions transparent so stochastic outputs aren't mistaken for race certainty.
- **Files likely to change:** `backend/app/services/strategy.py`, `backend/app/main.py`, `frontend/src/pages/StrategySimulator.tsx`, `backend/tests/test_core.py`.
- **Estimated complexity:** Medium (~4 hours).

#### 2.3 Side-by-Side Historical Race & Season Comparison View
- **Problem it solves:** TopBar compares one session/event at a time; users cannot compare e.g. `2023 British GP` vs `2024 British GP` degradation slopes side by side.
- **Existing implementation:** `MainLayout.tsx` single-session context + `ReportsExports.tsx` saved JSON history.
- **Proposed solution:** Add `/api/sessions/compare` endpoint + a comparison sub-panel inside `PerformanceIntelligence.tsx` or `TyreDegradationLab.tsx`.
- **Repository or dependency:** None.
- **Licence status:** First-party code.
- **Technical compatibility:** Moderate; requires multi-session state without crowding the main single-session TopBar.
- **Expected benefits:** Direct year-over-year compound & track evolution comparison.
- **Risks:** Medium UI/UX complexity and doubles backend fetch cost per comparison.
- **Files likely to change:** `backend/app/main.py`, `frontend/src/pages/PerformanceIntelligence.tsx` or `TyreDegradationLab.tsx`.
- **Estimated complexity:** Medium–High (~5 hours).

#### 2.4 Interactive Web Telemetry Track Replay Scrubbing (Concept Inspired by `f1-race-replay`)
- **Problem it solves:** `CircuitIntelligence.tsx` displays static track speed heatmaps without scrubbing a cursor along lap distance to inspect corner speed/throttle/brake synchronized with track coordinates.
- **Existing implementation:** `frontend/src/pages/CircuitIntelligence.tsx` + `TelemetryLab.tsx`.
- **Proposed solution:** Build a lightweight React slider/playback scrubber over `/api/circuit/track` + `/api/telemetry/lap` distance indices inside `CircuitIntelligence.tsx`. (Pure React + SVG; ZERO code or dependencies taken from `IAmTomShaw/f1-race-replay`.)
- **Repository or dependency:** None (inspired conceptually only by telemetry replay UX).
- **Licence status:** Original implementation (strictly avoiding unlicensed `f1-race-replay` source).
- **Technical compatibility:** High (`trackData.distance` and telemetry `distance` both normalize `[0, 1]`).
- **Expected benefits:** Visually links Telemetry Lab braking/apex traces directly to GeoJSON circuit corners.
- **Risks:** Medium — requires careful distance resampling alignment and must clearly label simulated vs FastF1 speed/position sources.
- **Files likely to change:** `frontend/src/pages/CircuitIntelligence.tsx`.
- **Estimated complexity:** Medium (~3–4 hours).

---

### Tier 3: Not Recommended

1. **Direct Code Import or Desktop Integration from `IAmTomShaw/f1-race-replay`:**
   - **Reason:** Repository has **no open-source license (`NONE`)** — copying code violates copyright restrictions — and depends on native desktop GUI libraries (`arcade`, `pyglet`, `pyside6`) incompatible with our React/Vite/FastAPI architecture.
2. **Direct Code Import from `mar-antaya/2027-f1-predictions`:**
   - **Reason:** Repository has **no open-source license (`NONE`)** and contains no executable prediction code (only README + photo).
3. **Self-Hosting or Forking `br-g/openf1` Backend:**
   - **Reason:** Duplicates `api.openf1.org/v1` unnecessarily, adds heavy non-relational infrastructure (`MongoDB`, `motor`, `aiomqtt`, `boto3`), and carries **CC BY-NC-SA 4.0** ShareAlike/NonCommercial obligations that conflict with clean standalone reuse when public REST consumption via `openf1_source.py` already works cleanly.
