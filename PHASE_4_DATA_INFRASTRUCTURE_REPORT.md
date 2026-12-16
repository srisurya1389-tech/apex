# PHASE 4: F1 DATA AND INFRASTRUCTURE REPORT — APEX TYRE LAB

**Audit & Implementation Phase:** Phase 4 — F1 Data Pipeline, Reliability, Caching, Integrations & Database Infrastructure  
**Repository:** `APEX-TYRE-LAB` (baseline post-Phase-3: `43 passed` tests, clean Vite build)  
**Security Rule:** Zero secrets, passwords, database credentials, or API tokens are exposed in this report.

---

## 1. Existing Data Architecture

APEX TYRE LAB routes F1 session, timing, telemetry, and track requests through a deterministic fallback and validation pipeline:

1. **Request Ingestion (`backend/app/main.py`):** Endpoints accept `source` (`"simulated"` | `"fastf1"`), `season`, `event`, `session`, `driver`, `compound`, and `stint`.
2. **Session Orchestration & Persistence (`session_loader.py`, `storage.py`, `db.py`):**
   - Validates parameters (`season` in `[2018, 2026]`, `session` in `VALID_SESSION_CODES`, non-empty `event`).
   - Checks SQLAlchemy `cached_lap_sessions` (`storage.get_cached_laps`) with TTL validation before loading from upstream sources.
   - Deduplicates concurrent background session load jobs (`start_background_session_load`).
3. **Upstream & Synthetic Adapters (`backend/app/data/`):**
   - `fastf1_source.py` — Historical F1 schedules, driver rosters, lap timing/compounds/weather, lap telemetry channels, and track coordinates (`fastf1==3.4.4` + disk cache `.fastf1-cache`).
   - `openf1_source.py` — Live/historical REST timing, stints, pit stops, and weather from `https://api.openf1.org/v1` with bounded TTL cache (`900s`, max 64 entries) and retry backoff.
   - `simulated.py` & `circuits.py` — Seeded deterministic lap/telemetry generator + 18 bundled `bacinger/f1-circuits` GeoJSON track outlines (14 configured Grand Prix circuits).
   - `validation.py` *(added in Phase 4)* — Centralized validation, unit conversion, duplicate removal, physical bounds checks, and strict missing-value preservation.
4. **Analytical Consumers & Frontend Presentation:** Sanitized DataFrames/payloads feed `degradation.py`, `intelligence.py`, `strategy.py`, `reporting.py`, and React views with `source`, `fallback`, `cached`, `message`, and `validation` provenance metadata.

---

## 2. Sources and Endpoints Inspected

| Adapter / Service | Endpoints / Functions Inspected |
| :--- | :--- |
| FastF1 (`fastf1_source.py`) | `load_laps`, `fetch_events_schedule`, `fetch_session_drivers`, `load_telemetry`, `load_circuit_position_data` via `/api/events`, `/api/drivers`, `/api/laps`, `/api/degradation`, `/api/telemetry`, `/api/telemetry/lap`, `/api/telemetry/compare`, `/api/circuit/track`, `/api/sessions/load` |
| OpenF1 (`openf1_source.py`) | `fetch_openf1_session_insights`, `simulated_openf1_insights` via `/api/openf1/session-insights` |
| Validation (`validation.py`) | `validate_lap_dataframe`, `validate_telemetry_payload`, `validate_openf1_records`, `normalize_compound` |
| Cache & Jobs (`storage.py`, `session_loader.py`) | `get_cached_laps`, `save_cached_laps`, `upsert_load_job`, `get_load_job`, `load_session_laps`, `start_background_session_load` |
| Database & Supabase (`db.py`, `001_apex_tyre_lab_schema.sql`) | `get_db_status`, `init_db`, `reconfigure_engine`, `/api/health`, `/api/supabase/status`, `/api/reports*`, live Supabase project `kwfucutqpzcnbrbuvrem` via MCP |

