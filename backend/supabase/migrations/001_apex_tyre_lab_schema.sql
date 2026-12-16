-- Isolated APEX TYRE LAB schema inside Supabase project (preserves existing public schema tables)
CREATE SCHEMA IF NOT EXISTS apex_tyre_lab;

GRANT USAGE ON SCHEMA apex_tyre_lab TO anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS apex_tyre_lab.circuits_catalog (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_name text NOT NULL UNIQUE,
    circuit_name text NOT NULL,
    country text NOT NULL,
    geojson_id text,
    length_km double precision NOT NULL,
    race_laps integer NOT NULL,
    base_lap_s double precision NOT NULL,
    pit_loss_s double precision NOT NULL,
    abrasion integer NOT NULL CHECK (abrasion BETWEEN 1 AND 5),
    thermal_stress integer NOT NULL CHECK (thermal_stress BETWEEN 1 AND 5),
    lateral_load integer NOT NULL CHECK (lateral_load BETWEEN 1 AND 5),
    downforce text NOT NULL,
    deg_multiplier double precision NOT NULL,
    notes text NOT NULL DEFAULT '',
    geometry_source text NOT NULL DEFAULT 'bacinger/f1-circuits',
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS apex_tyre_lab.cached_lap_sessions (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    season integer NOT NULL,
    event text NOT NULL,
    session text NOT NULL,
    driver text NOT NULL,
    requested_source text NOT NULL,
    actual_source text NOT NULL,
    fallback boolean NOT NULL DEFAULT false,
    message text NOT NULL DEFAULT '',
    laps_json jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_apex_session_key UNIQUE (season, event, session, driver, requested_source)
);

CREATE INDEX IF NOT EXISTS idx_apex_cached_sessions_lookup
    ON apex_tyre_lab.cached_lap_sessions (season, event, session, driver);

CREATE TABLE IF NOT EXISTS apex_tyre_lab.saved_reports (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title text NOT NULL,
    kind text NOT NULL,
    source text NOT NULL,
    driver text NOT NULL,
    event text NOT NULL,
    season integer NOT NULL,
    payload jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_apex_saved_reports_created_at
    ON apex_tyre_lab.saved_reports (created_at DESC);

CREATE TABLE IF NOT EXISTS apex_tyre_lab.session_load_jobs (
    job_id text PRIMARY KEY,
    season integer NOT NULL,
    event text NOT NULL,
    session text NOT NULL,
    driver text NOT NULL,
    requested_source text NOT NULL,
    status text NOT NULL,
    actual_source text NOT NULL DEFAULT '',
    fallback boolean NOT NULL DEFAULT false,
    message text NOT NULL DEFAULT '',
    n_laps integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_apex_load_jobs_status
    ON apex_tyre_lab.session_load_jobs (status, updated_at DESC);

ALTER TABLE apex_tyre_lab.circuits_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE apex_tyre_lab.cached_lap_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE apex_tyre_lab.saved_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE apex_tyre_lab.session_load_jobs ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON apex_tyre_lab.circuits_catalog TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA apex_tyre_lab TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA apex_tyre_lab TO service_role;

DROP POLICY IF EXISTS circuits_public_read ON apex_tyre_lab.circuits_catalog;
CREATE POLICY circuits_public_read
    ON apex_tyre_lab.circuits_catalog
    FOR SELECT
    TO anon, authenticated
    USING (true);

DROP POLICY IF EXISTS cached_sessions_service_all ON apex_tyre_lab.cached_lap_sessions;
CREATE POLICY cached_sessions_service_all
    ON apex_tyre_lab.cached_lap_sessions
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS saved_reports_service_all ON apex_tyre_lab.saved_reports;
CREATE POLICY saved_reports_service_all
    ON apex_tyre_lab.saved_reports
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS load_jobs_service_all ON apex_tyre_lab.session_load_jobs;
CREATE POLICY load_jobs_service_all
    ON apex_tyre_lab.session_load_jobs
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);
