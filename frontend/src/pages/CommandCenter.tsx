import { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Award,
  CheckCircle2,
  CloudSun,
  Disc,
  Flag,
  Layers,
  Lightbulb,
  MapPin,
  Sigma,
  Timer,
  Trophy,
} from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartCard, KpiCard, LoadingSkeleton } from '../components/ui';
import { CircuitMapSvg } from '../components/CircuitMapSvg';
import { F1HeroStage } from '../components/three/F1HeroStage';
import { ErrorState } from '../components/StateCards';
import type { CircuitInfo, DegradationAnalysis, LapRecord } from '../types';

interface CommandCenterContext {
  sourceMode: 'simulated' | 'fastf1';
  season: number;
  event: string;
  session: string;
  driver: string;
  compound: string;
  stint: string | number;
  circuit?: CircuitInfo;
  degradation: DegradationAnalysis | null;
  laps: LapRecord[];
  loading: boolean;
  error: string;
  onFallbackToSimulated: () => void;
  refetchSession: () => Promise<void>;
}

function fmtTime(sec: number) {
  const hrs = Math.floor(sec / 3600);
  const rem = sec % 3600;
  const mins = Math.floor(rem / 60);
  const s = (rem % 60).toFixed(1).padStart(4, '0');
  return hrs > 0 ? `${hrs}:${String(mins).padStart(2, '0')}:${s}` : `${mins}:${s}`;
}

function DegradationTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload?: LapRecord & { trend?: number; bandLow?: number; bandHigh?: number } }>;
}) {
  if (!active || !payload || !payload.length || !payload[0]?.payload) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-lg border border-[#2b303c] bg-[#0f1116] px-3 py-2 text-xs shadow-xl flex flex-col gap-1">
      <div className="font-semibold text-white">
        Lap {row.lap} · Tyre Age {row.tyre_age}
      </div>
      <div className="font-semibold text-[#e10600] tabular-nums">{row.lap_time.toFixed(3)}s</div>
      <div className="text-[#8b909c]">
        {row.compound} · Stint {row.stint}
      </div>
      {row.trend !== undefined && (
        <div className="text-sky-400 tabular-nums">Model Trend: {row.trend.toFixed(3)}s</div>
      )}
      {row.bandLow !== undefined && row.bandHigh !== undefined && (
        <div className="text-[#8b909c] tabular-nums">
          95% Band: [{row.bandLow.toFixed(2)}s, {row.bandHigh.toFixed(2)}s]
        </div>
      )}
    </div>
  );
}