---

## 3. FastF1 Verification Results

### Environment Discovery & Installation
- On initial Phase 4 inspection, `fastf1` was declared in `requirements.txt` (`fastf1==3.4.4`) but absent from `backend\.venv`. Installing `fastf1==3.4.4` into `backend\.venv` enabled genuine upstream testing while keeping all existing unit tests passing.

### Genuine Upstream Behavior & Bug Fixed
- **Schedules (`fetch_events_schedule(2024)`):** Succeeded live against FastF1 upstream, returning **24 events** (`FASTF1_EVENTS_LIVE: fastf1 False 24`).
- **Session Timing & Telemetry (`s.load()`):** Live probing against `2024 British Grand Prix (R)` revealed that `https://livetiming.formula1.com/static/2024/...` returned **HTTP `401`** (with `livetiming-mirror.fastf1.dev` and `ergast.com` returning `404`), causing `fastf1==3.4.4` `s.load()` to log warnings and exit without populating `s.laps` or `s.results`. Accessing `s.laps` then raised `DataNotLoadedError`, which `fastf1_source.py` previously caught inside `MissingDataError -> HTTP 404`, breaking simulated fallback whenever `fastf1` was installed.
- **Fixes Applied in `fastf1_source.py`:**
  1. Reclassified `DataNotLoadedError` inside `load_laps`, `fetch_session_drivers`, `load_telemetry`, and `load_circuit_position_data` as `OfflineNetworkError`, restoring clean labeled simulated fallback (`source: "simulated", fallback: True`) instead of `404`.
  2. Removed fabricated `30.0°C` default `TrackTemp` fallback when FastF1 weather data is absent — missing weather now remains `NaN` / `None`.
  3. Replaced naive `dl.Compound.astype(str)` (which converted `NaN` into literal `"nan"` and bypassed `.dropna()`) and raw `.astype(int)` casts (which raised `IntCastingNaNError` on missing `TyreLife`/`Stint`) with numeric coercion and centralized `validate_lap_dataframe` sanitization.

---

## 4. OpenF1 Verification Results

- **Live Connectivity (`api.openf1.org/v1`):** Verified live end-to-end on `2024 British Grand Prix (R)` (`VER`) returning real historical session key `9558` with **52 laps**, **3 stints**, **2 pit stops**, and Silverstone weather (`track_temp: 26.2°C`, `air_temp: 16.0°C`, `humidity: 68.0%`, `rainfall: 0`, `wind_speed: 1.6 m/s`).
- **Silent Wrong-Driver Bug Fixed:** Previously, if the requested driver was absent from `/drivers`, `openf1_source.py` fell back to `drivers_raw[0]` — returning another driver's telemetry under the requested driver's identity. Now raises `OpenF1UnavailableError` strictly.
- **Retry, Cache & Sanitization Hardened:** Added up to 3 retry attempts for HTTP `429`, `502`, `503`, `504` and `httpx.TransportError` (respecting `Retry-After` headers when present), bounded the in-memory OpenF1 cache (`_MAX_CACHE_ENTRIES = 64`, `900s` TTL, `"cached"` metadata), and piped all stints, laps, pit stops, and weather records through `validate_openf1_records`.

---

## 5. Data Validation Rules (`backend/app/data/validation.py`)

