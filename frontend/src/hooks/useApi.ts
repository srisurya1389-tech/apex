import { useState, useEffect, useCallback } from 'react';
import type {
  DataSourceMode,
  MetaResponse,
  DegradationAnalysis,
  LapRecord,
  CircuitInfo,
  DriverInfo,
  TelemetryResponse,
  PcaResponse,
  SavedReport,
  SessionLoadJob,
  SessionOption,
  StintOption,
} from '../types';

function toSearchParams(params: Record<string, unknown>): URLSearchParams {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      sp.append(key, String(value));
    }
  });
  return sp;
}

async function apiFetch<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(
    '/api/' + path,
    body !== undefined
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : undefined
  );

  const data = await res.json();
  if (!res.ok) {
    throw new Error(typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail));
  }
  return data as T;
}

async function apiDelete(path: string): Promise<void> {
  const res = await fetch('/api/' + path, { method: 'DELETE' });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail || `Delete failed (${res.status})`);
  }
}

interface UseMetaResult {
  meta: MetaResponse | null;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useMeta(): UseMetaResult {
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMeta = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<MetaResponse>('meta');
      setMeta(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load metadata');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMeta();
  }, [fetchMeta]);

  return { meta, loading, error, refetch: fetchMeta };
}

export function useSeasons() {
  const [seasons, setSeasons] = useState<number[]>([2024, 2023, 2022]);
  useEffect(() => {
    apiFetch<{ seasons: number[] }>('seasons')
      .then((res) => setSeasons(res.seasons))
      .catch(() => {});
  }, []);
  return seasons;
}