export function CommandCenter() {
  const ctx = useOutletContext<CommandCenterContext & {
    fallback?: boolean;
    fallbackMessage?: string;
    loadingStatusText?: string;
  }>();

  const {
    sourceMode,
    season,
    event,
    session,
    driver,
    compound,
    stint,
    circuit,
    degradation,
    laps,
    loading,
    loadingStatusText,
    fallback,
    fallbackMessage,
    error,
    onFallbackToSimulated,
  } = ctx;

  const [simPreview, setSimPreview] = useState<{
    fastest: string;
    results: { name: string; pit_stops: number; total_time: number }[];
    gaps: Record<string, number>;
  } | null>(null);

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

  const chartSeries = useMemo(() => {
    const seriesByLap = new Map((degradation?.series || []).map((s) => [s.lap, s]));
    return filteredLaps.map((l) => {
      const reg = seriesByLap.get(l.lap);
      return {
        ...l,
        trend: reg?.linear_pred,
        bandLow: reg?.linear_band_low,
        bandHigh: reg?.linear_band_high,
      };
    });
  }, [filteredLaps, degradation]);

  const avgLap = filteredLaps.length
    ? filteredLaps.reduce((s, r) => s + r.lap_time, 0) / filteredLaps.length
    : 0;
  const bestLap = filteredLaps.length ? Math.min(...filteredLaps.map((r) => r.lap_time)) : 0;
  const avgTemp = filteredLaps.some((r) => r.track_temp != null)
    ? filteredLaps.reduce((s, r) => s + (r.track_temp ?? 0), 0) /
    filteredLaps.filter((r) => r.track_temp != null).length
    : null;
  const stintLengths = useMemo(() => {
    const counts = new Map<number, number>();
    filteredLaps.forEach((l) => counts.set(l.stint, (counts.get(l.stint) ?? 0) + 1));
    return Array.from(counts.values());
  }, [filteredLaps]);
  const stintCount = stintLengths.length;

  const avgSpeed = filteredLaps.some((r) => r.top_speed_kmh != null)
    ? Math.round(
      filteredLaps.reduce((s, r) => s + (r.top_speed_kmh ?? 0), 0) /
      filteredLaps.filter((r) => r.top_speed_kmh != null).length
    )
    : null;
  const avgThrottle = filteredLaps.some((r) => r.full_throttle_pct != null)
    ? Math.round(
      filteredLaps.reduce((s, r) => s + (r.full_throttle_pct ?? 0), 0) /
      filteredLaps.filter((r) => r.full_throttle_pct != null).length
    )
    : null;

  const cleanLapPct =
    degradation && degradation.n_laps > 0
      ? Math.round((degradation.n_used / degradation.n_laps) * 100)
      : 0;

  const lapSpark = filteredLaps.slice(0, 16).map((l) => l.lap_time);
  const degSpark = activeFit
    ? filteredLaps.slice(0, 14).map((l) => Number((activeFit.T0 + activeFit.k * l.tyre_age).toFixed(3)))
    : undefined;
  const tempSpark = filteredLaps
    .filter((l) => l.track_temp != null)
    .slice(0, 14)
    .map((l) => l.track_temp as number);

  if (error) {
    return (
      <ErrorState
        message={error}
        onFallbackToSimulated={sourceMode === 'fastf1' ? onFallbackToSimulated : undefined}
      />
    );
  }

  return (
    <div className="space-y-4">
      {fallback && fallbackMessage && (
        <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
          <span>{fallbackMessage}</span>
        </div>
      )}

      {loading && loadingStatusText && (
        <div className="rounded-xl border border-sky-500/35 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-200">
          {loadingStatusText}
        </div>
      )}

      {/* B. Main Hero Area: Animated 3D Car + Grand Prix & Circuit Telemetry Brief */}
      <motion.section
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch"
        aria-label="Command Center Hero"
      >
        <div className="xl:col-span-8">
          <F1HeroStage
            event={event}
            driver={driver}
            session={session}
            compound={compound}
            sourceMode={sourceMode}
            fallback={fallback}
            circuit={circuit}
          />
        </div>

        <div className="xl:col-span-4 telemetry-panel rounded-xl p-4 sm:p-5 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#e10600] via-[#e10600]/40 to-transparent" aria-hidden="true" />
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#e10600] font-semibold">
                PIT WALL · {season} GRAND PRIX
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-mono font-semibold border ${
                  fallback
                    ? 'border-amber-400/40 bg-amber-500/10 text-amber-200'
                    : sourceMode === 'fastf1'
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                      : 'border-amber-400/30 bg-amber-500/10 text-amber-200'
                }`}
              >
                {fallback ? 'SIM FALLBACK' : sourceMode === 'fastf1' ? 'FASTF1 LIVE' : 'SIMULATED'}
              </span>
            </div>

            <h1 className="mt-1.5 text-lg sm:text-xl font-bold tracking-tight text-white">
              {event}
            </h1>
            <p className="mt-0.5 text-xs text-[#94a3b8]">
              {circuit ? `${circuit.circuit} · ${circuit.country}` : 'Circuit Telemetry & Degradation Console'}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg border border-white/[0.06] bg-[#0a0c12] px-3 py-2">
                <div className="text-[10px] font-mono uppercase text-[#7c8496]">Track Length</div>
                <div className="mt-0.5 font-mono font-semibold text-white tabular-nums">
                  {circuit ? `${circuit.length_km} km` : '—'}
                </div>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-[#0a0c12] px-3 py-2">
                <div className="text-[10px] font-mono uppercase text-[#7c8496]">Race Distance</div>
                <div className="mt-0.5 font-mono font-semibold text-white tabular-nums">
                  {circuit ? `${circuit.race_laps} Laps` : '—'}
                </div>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-[#0a0c12] px-3 py-2">
                <div className="text-[10px] font-mono uppercase text-[#7c8496]">Pit Lane Delta</div>
                <div className="mt-0.5 font-mono font-semibold text-white tabular-nums">
                  {circuit ? `~${circuit.pit_loss_s}s` : '—'}
                </div>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-[#0a0c12] px-3 py-2">
                <div className="text-[10px] font-mono uppercase text-[#7c8496]">Active Filter</div>
                <div className="mt-0.5 font-mono font-semibold text-sky-300 truncate">
                  {driver} · {compound}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <Link
              to="/circuits"
              className="inline-flex items-center gap-1.5 text-gray-300 hover:text-white font-medium"
            >
              <MapPin className="h-3.5 w-3.5 text-[#e10600]" />
              <span>Affine Circuit Lab</span>
            </Link>
            <Link
              to="/degradation"
              className="inline-flex items-center gap-1 rounded-md bg-[#e10600] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#c50500]"
            >
              <span>Degradation Lab</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </motion.section>

      {/* C. 6-Card Performance KPI Strip */}
      {loading || !degradation ? (
        <LoadingSkeleton variant="kpi" count={6} />
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3" aria-label="Session KPIs">
          <KpiCard
            label="Average Lap Time"
            value={filteredLaps.length ? `${avgLap.toFixed(3)}s` : '—'}
            subtext={filteredLaps.length ? `${filteredLaps.length} filtered laps` : undefined}
            subtextTone="neutral"
            icon={Timer}
            accentColor="#38bdf8"
            sparkline={lapSpark}
          />
          <KpiCard
            label="Best Lap Time"
            value={filteredLaps.length ? `${bestLap.toFixed(3)}s` : '—'}
            subtext={filteredLaps.length ? `${driver} · ${session}` : undefined}
            subtextTone="up"
            icon={Award}
            accentColor="#22c55e"
          />
          <KpiCard
            label="Degradation Rate"
            value={
              activeFit
                ? `${activeFit.k >= 0 ? '+' : ''}${activeFit.k.toFixed(3)}s/lap`
                : 'N/A'
            }
            subtext={activeFit ? `${activeFit.compound} (R² ${activeFit.r2.toFixed(2)})` : undefined}
            subtextTone="down"
            icon={Disc}
            accentColor="#e10600"
            sparkline={degSpark}
          />
          <KpiCard
            label="Clean Laps"
            value={`${degradation.n_used}/${degradation.n_laps}`}
            subtext={`${cleanLapPct}% non-outlier`}
            subtextTone="neutral"
            icon={Layers}
            accentColor="#a855f7"
          />
          <KpiCard
            label="Stints Analysed"
            value={stintCount}
            subtext={`Stint filter: ${stint}`}
            subtextTone="neutral"
            icon={Flag}
            accentColor="#60a5fa"
            sparkline={stintLengths}
          />
          <KpiCard
            label="Track Conditions"
            value={avgTemp !== null ? `${avgTemp.toFixed(1)}°C` : 'Temp N/A'}
            subtext={fallback ? 'Simulated Fallback' : sourceMode === 'simulated' ? 'Simulated' : 'FastF1'}
            subtextTone="neutral"
            icon={CloudSun}
            accentColor="#f59e0b"
            sparkline={tempSpark}
          />
        </section>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7">
          <ChartCard
            title="Tyre Degradation Analysis"
            subtitle={
              degradation
                ? `${fallback ? 'Simulated fallback laps' : sourceMode === 'simulated' ? 'Simulated laps' : 'FastF1 historical laps'} · Filter: ${compound} / Stint ${stint}`
                : undefined
            }
            icon={<Activity className="h-4 w-4 text-[#e10600]" />}
            loading={loading}
            empty={!loading && chartSeries.length === 0}
            emptyTitle="No laps match the selected filters"
            emptyDescription="Select 'All' compounds or stints to view lap progression."
            action={
              <Link
                to="/degradation"
                className="inline-flex items-center gap-1 rounded-lg border border-[#242938] bg-[#161923] px-2.5 py-1 text-xs font-medium text-gray-200 hover:border-[#e10600]/60 hover:text-white"
              >
                <span>View Details</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9ba1ae]">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#e10600]" />
                  Actual Lap Times
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-3 bg-sky-400" />
                  Trend Line
                </span>
              </div>
              {activeFit && (
                <span className="rounded-md border border-[#e10600]/40 bg-[#e10600]/10 px-2 py-0.5 text-[11px] font-semibold text-red-300">
                  {activeFit.k >= 0 ? '+' : ''}
                  {activeFit.k.toFixed(3)}s/lap ({activeFit.compound})
                </span>
              )}
            </div>

            <ResponsiveContainer width="100%" height={250}>
              <ComposedChart data={chartSeries} margin={{ top: 8, right: 12, left: 0, bottom: 12 }}>
                <CartesianGrid stroke="#1e222f" strokeDasharray="3 3" />
                <XAxis
                  dataKey="lap"
                  stroke="#4b5162"
                  tick={{ fill: '#8b909c', fontSize: 11 }}
                  label={{ value: 'Lap', position: 'insideBottom', offset: -6, fill: '#8b909c', fontSize: 11 }}
                />
                <YAxis
                  domain={['auto', 'auto']}
                  stroke="#4b5162"
                  tick={{ fill: '#8b909c', fontSize: 11 }}
                  tickFormatter={(v: number) => `${v.toFixed(1)}s`}
                  width={54}
                />
                <Tooltip
                  isAnimationActive={false}
                  cursor={{ stroke: 'rgba(255,255,255,0.16)', strokeWidth: 1, strokeDasharray: '3 3' }}
                  wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
                  content={<DegradationTooltip />}
                />
                <Area
                  type="monotone"
                  dataKey="bandHigh"
                  stroke="none"
                  fill="#38bdf8"
                  fillOpacity={0.08}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="trend"
                  stroke="#38bdf8"
                  strokeWidth={1.6}
                  strokeDasharray="4 4"
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="lap_time"
                  stroke="#e10600"
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: '#e10600', strokeWidth: 0 }}
                  activeDot={{ r: 4.5, fill: '#e10600', stroke: '#ffffff', strokeWidth: 1.5 }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        <div className="xl:col-span-5">
          <section className="h-full telemetry-panel rounded-xl p-4 sm:p-5 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Flag className="h-4 w-4 text-[#e10600]" />
                  <span>Race Strategy Simulator</span>
                </h2>
                <p className="text-xs text-[#8b909c]">
                  Simulated stint comparison (not actual team telemetry)
                </p>
              </div>
              <Link
                to="/strategy"
                className="inline-flex items-center gap-1 rounded-lg border border-[#242938] bg-[#161923] px-2.5 py-1 text-xs font-medium text-gray-200 hover:border-[#e10600]/60"
              >
                <span>Open</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch flex-1">
              <div className="sm:col-span-7 grid grid-cols-2 gap-2.5">
                {simPreview?.results?.map((res, idx) => {
                  const isBest = res.name === simPreview?.fastest;
                  return (
                    <div
                      key={res.name}
                      className={`rounded-lg border p-3 flex flex-col justify-between ${isBest
                        ? 'border-purple-500/45 bg-gradient-to-b from-purple-900/20 to-[#0e1017]'
                        : 'border-sky-500/30 bg-gradient-to-b from-sky-900/15 to-[#0e1017]'
                        }`}
                    >
                      <div>
                        <div className={`text-xs font-semibold ${isBest ? 'text-purple-300' : 'text-sky-300'}`}>
                          {res.name}
                        </div>
                        <div className="mt-1 text-[11px] text-[#8b909c]">
                          {res.pit_stops} pit {res.pit_stops === 1 ? 'stop' : 'stops'}
                        </div>
                      </div>

                      <div className="mt-4">
                        <div className="text-[10.5px] text-[#8b909c]">Total Time</div>
                        <div className="text-base font-bold text-white tabular-nums">
                          {fmtTime(res.total_time)}
                        </div>
                        {isBest ? (
                          <div className="mt-2 inline-flex items-center gap-1 rounded-md border border-purple-500/40 bg-purple-500/15 px-2 py-0.5 text-[10px] font-semibold text-purple-200">
                            <Trophy className="h-3 w-3" />
                            <span>Better Strategy</span>
                          </div>
                        ) : (
                          <div className="mt-2 text-[10.5px] text-[#8b909c]">
                            {simPreview?.gaps?.[res.name] !== undefined
                              ? `+${simPreview.gaps[res.name].toFixed(1)}s gap`
                              : '—'}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }) || []}
              </div>

              <div className="sm:col-span-5 rounded-lg border border-[#1c202c] bg-[#0d0f15] p-2.5 flex flex-col justify-center">
                <CircuitMapSvg event={event} />
              </div>
            </div>
          </section>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-4 telemetry-panel rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <Link
              to="/telemetry"
              className="text-sm font-semibold text-white hover:text-[#e10600] flex items-center gap-2"
            >
              <Activity className="h-4 w-4 text-sky-400" />
              <span>Telemetry Overview</span>
            </Link>
            <span className="text-[11px] text-emerald-400">
              ● {fallback ? 'Fallback' : sourceMode === 'simulated' ? 'Simulated' : 'FastF1'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-lg border border-[#1d212d] bg-[#0d0f15] p-2.5">
              <div className="text-[10.5px] text-[#8b909c]">Speed (km/h)</div>
              <div className="mt-1 text-base font-bold text-white tabular-nums">{avgSpeed ?? '—'}</div>
              <div className="mt-1.5 h-1.5 rounded-full bg-[#1a2030] overflow-hidden">
                <div className="h-full bg-sky-400" style={{ width: `${Math.min(100, (avgSpeed ?? 0) / 3.4)}%` }} />
              </div>
            </div>

            <div className="rounded-lg border border-[#1d212d] bg-[#0d0f15] p-2.5">
              <div className="text-[10.5px] text-[#8b909c]">Throttle (%)</div>
              <div className="mt-1 text-base font-bold text-white tabular-nums">{avgThrottle ?? '—'}</div>
              <div className="mt-1.5 h-1.5 rounded-full bg-[#1a2030] overflow-hidden">
                <div className="h-full bg-emerald-400" style={{ width: `${avgThrottle ?? 0}%` }} />
              </div>
            </div>

            <div className="rounded-lg border border-[#1d212d] bg-[#0d0f15] p-2.5">
              <div className="text-[10.5px] text-[#8b909c]">Track Temp</div>
              <div className="mt-1 text-base font-bold text-white tabular-nums">
                {avgTemp !== null ? `${avgTemp.toFixed(1)}°` : '—'}
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-[#1a2030] overflow-hidden">
                <div className="h-full bg-amber-400" style={{ width: `${avgTemp !== null ? Math.min(100, avgTemp * 2) : 0}%` }} />
              </div>
            </div>

            <div className="rounded-lg border border-[#1d212d] bg-[#0d0f15] p-2.5">
              <div className="text-[10.5px] text-[#8b909c]">Clean Laps</div>
              <div className="mt-1 text-base font-bold text-white tabular-nums">
                {degradation ? `${degradation.n_used}/${degradation.n_laps}` : filteredLaps.length}
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-[#1a2030] overflow-hidden" title={`${cleanLapPct}% clean laps`}>
                <div className="h-full bg-purple-400" style={{ width: `${cleanLapPct}%` }} />
              </div>
            </div>
          </div>
        </section>

        <section className="lg:col-span-4 telemetry-panel rounded-xl p-4">
          <div className="flex items-center justify-between mb-2.5">
            <Link
              to="/math"
              className="text-sm font-semibold text-white hover:text-[#e10600] flex items-center gap-2"
            >
              <Sigma className="h-4 w-4 text-[#e10600]" />
              <span>Mathematics Engine</span>
            </Link>
            <span className="text-[11px] font-mono text-[#8b909c]">10 Modules</span>
          </div>

          <div className="rounded-lg border border-[#1d212d] bg-[#0a0c12] px-3 py-2.5">
            <div className="text-sm font-semibold text-white mb-2">10 Linear Algebra & Curve Modules</div>
            <div className="text-[11px] text-[#8b909c] mb-2">Matrices, Eigenvalues, SVD, Polynomials, QR</div>
            <Link
              to="/math"
              className="inline-flex items-center gap-1 rounded-lg bg-[#e10600] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#c50500] transition-colors"
            >
              Open Engine
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>

        <section className="lg:col-span-4 telemetry-panel rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <Lightbulb className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-white">Key Insights</h2>
          </div>

          <ul className="space-y-2 text-xs text-gray-300">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                {activeFit
                  ? `${activeFit.compound} slope is ${activeFit.k >= 0 ? '+' : ''}${activeFit.k.toFixed(3)}s/lap (includes fuel & track evolution).`
                  : 'Load session laps to compute compound degradation slope.'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                {simPreview
                  ? `${simPreview.fastest} leads simulated race time (${fmtTime(
                    Math.min(...simPreview.results.map((r) => r.total_time))
                  )}).`
                  : 'Run strategy simulator to compare pit-window gaps.'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Multivariate quadratic fit explains{' '}
                {degradation && !degradation.advanced.insufficient_samples
                  ? `${(degradation.advanced.r2 * 100).toFixed(1)}%`
                  : 'N/A'}{' '}
                of lap-time variance.
              </span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}