| Dataset | Validation & Normalization Rules Applied |
| :--- | :--- |
| **Lap DataFrames (`validate_lap_dataframe`)** | Enforces required columns (`lap`, `stint`, `tyre_age`, `lap_time`, `compound`); converts `Timedelta` and mixed object columns cleanly to float seconds; canonicalizes compounds (`S/M/H/I/W` $\to$ `SOFT/MEDIUM/HARD/INTERMEDIATE/WET`) and drops missing/`NaN`/`"nan"` compounds; drops rows outside physical bounds (`lap` $\in [1, 200]$, `stint` $\in [1, 20]$, `tyre_age` $\in [0, 200]$, `lap_time` $\in [25\text{s}, 600\text{s}]$); deduplicates `lap` ascending; **nullifies** (never invents) implausible sensors (`track_temp` $\notin [-20, 80]^\circ\text{C}$, `top_speed_kmh` $\notin (40, 420]$, `full_throttle_pct` $\notin [0, 100]$, non-positive sectors). |
| **Telemetry Payloads (`validate_telemetry_payload`)** | Validates length alignment against `distance`; nulls out-of-range/non-finite samples (`speed_kmh` $[0, 420]$, `throttle_pct`/`brake_pct` $[0, 100]$, `rpm` $[0, 20000]$, `gear` $[0, 8]$); maintains `available_channels` and preserves `None` for missing channels without zero-filling. |
| **OpenF1 Records (`validate_openf1_records`)** | Enforces positive lap numbers, deduplicated sorted laps (`lap_duration` $\in [25, 600]\text{s}$), positive sectors and valid speed traps (`40..420 km/h`), valid stints (`lap_start >= 1`, `lap_end >= lap_start`), non-negative pit durations (`0..300s`), and physical weather bounds (`humidity` $0..100\%$, `track_temp` $-20..80^\circ\text{C}$, `air_temp` $-30..65^\circ\text{C}$). |

---

## 6. Cache Behaviour

1. **SQLAlchemy Lap Cache (`cached_lap_sessions`):**
   - Unique key `(season, event, session, driver, requested_source)`.
   - Added configurable TTL (`APEX_CACHE_TTL_S`, default `604800s` / 7 days); expired entries return `None` (`cache miss`).
   - Added RFC-8259 `_json_safe` (`allow_nan=False`) sanitization so `NaN` sensor cells serialize cleanly as JSON `null` (compatible with PostgreSQL `jsonb`).
   - Confirmed offline fallbacks (`source="fastf1"` falling back to `simulated`) are **never** written to `cached_lap_sessions` under `requested_source="fastf1"`, avoiding cache poisoning.
   - Cache hits now also pass through `validate_lap_dataframe`.
2. **Background Load Job Deduplication (`session_loader.py`):**
   - Added thread-safe `_INFLIGHT_LOADS` key tracking `(source, season, event, session, driver)` so concurrent `/api/sessions/load` calls reuse an existing `pending`/`running` job instead of spawning duplicate loader threads.
3. **OpenF1 Cache & FastF1 Disk Cache:**
   - FastF1 HTTP/pickle disk cache enabled in `FASTF1_CACHE` (`.fastf1-cache`).
   - OpenF1 in-memory TTL cache (`900s`) bounded to `64` entries with LRU/oldest eviction.

---

## 7. Database Verification (Supabase & SQLite)

| Target | Verification Outcome |
| :--- | :--- |
| **Supabase PostgreSQL 17 (`kwfucutqpzcnbrbuvrem`)** | Verified via Supabase MCP (`list_projects`, `list_tables`, `get_advisors`): project is `ACTIVE_HEALTHY` (PostgreSQL `17.12.0.002`); `apex_tyre_lab` schema is provisioned with all 4 tables RLS-enabled (`circuits_catalog`: 14 rows; `cached_lap_sessions`: 0 rows; `saved_reports`: 0 rows; `session_load_jobs`: 0 rows) and zero RLS policy lint warnings on `apex_tyre_lab`. |
| **Local Backend Connection (`db.py`)** | `SUPABASE_DB_URL` / `DATABASE_URL` is intentionally unset in local `.env` (only `SUPABASE_URL` is set), so runtime defaults cleanly to local SQLite (`apex_lab.db`). Upgraded `get_db_status()` to execute an actual `SELECT 1` probe (`db_reachable`, `postgres_connected`, sanitized `db_error`). |
| **Database Unavailability Resilience (`storage.py`, `main.py`)** | Cache reads/writes (`get_cached_laps`, `save_cached_laps`) catch `SQLAlchemyError` gracefully so analytics endpoints continue functioning without crash during DB outages; `/api/reports*` and `/api/sessions/load*` raise `DatabaseUnavailableError -> HTTP 503` cleanly instead of unhandled HTTP `500`. Report exports (`POST /api/reports/generate`) degrade safely if `save_history` fails during a DB outage. Schema left completely untouched. |

