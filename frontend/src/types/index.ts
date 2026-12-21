export type DataSourceMode = 'simulated' | 'fastf1';

export type CompoundFilter = 'ALL' | 'SOFT' | 'MEDIUM' | 'HARD';

export type StintFilter = 'ALL' | number;

export type StatusBadgeState = 'simulated' | 'fallback' | 'connected' | 'loading' | 'unavailable';

export type SessionOption = {
  code: string;
  name: string;
};

export type StintOption = {
  stint: number;
  compound: string;
  laps: number;
  start_lap: number;
  end_lap: number;
};

export type NavPageId =
  | 'command'
  | 'degradation'
  | 'telemetry'
  | 'circuits'
  | 'strategy'
  | 'performance'
  | 'math'
  | 'reports';

export interface LapRecord {
  lap: number;
  stint: number;
  compound: string;
  tyre_age: number;
  lap_time: number;
  track_temp?: number | null;
  sector_1?: number | null;
  sector_2?: number | null;
  sector_3?: number | null;
  top_speed_kmh?: number | null;
  full_throttle_pct?: number | null;
  source: string;
}

export interface CompoundFit {
  T0: number;
  k: number;
  T0_se?: number;
  k_se?: number;
  r2: number;
  r2_adj?: number | null;
  sigma?: number;
  n?: number;
}

export interface StintFit extends CompoundFit {
  stint: number;
  compound: string;
}

export interface DegradationSeriesPoint {
  lap: number;
  stint: number;
  compound: string;
  tyre_age: number;
  measured_lap_time: number;
  linear_pred: number;
  linear_band_low: number;
  linear_band_high: number;
  advanced_pred: number;
  residual_linear: number;
  residual_advanced: number;
  is_outlier: boolean;
  outlier_reason: string;
}

export interface AnnotatedLapRow {
  lap: number;
  tyre_age: number;
  lap_time: number;
  compound: string;
  stint: number;
  is_outlier: boolean;
  outlier_reason: string;
}

export interface DegradationAnalysis {
  n_laps: number;
  n_used: number;
  n_outliers?: number;
  exclude_outliers?: boolean;
  empty_filter?: boolean;
  overall_linear?: CompoundFit | null;
  per_compound_linear: Record<string, CompoundFit>;
  compound_forecasts?: Record<
    string,
    Array<{
      tyre_age: number;
      predicted_lap_time: number;
      band_low: number;
      band_high: number;
      half_width: number;
      label: string;
    }>
  >;
  per_stint_linear?: StintFit[];
  advanced: {
    coef: Record<string, number>;
    se?: Record<string, number>;
    r2: number;
    r2_adj?: number | null;
    sigma?: number | null;
    condition_number?: number | null;
    rank?: number;
    n_obs?: number;
    n_params?: number;
    insufficient_samples?: boolean;
    rank_deficient?: boolean;
    warning: string;
  };
  series?: DegradationSeriesPoint[];
  laps_table?: AnnotatedLapRow[];
  assumptions?: string[];
  source: string;
  fallback?: boolean;
  message?: string;
  note: string;
}

export interface CircuitInfo {
  event: string;
  circuit: string;
  country: string;
  geojson_id?: string;
  geometry_source?: string;
  length_km: number;
  race_laps: number;
  turns?: number | null;
  drs_zones?: number | null;
  base_lap_s: number;
  pit_loss_s: number;
  abrasion: number;
  thermal_stress: number;
  lateral_load: number;
  downforce: string;
  deg_multiplier: number;
  notes: string;
}

export interface DriverInfo {
  code: string;
  name: string;
  team: string;
}

export interface MetaResponse {
  events: CircuitInfo[];
  drivers: DriverInfo[];
  sessions: string[];
  seasons: number[];
}

export interface StintSummary {
  stint: number;
  compound: string;
  laps: number;
  avg_lap_time: number;
  best_lap_time: number;
  avg_track_temp: number | null;
  max_speed_kmh: number | null;
}

export interface TelemetryResponse {
  source: string;
  fallback?: boolean;
  label: string;
  stints: StintSummary[];
  laps: LapRecord[];
}

export interface TelemetryPhysics {
  max_speed_kmh: number | null;
  min_corner_speed_kmh: number | null;
  peak_braking_g: number | null;
  longest_braking_distance_m: number | null;
  drs_active_pct: number | null;
}

export interface TelemetryLapData {
  source: string;
  fallback?: boolean;
  label: string;
  distance: number[];
  speed_kmh: Array<number | null> | null;
  throttle_pct: Array<number | null> | null;
  brake_pct: Array<number | null> | null;
  rpm: Array<number | null> | null;
  gear: Array<number | null> | null;
  drs?: Array<number | null> | null;
  physics?: TelemetryPhysics | null;
  available_channels?: string[];
  lap_time: number | null;
  compound: string | null;
  tyre_age: number | null;
}

