import { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import {
  AIPitWallAdvisor,
  CinematicHero,
  CircuitIntelligenceCard,
  CommandCenterHeader,
  DriverComparisonChart,
  KPIGrid,
  KeyInsightsCard,
  PerformanceMetricsCard,
  RaceFilterBar,
  TyreDegradationChart,
} from '../components/command';
import type { SimPreviewSummary } from '../components/command/KeyInsightsCard';
import { ReplayPanel } from '../components/replay/ReplayPanel';
import { ErrorState } from '../components/StateCards';
import type {
  CircuitInfo,
  DataSourceMode,
  DegradationAnalysis,
  LapRecord,
  PcaResponse,
  SessionOption,
  StatusBadgeState,
  StintOption,
  TelemetryLapData,
} from '../types';

interface CommandCenterContext {
  sourceMode: DataSourceMode;
  onChangeSourceMode: (mode: DataSourceMode) => void;
  season: number;
  onChangeSeason: (season: number) => void;
  seasons: number[];
  event: string;
  onSelectEvent: (event: string) => void;
  events: CircuitInfo[];
  session: string;
  onChangeSession: (session: string) => void;
  sessions: SessionOption[];
  driver: string;
  onChangeDriver: (driver: string) => void;
  drivers: string[];
  compound: string;
  onChangeCompound: (compound: string) => void;
  stint: string | number;
  onChangeStint: (stint: string | number) => void;
  stints: StintOption[];
  circuit?: CircuitInfo;
  degradation: DegradationAnalysis | null;
  laps: LapRecord[];
  loading: boolean;
  loadingStatusText?: string;
  statusState: StatusBadgeState;
  fallback?: boolean;
  fallbackMessage?: string;
  error: string;
  onFallbackToSimulated: () => void;
  onSelectLibraryRace: (season: number, event: string, session: string) => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  refetchSession: () => Promise<void>;
}

export function CommandCenter() {
  const {
    sourceMode,
    onChangeSourceMode,
    season,
    onChangeSeason,
    seasons,
    event,
    onSelectEvent,
    events,
    session,
    onChangeSession,
    sessions,
    driver,
    onChangeDriver,
    drivers,
    compound,
    onChangeCompound,
    stint,
    onChangeStint,
    stints,
    circuit,
    degradation,
    laps,
    loading,
    loadingStatusText,
    statusState,
    fallback,
    fallbackMessage,
    error,
    onFallbackToSimulated,
    onSelectLibraryRace,
    sidebarOpen,
    onToggleSidebar,
    refetchSession,
  } = useOutletContext<CommandCenterContext>();

  const [simPreview, setSimPreview] = useState<SimPreviewSummary | null>(null);
  const [pcaDrivers, setPcaDrivers] = useState<PcaResponse | null>(null);
  const [pcaLoading, setPcaLoading] = useState<boolean>(true);
  const [pcaError, setPcaError] = useState<string>('');
  const [telemetryLap, setTelemetryLap] = useState<TelemetryLapData | null>(null);
  const [telemetryLoading, setTelemetryLoading] = useState<boolean>(false);

  const filteredLaps = useMemo(() => {
    return laps.filter((l) => {
      if (compound !== 'ALL' && l.compound !== compound) return false;
      if (stint !== 'ALL' && l.stint !== stint) return false;
      return true;
    });
  }, [laps, compound, stint]);

  const activeFit = useMemo(() => {
    if (!degradation) return null;
    if (compound !== 'ALL' && degradation.per_compound_linear[compound]) {
      return { compound, ...degradation.per_compound_linear[compound] };
    }
    const entries = Object.entries(degradation.per_compound_linear);
    if (!entries.length) return null;
    const [bestComp, fit] = entries[0];
    return { compound: bestComp, ...fit };
  }, [degradation, compound]);

  // Fetch multi-driver comparison from /api/performance/pca
  useEffect(() => {
    if (!event) return;
    let cancelled = false;
    setPcaLoading(true);
    setPcaError('');
    const q = new URLSearchParams({
      source: sourceMode,
      season: String(season),
      event,
      session,
      variables: 'avg_lap_time,best_lap_time,deg_slope_k',
    });
    fetch(`/api/performance/pca?${q.toString()}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(typeof j.detail === 'string' ? j.detail : 'Driver comparison unavailable');
        return j as PcaResponse;
      })
      .then((res) => {
        if (!cancelled) {
          setPcaDrivers(res);
          setPcaLoading(false);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setPcaDrivers(null);
          setPcaError(err.message);
          setPcaLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [sourceMode, season, event, session]);

  // Fetch representative lap telemetry for Performance Metrics gauges
  const sampleLapNum = filteredLaps[0]?.lap ?? 1;
  useEffect(() => {
    if (!event) return;
    let cancelled = false;
    setTelemetryLoading(true);
    const q = new URLSearchParams({
      source: sourceMode,
      season: String(season),
      event,
      session,
      driver,
      lap: String(sampleLapNum),
    });
    fetch(`/api/telemetry/lap?${q.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: TelemetryLapData | null) => {
        if (!cancelled) {
          setTelemetryLap(d);
          setTelemetryLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTelemetryLap(null);
          setTelemetryLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [sourceMode, season, event, session, driver, sampleLapNum]);

  // Fetch strategy simulation summary for Key Insights
  useEffect(() => {
    const raceLaps = circuit?.race_laps || 52;
    const pitLoss = circuit?.pit_loss_s || 22;
    const half = Math.floor(raceLaps * 0.4);
    const sB1 = Math.max(8, Math.floor(raceLaps * 0.24));
    const sB2 = Math.max(10, Math.floor(raceLaps * 0.34));
    const sB3 = Math.max(6, raceLaps - sB1 - sB2);

    const per = degradation?.per_compound_linear;
    const mult = circuit?.deg_multiplier ?? 1.0;
    const deg_slopes = per
      ? {
          SOFT: per.SOFT?.k !== undefined ? Math.max(0.01, Number((per.SOFT.k + 0.035).toFixed(4))) : Number((0.12 * mult).toFixed(4)),
          MEDIUM: per.MEDIUM?.k !== undefined ? Math.max(0.01, Number((per.MEDIUM.k + 0.035).toFixed(4))) : Number((0.07 * mult).toFixed(4)),
          HARD: per.HARD?.k !== undefined ? Math.max(0.01, Number((per.HARD.k + 0.035).toFixed(4))) : Number((0.045 * mult).toFixed(4)),
        }
      : undefined;
    const base_pace =
      per?.MEDIUM?.T0 !== undefined
        ? Math.max(40, Number((per.MEDIUM.T0 - 1.5).toFixed(2)))
        : circuit?.base_lap_s || 90.0;

    let cancelled = false;
    fetch('/api/strategy/simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        race_laps: raceLaps,
        pit_loss: pitLoss,
        base_pace,
        deg_slopes,
        event,
        strategies: [
          { name: 'Strategy A', stints: [{ compound: 'MEDIUM', laps: half }, { compound: 'HARD', laps: raceLaps - half }] },
          { name: 'Strategy B', stints: [{ compound: 'SOFT', laps: sB1 }, { compound: 'MEDIUM', laps: sB2 }, { compound: 'HARD', laps: sB3 }] },
        ],
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled) setSimPreview(d);
      })
      .catch(() => {
        if (!cancelled) setSimPreview(null);
      });
    return () => {
      cancelled = true;
    };
  }, [event, circuit, degradation]);

  if (error) {
    return (
      <div className="space-y-4">
        <CommandCenterHeader
          season={season}
          statusState={statusState}
          statusMessage={error}
          driver={driver}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={onToggleSidebar}
        />
        <ErrorState
          message={error}
          onRetry={refetchSession}
          onFallbackToSimulated={sourceMode === 'fastf1' ? onFallbackToSimulated : undefined}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <CommandCenterHeader
        season={season}
        statusState={statusState}
        statusMessage={fallbackMessage || loadingStatusText}
        driver={driver}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={onToggleSidebar}
      />

      <CinematicHero
        season={season}
        event={event}
        session={session}
        driver={driver}
        compound={compound}
        sourceMode={sourceMode}
        fallback={fallback}
        circuit={circuit}
      />

      <RaceFilterBar
        sourceMode={sourceMode}
        onChangeSourceMode={onChangeSourceMode}
        season={season}
        onChangeSeason={onChangeSeason}
        seasons={seasons}
        event={event}
        onChangeEvent={onSelectEvent}
        events={events}
        session={session}
        onChangeSession={onChangeSession}
        sessions={sessions}
        driver={driver}
        onChangeDriver={onChangeDriver}
        drivers={drivers}
        compound={compound}
        onChangeCompound={onChangeCompound}
        stint={stint}
        onChangeStint={onChangeStint}
        stints={stints}
        loading={loading}
        onRefresh={() => void refetchSession()}
      />

      {fallback && fallbackMessage && (
        <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
          <span>{fallbackMessage}</span>
        </div>
      )}

      {loading && loadingStatusText && (
        <div className="rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-4 py-2.5 text-xs text-cyan-200">
          {loadingStatusText}
        </div>
      )}

      {/* 4 Horizontal KPI Cards */}
      <KPIGrid
        laps={filteredLaps}
        degradation={degradation}
        activeFit={activeFit}
        driver={driver}
        session={session}
        loading={loading}
      />

      {/* Main Dashboard Grid: Left/Middle Charts (8 cols) + Right Live Race View (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-8 flex flex-col gap-4 min-w-0">
          <TyreDegradationChart
            degradation={degradation}
            laps={filteredLaps}
            compound={compound}
            onChangeCompound={onChangeCompound}
            loading={loading}
            error={error}
            onFallbackToSimulated={onFallbackToSimulated}
            sourceMode={sourceMode}
            fallback={fallback}
          />

          <DriverComparisonChart
            drivers={pcaDrivers?.driver_summary || []}
            activeDriver={driver}
            loading={pcaLoading}
            error={pcaError}
            sourceLabel={pcaDrivers?.label}
            onFallbackToSimulated={sourceMode === 'fastf1' ? onFallbackToSimulated : undefined}
          />

          <AIPitWallAdvisor
            className="flex-1"
            sourceMode={sourceMode}
            fallback={fallback}
            season={season}
            event={event}
            session={session}
            driver={driver}
            compound={compound}
            degradation={degradation}
            activeFit={activeFit}
            laps={filteredLaps}
            pcaDrivers={pcaDrivers}
            simPreview={simPreview}
            telemetryLap={telemetryLap}
            circuit={circuit}
          />
        </div>

        <div className="xl:col-span-4 min-w-0 flex flex-col">
          <ReplayPanel
            sourceMode={sourceMode}
            season={season}
            event={event}
            session={session}
            driver={driver}
            compound={compound}
            onSelectLibraryRace={onSelectLibraryRace}
            className="h-full"
          />
        </div>
      </div>

      {/* Bottom 3-Card Row: Circuit Intelligence, Key Insights, Performance Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        <CircuitIntelligenceCard event={event} circuit={circuit} />
        <KeyInsightsCard
          sourceMode={sourceMode}
          fallback={fallback}
          degradation={degradation}
          activeFit={activeFit}
          simPreview={simPreview}
        />
        <PerformanceMetricsCard
          telemetryLap={telemetryLap}
          laps={filteredLaps}
          loading={telemetryLoading}
        />
      </div>
    </div>
  );
}