---

## 8. Offline and Failure Mode Testing Matrix

| Scenario | Test Coverage & Evidence | Observed Behavior |
| :--- | :--- | :--- |
| **FastF1 Available (Schedule Live / Mocked Session Telemetry)** | Live `/api/events?source=fastf1` + `test_fastf1_mocked_success_and_sqlalchemy_cache` | Live schedule returned `24` 2024 events; mocked FastF1 laps populated SQLAlchemy cache with `source="fastf1"`, `fallback=False`. |
| **FastF1 Unavailable (`livetiming.formula1.com` 401 / Network Offline / Missing Package)** | Live `/api/laps?source=fastf1` + `test_fastf1_data_not_loaded_falls_back_and_no_fake_temp` + `test_fastf1_mocked_offline_fallback` | Reclassified `DataNotLoadedError` as `OfflineNetworkError`; returned `52` clearly labeled `simulated` fallback laps (`fallback=True`) and did NOT poison FastF1 cache. |
| **OpenF1 Available (Live API)** | Live `/api/openf1/session-insights?source=fastf1&event=British%20Grand%20Prix&driver=VER` | Returned real `openf1` session `9558` with `52` laps, `3` stints, `2` pit stops, and Silverstone weather. |
| **OpenF1 Unavailable / HTTP 429 / Wrong Driver** | `test_openf1_session_insights_live_mocked_and_fallback` + `test_openf1_driver_strictness_retry_and_cache` | Retried HTTP `429` cleanly, rejected missing driver strictly (no silent `drivers_raw[0]` substitution), fell back to `simulated` (`fallback=True`) when offline. |
| **Database Unavailable (`OperationalError`)** | `test_cache_ttl_json_nan_safety_and_db_unavailable` | Cache read/write degraded gracefully (`/api/laps` still returned valid rows); `/api/reports` returned explicit `HTTP 503`. |
| **Missing Telemetry Channels / Missing Weather** | `test_fastf1_missing_telemetry_channels_not_fabricated` + `test_fastf1_data_not_loaded_falls_back_and_no_fake_temp` | Missing `Throttle`/`Brake`/`RPM`/`nGear` kept as `None` (excluded from `available_channels`); missing `TrackTemp` kept as `NaN`/`None` instead of fake `30.0°C`. |
| **Invalid Session & Empty Session** | Live `season=1999 -> HTTP 400` + `test_fastf1_missing_data_and_invalid_session` + `test_empty_compound_and_stint_filters` | Invalid seasons/sessions return `HTTP 400`; genuinely missing driver laps in a loaded session return `HTTP 404`; empty compound/stint filters return `HTTP 200` `empty_filter: True`. |
| **Cache Hit / Miss & TTL Expiry** | Live `SIM_CACHE_MISS_HIT: False True` + `test_cache_ttl_json_nan_safety_and_db_unavailable` | 1st call computes & stores (`cached=False`), 2nd call hits DB (`cached=True`), expired TTL returns `None` (`cache miss`). |

---

## 9. Files Modified / Added