export function useEvents(season: number, source: DataSourceMode) {
  const [events, setEvents] = useState<CircuitInfo[]>([]);
  useEffect(() => {
    let cancelled = false;
    apiFetch<{ events: CircuitInfo[] }>(`events?season=${season}&source=${source}`)
      .then((res) => {
        if (!cancelled) setEvents(res.events);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [season, source]);
  return events;
}

export function useSessions(season: number, event: string) {
  const [sessions, setSessions] = useState<SessionOption[]>([
    { code: 'R', name: 'Race' },
    { code: 'Q', name: 'Qualifying' },
    { code: 'FP1', name: 'Practice 1' },
    { code: 'FP2', name: 'Practice 2' },
    { code: 'FP3', name: 'Practice 3' },
  ]);
  useEffect(() => {
    if (!event) return;
    let cancelled = false;
    apiFetch<{ sessions: SessionOption[] }>(`sessions?season=${season}&event=${encodeURIComponent(event)}`)
      .then((res) => {
        if (!cancelled) setSessions(res.sessions);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [season, event]);
  return sessions;
}

export function useDrivers(source: DataSourceMode, season: number, event: string, session: string) {
  const [drivers, setDrivers] = useState<DriverInfo[]>([]);
  useEffect(() => {
    if (!event) return;
    let cancelled = false;
    apiFetch<{ drivers: DriverInfo[] }>(
      `drivers?source=${source}&season=${season}&event=${encodeURIComponent(event)}&session=${session}`
    )
      .then((res) => {
        if (!cancelled) setDrivers(res.drivers);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [source, season, event, session]);
  return drivers;
}

export function useStints(
  source: DataSourceMode,
  season: number,
  event: string,
  session: string,
  driver: string,
  compound: string
) {
  const [stints, setStints] = useState<StintOption[]>([]);
  useEffect(() => {
    if (!event) return;
    let cancelled = false;
    const sp = toSearchParams({ source, season, event, session, driver });
    if (compound && compound !== 'ALL') sp.set('compound', compound);
    apiFetch<{ stints: StintOption[] }>('stints?' + sp.toString())
      .then((res) => {
        if (!cancelled) setStints(res.stints);
      })
      .catch(() => {
        if (!cancelled) setStints([]);
      });
    return () => {
      cancelled = true;
    };
  }, [source, season, event, session, driver, compound]);
  return stints;
}

interface UseSessionDataParams {
  source: DataSourceMode;
  season: number;
  event: string;
  session: string;
  driver: string;
  compound?: string;
  stint?: string | number;
  excludeOutliers?: boolean;
}

interface UseSessionDataResult {
  degradation: DegradationAnalysis | null;
  laps: LapRecord[];
  loading: boolean;
  loadingStatusText: string;
  fallback: boolean;
  fallbackMessage: string;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useSessionData(params: UseSessionDataParams): UseSessionDataResult {
  const [degradation, setDegradation] = useState<DegradationAnalysis | null>(null);
  const [laps, setLaps] = useState<LapRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingStatusText, setLoadingStatusText] = useState('');
  const [fallback, setFallback] = useState(false);
  const [fallbackMessage, setFallbackMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { source, season, event, session, driver, compound, stint, excludeOutliers = true } = params;

  const fetchData = useCallback(async () => {
    if (!event) return;
    setLoading(true);
    setError(null);
    setFallback(false);
    setFallbackMessage('');
    setLoadingStatusText('');
    try {
      if (source === 'fastf1') {
        setLoadingStatusText(`Starting background session load for ${season} ${event} (${session})...`);
        let job = await apiFetch<SessionLoadJob>('sessions/load', {
          source,
          season,
          event,
          session,
          driver,
        });
        while (job.status === 'pending' || job.status === 'running') {
          setLoadingStatusText(job.message || `Loading FastF1 session (${job.status})...`);
          await new Promise((r) => setTimeout(r, 450));
          job = await apiFetch<SessionLoadJob>(`sessions/load/${job.job_id}`);
        }
        if (job.status === 'failed') {
          throw new Error(job.message || 'Background session load failed.');
        }
      }

      const q = toSearchParams({ source, season, event, session, driver });
      if (compound && compound !== 'ALL') q.set('compound', compound);
      if (stint !== undefined && stint !== 'ALL') q.set('stint', String(stint));
      const degQ = new URLSearchParams(q);
      degQ.set('exclude_outliers', String(excludeOutliers));

      const [degData, lapData] = await Promise.all([
        apiFetch<DegradationAnalysis>('degradation?' + degQ.toString()),
        apiFetch<{ source: string; fallback?: boolean; message?: string; laps: LapRecord[] }>(
          'laps?' + q.toString()
        ),
      ]);
      setDegradation(degData);
      setLaps(lapData.laps);
      setFallback(Boolean(lapData.fallback));
      setFallbackMessage(lapData.message || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load session data');
      setDegradation(null);
      setLaps([]);
    } finally {
      setLoadingStatusText('');
      setLoading(false);
    }
  }, [source, season, event, session, driver, compound, stint, excludeOutliers]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { degradation, laps, loading, loadingStatusText, fallback, fallbackMessage, error, refetch: fetchData };
}

interface UseTelemetryParams extends UseSessionDataParams {}
interface UseTelemetryResult {
  telemetry: TelemetryResponse | null;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useTelemetry(params: UseTelemetryParams): UseTelemetryResult {
  const [telemetry, setTelemetry] = useState<TelemetryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchTelemetry = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = toSearchParams({
        source: params.source,
        season: params.season,
        event: params.event,
        session: params.session,
        driver: params.driver,
      });
      const data = await apiFetch<TelemetryResponse>('telemetry?' + q.toString());
      setTelemetry(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load telemetry');
      setTelemetry(null);
    } finally {
      setLoading(false);
    }
  }, [params.source, params.season, params.event, params.session, params.driver]);

  useEffect(() => {
    fetchTelemetry();
  }, [fetchTelemetry]);

  return { telemetry, loading, error, refetch: fetchTelemetry };
}

interface UseCircuitsResult {
  circuits: CircuitInfo[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useCircuits(): UseCircuitsResult {
  const [circuits, setCircuits] = useState<CircuitInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchCircuits = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{ circuits: CircuitInfo[] }>('circuits');
      setCircuits(data.circuits);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load circuits');
      setCircuits([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCircuits();
  }, [fetchCircuits]);

  return { circuits, loading, error, refetch: fetchCircuits };
}

interface UsePcaParams {
  source: DataSourceMode;
  season: number;
  event: string;
  session: string;
}
interface UsePcaResult {
  pca: PcaResponse | null;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function usePca(params: UsePcaParams): UsePcaResult {
  const [pca, setPca] = useState<PcaResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPca = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = toSearchParams({
        source: params.source,
        season: params.season,
        event: params.event,
        session: params.session,
      });
      const data = await apiFetch<PcaResponse>('performance/pca?' + q.toString());
      setPca(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load PCA data');
      setPca(null);
    } finally {
      setLoading(false);
    }
  }, [params.source, params.season, params.event, params.session]);

  useEffect(() => {
    fetchPca();
  }, [fetchPca]);

  return { pca, loading, error, refetch: fetchPca };
}

interface UseReportsResult {
  reports: SavedReport[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  saveReport: (payload: {
    title: string;
    kind: string;
    source: DataSourceMode;
    driver: string;
    event: string;
    season: number;
    payload: Record<string, unknown>;
  }) => Promise<void>;
  deleteReport: (id: number) => Promise<void>;
}

export function useReports(): UseReportsResult {
  const [reports, setReports] = useState<SavedReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{ reports: SavedReport[] }>('reports');
      setReports(data.reports);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reports');
      setReports([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const saveReport = useCallback(async (payload: {
    title: string;
    kind: string;
    source: DataSourceMode;
    driver: string;
    event: string;
    season: number;
    payload: Record<string, unknown>;
  }) => {
    await apiFetch('reports', payload);
    await fetchReports();
  }, [fetchReports]);

  const deleteReport = useCallback(async (id: number) => {
    await apiDelete(`reports/${id}`);
    setReports((prev) => prev.filter((r) => r.id !== id));
  }, []);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  return { reports, loading, error, refetch: fetchReports, saveReport, deleteReport };
}