export interface TelemetryCompareData {
  source: string;
  fallback?: boolean;
  label: string;
  primary: {
    driver: string;
    lap: number;
    distance: number[];
    speed_kmh: Array<number | null> | null;
    throttle_pct: Array<number | null> | null;
    brake_pct: Array<number | null> | null;
    rpm: Array<number | null> | null;
    gear: Array<number | null> | null;
    drs?: Array<number | null> | null;
    available_channels?: string[];
    lap_time: number | null;
    compound: string | null;
    tyre_age: number | null;
  };
  secondary: {
    driver: string;
    lap: number;
    distance: number[];
    speed_kmh: Array<number | null> | null;
    throttle_pct: Array<number | null> | null;
    brake_pct: Array<number | null> | null;
    rpm: Array<number | null> | null;
    gear: Array<number | null> | null;
    drs?: Array<number | null> | null;
    available_channels?: string[];
    lap_time: number | null;
    compound: string | null;
    tyre_age: number | null;
  } | null;
  delta: {
    speed_kmh: Array<number | null> | null;
    throttle_pct: Array<number | null> | null;
    brake_pct: Array<number | null> | null;
  } | null;
}

export interface CircuitTrackData {
  source: string;
  fallback?: boolean;
  label: string;
  geojson_id?: string;
  geometry_source?: string;
  physical_length_m?: number;
  max_curvature_inv_m?: number;
  x: number[];
  y: number[];
  distance: number[];
  speed_kmh: number[];
  sectors: number[];
  lap_time: number | null;
  compound: string | null;
}

export interface SupabaseStatus {
  backend: string;
  schema: string;
  supabase_url_configured: boolean;
  supabase_url: string | null;
  postgres_connected: boolean;
  project_ref?: string;
  schema_tables?: string[];
  rls_enabled?: boolean;
}

export interface OpenF1SessionInsights {
  source: string;
  fallback: boolean;
  session_key: number | null;
  meeting_location: string;
  circuit_short_name: string;
  driver: {
    code: string;
    number: number;
    full_name: string;
    team: string;
    team_colour: string;
  };
  stints: Array<{
    stint: number;
    compound: string;
    lap_start: number;
    lap_end: number;
    tyre_age_at_start: number;
  }>;
  stint_summary?: Array<{
    stint: number;
    compound: string;
    lap_start: number;
    lap_end: number;
    laps_counted: number;
    avg_lap_time: number | null;
    best_lap_time: number | null;
  }>;
  pit_stops: Array<{
    lap: number;
    pit_duration: number | null;
    lane_duration: number | null;
  }>;
  weather: {
    track_temp: number | null;
    air_temp: number | null;
    humidity: number | null;
    rainfall: number | null;
    wind_speed: number | null;
  };
  laps: Array<{
    lap: number;
    lap_time: number | null;
    sector_1: number | null;
    sector_2: number | null;
    sector_3: number | null;
    i1_speed: number | null;
    i2_speed: number | null;
    st_speed: number | null;
    is_pit_out: boolean;
  }>;
  race_control?: Array<{
    lap: number | null;
    category: string;
    flag: string;
    message: string;
  }>;
  message: string;
}

export interface JolpicaRaceSummary {
  available: boolean;
  source: string;
  fallback: boolean;
  cached?: boolean;
  season: number;
  round: number | null;
  race_name: string;
  classification: Array<{
    position: number;
    grid: number;
    driver: string;
    full_name: string;
    constructor: string;
    laps: number;
    status: string;
    points: number;
    fastest_lap_time: string | null;
  }>;
  driver_standings: Array<{
    position: number;
    driver: string;
    full_name: string;
    constructor: string;
    points: number;
    wins: number;
  }>;
  message: string;
}

export interface PcaPoint {
  driver: string;
  name: string;
  team: string;
  pc1: number;
  pc2: number;
  metrics: {
    avg_lap_time: number;
    pace_std: number;
    deg_slope_k: number;
    mean_tyre_age: number;
    stint_count: number;
    best_lap_time?: number;
    avg_track_temp?: number;
  };
}