- `backend/app/data/validation.py` *(new)* — Shared validation & normalization module for lap DataFrames, telemetry channel arrays, and OpenF1 records.
- `backend/app/data/fastf1_source.py` — Reclassified FastF1 `DataNotLoadedError` as `OfflineNetworkError`, removed fabricated `30.0°C` default track temperature, prevented `NaN -> "nan"` string coercion, integrated `validate_lap_dataframe` and `validate_telemetry_payload`.
- `backend/app/data/openf1_source.py` — Removed silent `drivers_raw[0]` driver substitution, added retry/backoff (`429`/`5xx`/`TransportError`), bounded cache size (`64`), exposed `cached` metadata, integrated `validate_openf1_records`.
- `backend/app/db.py` — Added `DatabaseUnavailableError`, live `SELECT 1` reachability probe in `get_db_status()`, and resilient startup if configured DB is unreachable.
- `backend/app/services/storage.py` — Added configurable cache TTL (`APEX_CACHE_TTL_S`), RFC-8259 strict `_json_safe` (`allow_nan=False` for Postgres `jsonb`), graceful DB-outage cache bypass, and explicit `DatabaseUnavailableError` on report/job CRUD.
- `backend/app/services/session_loader.py` — Applied `validate_lap_dataframe` across cache hits and fresh loads, surfaced `validation` diagnostics, and added per-key in-flight background job deduplication.
- `backend/app/main.py` — Added `HTTP 503` `DatabaseUnavailableError` handlers on job/report routes, resilient report export history save, and `validation` payload field on `/api/laps`.
- `backend/tests/test_core.py` — Added 4 comprehensive Phase 4 tests (`test_data_validation_duplicates_bounds_compounds_and_missing_temp`, `test_fastf1_data_not_loaded_falls_back_and_no_fake_temp`, `test_openf1_driver_strictness_retry_and_cache`, `test_cache_ttl_json_nan_safety_and_db_unavailable`).

---

## 10. Test Results

| Check | Command | Outcome | Observed Summary |
| :--- | :--- | :--- | :--- |
| **Backend full test suite** | `.\.venv\Scripts\python.exe -m pytest -v` | **PASSED** | **`47 passed, 1 warning in 14.07s`** (0 failed; 43 baseline tests + 4 new Phase 4 validation, fallback, OpenF1, TTL & DB-outage tests; remaining warning is upstream `anyio` pytest-10 notice). |
| **Frontend TypeScript + Vite build** | `.\node_modules\.bin\tsc.cmd --noEmit && npm run build` | **PASSED** | Exit code `0`; `✓ built in 12.68s` (`dist/assets/index-Bj-QIxso.js 952.99 kB`). |
| **Live FastAPI endpoint probes (`127.0.0.1:8000`)** | Live Python GET/POST probes | **PASSED** | `/api/health` (`ok`, `db_reachable: True`, `sqlite`, `postgres_connected: False`), `/api/events?source=fastf1` (`fastf1 False 24`), `/api/laps?source=fastf1` (`simulated True 52`), `/api/openf1/session-insights?source=fastf1` (`openf1 False 9558 52 3 2`), `/api/laps` simulated miss/hit (`False True`, `78` validated rows), `/api/sessions/load` (`pending`). |

---

## 11. Remaining Limitations

1. **Upstream FastF1 Live Timing HTTP 401:** Because `https://livetiming.formula1.com/static/...` currently returns HTTP `401` (with `livetiming-mirror.fastf1.dev` and `ergast.com` returning `404`), historical FastF1 `s.load()` lap/car-telemetry downloads fall back cleanly to labeled `simulated` mode unless pre-populated in `.fastf1-cache` or fetched via an authenticated/mirror feed, while `api.openf1.org/v1` and FastF1 event schedules (`24` races) succeed live.
2. **Local Runtime DB Configuration:** Project `kwfucutqpzcnbrbuvrem` on Supabase PostgreSQL 17 has `apex_tyre_lab` tables and RLS policies ready, while local `.env` leaves `SUPABASE_DB_URL` / `DATABASE_URL` unset, so runtime uses SQLite (`apex_lab.db`) until a Postgres connection string is supplied.
3. **Simulated Telemetry Channels:** Simulated telemetry fallback generates synthetic channels at 100 normalized points and does not replicate real GPS telemetry trace features (always clearly flagged `source="simulated"`, `fallback=True`).