export interface PcaResponse {
  source: string;
  fallback?: boolean;
  label: string;
  available_features?: string[];
  features: string[];
  explained_variance_ratio: number[];
  cumulative_variance?: number[];
  eigenvalues?: number[];
  svd_singular_values?: number[];
  eigenvectors?: number[][];
  covariance_matrix?: {
    variables: string[];
    matrix: number[][];
  };
  correlation_matrix?: {
    variables: string[];
    matrix: number[][];
  };
  driver_summary?: Array<{
    driver: string;
    name: string;
    team: string;
    n_laps: number;
    avg_lap_time: number;
    best_lap_time: number;
    pace_std: number;
    deg_slope_k: number;
    mean_tyre_age: number;
    stint_count: number;
    avg_track_temp: number;
  }>;
  compound_summary?: Array<{
    compound: string;
    laps: number;
    mean_lap_time: number;
    median_lap_time: number;
    best_lap_time: number;
    std_lap_time: number;
    q25: number;
    q75: number;
  }>;
  distributions?: {
    histogram: Array<Record<string, number | string>>;
    drivers: string[];
    compounds: string[];
    driver_box_stats: Array<{
      driver: string;
      min: number;
      q25: number;
      median: number;
      q75: number;
      max: number;
      mean: number;
      std: number;
    }>;
  };
  points: PcaPoint[];
  loadings: { feature: string; pc1: number; pc2: number; eigvec_1?: number; eigvec_2?: number }[];
  explanations?: {
    pc1: string;
    pc2: string;
    correlation: string;
    drivers: string;
    compounds: string;
  };
}

export interface SavedReport {
  id: number;
  title: string;
  kind: string;
  source: string;
  driver: string;
  event: string;
  season: number;
  payload: Record<string, unknown>;
  created_at: string;
}

export interface SessionLoadJob {
  job_id: string;
  season: number;
  event: string;
  session: string;
  driver: string;
  requested_source: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  source: string;
  fallback: boolean;
  message: string;
  n_laps: number;
}

export type Compound = 'SOFT' | 'MEDIUM' | 'HARD';

export interface StintInput {
  compound: Compound;
  laps: number;
}

export interface StrategyInput {
  name: string;
  stints: StintInput[];
}

export interface SimResultItem {
  name: string;
  lap_times: number[];
  pit_stops: number;
  pit_loss_total: number;
  total_time: number;
}

export interface SimResponse {
  label: string;
  results: SimResultItem[];
  fastest: string;
  gaps: Record<string, number>;
}

export interface Toast {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  duration?: number;
}

export interface ToastContextValue {
  notify: (message: string, type?: Toast['type']) => void;
  dismiss: (id: string) => void;
  toasts: Toast[];
}

export interface SelectOption {
  value: string;
  label: string;
}

export interface KpiCardProps {
  label: string;
  value: string | number;
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  subtext?: string;
  subtextTone?: 'up' | 'down' | 'neutral';
  icon?: React.ReactNode;
  accentColor?: string;
  sparkline?: number[];
  className?: string;
}

export interface ChartCardProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  loading?: boolean;
  error?: string;
}

export interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  message: string;
  action?: React.ReactNode;
  className?: string;
}

export interface ErrorStateProps {
  title: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export type ReplayCameraMode = 'driver' | 'front' | 'chase';
export type ReplayMode = 'telemetry' | 'footage';
export type ReplayAvailabilityStatus = 'both' | 'footage_only' | 'telemetry_only' | 'unavailable';

export interface ReplayFrame {
  t_s: number;
  distance: number;
  x: number;
  y: number;
  speed_kmh: number | null;
  throttle_pct: number | null;
  brake_pct: number | null;
  sector: 1 | 2 | 3;
  lap: number;
  total_laps: number;
}

export interface FootageRecording {
  id: string;
  season: number;
  event: string;
  session: string;
  driver: string;
  camera_angle: ReplayCameraMode;
  video_source: string | null;
  thumbnail?: string | null;
  duration_s?: number | null;
  resolution?: string | null;
  available: boolean;
}

export interface ReplayFootageMeta {
  available: boolean;
  available_cameras?: ReplayCameraMode[];
  recordings?: FootageRecording[];
  source_type: string | null;
  url: string | null;
  label: string;
  reason: string;
}

export interface ReplaySessionData {
  season: number;
  event: string;
  session: string;
  driver: string;
  lap: number;
  total_laps: number;
  compound?: string | null;
  source: string;
  requested_source: DataSourceMode;
  fallback: boolean;
  cached_replay: boolean;
  message: string;
  label: string;
  duration_s: number;
  sectors: number[];
  geojson_id?: string | null;
  physical_length_m?: number | null;
  frames: ReplayFrame[];
  footage: ReplayFootageMeta;
}

export interface ReplayLibraryItem {
  id: string;
  season: number;
  event: string;
  session: string;
  driver?: string;
  circuit: string;
  country: string;
  geojson_id?: string | null;
  race_laps: number;
  length_km: number;
  telemetry_replay_available: boolean;
  fastf1_cached: boolean;
  footage_available: boolean;
  availability_status: ReplayAvailabilityStatus;
  available_cameras: ReplayCameraMode[];
  recordings: FootageRecording[];
  footage_source: string | null;
  footage_status: string;
}
