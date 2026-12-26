import { useEffect, useState, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CHART_AXIS_TICK,
  CHART_COLORS,
  CHART_GRID_PROPS,
  CHART_TOOLTIP_STYLE,
  COMPOUND_COLORS,
  ChartCard,
  EmptyState,
  EngineeringInsights,
  LoadingSkeleton,
  SectionHeader,
} from '../components/ui';
import type { EngineeringInsightItem } from '../components/ui';
import { ErrorState } from '../components/StateCards';
import { TelemetryCarVisualizer } from '../components/telemetry/TelemetryCarVisualizer';
import { computeTelemetrySignalAnalytics, rollingMovingAverage } from '../utils/engineeringMath';
import type {
  CircuitInfo,
  DataSourceMode,
  OpenF1SessionInsights,
  TelemetryLapData,
  TelemetryCompareData,
  TelemetryResponse,
} from '../types';

interface TelemetryOutletContext {
  sourceMode: DataSourceMode;
  season: number;
  event: string;
  session: string;
  driver: string;
  drivers?: string[];
  compound: string;
  stint: string | number;
  circuit?: CircuitInfo;
  onFallbackToSimulated: () => void;
}

type Channel = 'speed_kmh' | 'throttle_pct' | 'brake_pct' | 'rpm' | 'gear' | 'drs';

const CHANNEL_CONFIG: Record<Channel, { label: string; unit: string; color: string; domain?: [number, number] }> = {
  speed_kmh: { label: 'Speed', unit: 'km/h', color: CHART_COLORS.cyan, domain: [0, 380] },
  throttle_pct: { label: 'Throttle', unit: '%', color: CHART_COLORS.emerald, domain: [0, 105] },
  brake_pct: { label: 'Brake', unit: '%', color: CHART_COLORS.crimson, domain: [0, 105] },
  rpm: { label: 'RPM', unit: '', color: CHART_COLORS.amber, domain: [0, 13000] },
  gear: { label: 'Gear', unit: '', color: CHART_COLORS.violet, domain: [0.5, 8.5] },
  drs: { label: 'DRS', unit: 'active', color: '#38bdf8', domain: [-0.1, 1.2] },
};

export function TelemetryLab() {
  const {
    sourceMode,
    season,
    event,
    session,
    driver,
    drivers = [],
    compound,
    stint,
    circuit,
    onFallbackToSimulated,
  } = useOutletContext<TelemetryOutletContext>();

  const [telemetryData, setTelemetryData] = useState<TelemetryLapData | null>(null);
  const [compareData, setCompareData] = useState<TelemetryCompareData | null>(null);
  const [stintsData, setStintsData] = useState<TelemetryResponse | null>(null);
  const [stintsLoading, setStintsLoading] = useState(true);
  const [openF1Data, setOpenF1Data] = useState<OpenF1SessionInsights | null>(null);
  const [selectedLap, setSelectedLap] = useState(1);
  const [compareDriver, setCompareDriver] = useState('');
  const [compareLap, setCompareLap] = useState(1);
  const [showCompare, setShowCompare] = useState(false);
  const [channel, setChannel] = useState<Channel>('speed_kmh');
  const [smoothingWindow, setSmoothingWindow] = useState<1 | 5 | 9>(1);
  const [loading, setLoading] = useState(true);
  const [compareLoading, setCompareLoading] = useState(false);
  const [error, setError] = useState('');
  const [telemetrySampleIdx, setTelemetrySampleIdx] = useState(0);

  const availableCompareDrivers = useMemo(
    () => drivers.filter((d) => d !== driver),
    [drivers, driver]
  );

  // Sync default compareDriver when session drivers update
  useEffect(() => {
    if (showCompare && (!compareDriver || compareDriver === driver) && availableCompareDrivers.length > 0) {
      setCompareDriver(availableCompareDrivers[0]);
    }
    if (!showCompare) {
      setCompareData(null);
    }
  }, [showCompare, driver, compareDriver, availableCompareDrivers]);

  // Fetch stint summary & OpenF1 insights when filters change
  useEffect(() => {
    if (!event) return;
    let cancelled = false;
    setStintsLoading(true);
    setError('');
    const q = new URLSearchParams({
      source: sourceMode,
      season: String(season),
      event,
      session,
      driver,
    });
    if (compound && compound !== 'ALL') q.set('compound', compound);
    if (stint !== undefined && stint !== 'ALL') q.set('stint', String(stint));

    fetch('/api/telemetry?' + q.toString())
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(typeof j.detail === 'string' ? j.detail : 'Failed to load telemetry');
        return j as TelemetryResponse;
      })
      .then((res) => {
        if (!cancelled) {
          setStintsData(res);
          setStintsLoading(false);
          if (res.laps.length > 0 && !res.laps.some((l) => l.lap === selectedLap)) {
            setSelectedLap(res.laps[0].lap);
            setCompareLap(res.laps[0].lap);
          } else if (res.laps.length === 0) {
            setTelemetryData(null);
            setLoading(false);
          }
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setStintsData(null);
          setStintsLoading(false);
          setError(err.message);
        }
      });

    fetch('/api/openf1/session-insights?' + q.toString())
      .then((r) => (r.ok ? r.json() : null))
      .then((res: OpenF1SessionInsights | null) => {
        if (!cancelled && res) setOpenF1Data(res);
      })
      .catch(() => {
        if (!cancelled) setOpenF1Data(null);
      });
    return () => { cancelled = true; };
  }, [sourceMode, season, event, session, driver, compound, stint]);

  // Fetch telemetry for selected lap
  const fetchTelemetry = (lap: number, drv: string, isCompare = false) => {
    const q = new URLSearchParams({
      source: sourceMode,
      season: String(season),
      event,
      session,
      driver: drv,
      lap: String(lap),
    });
    const url = isCompare
      ? `/api/telemetry/compare?${q.toString()}&compare_driver=${encodeURIComponent(compareDriver)}&compare_lap=${compareLap}`
      : `/api/telemetry/lap?${q.toString()}`;

    return fetch(url)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(typeof j.detail === 'string' ? j.detail : 'Failed to load telemetry');
        return j;
      });
  };

  useEffect(() => {
    if (!event || stintsLoading) return;
    if (stintsData && stintsData.laps.length === 0) {
      setTelemetryData(null);
      setLoading(false);
      return;
    }
    if (stintsData && !stintsData.laps.some((l) => l.lap === selectedLap)) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError('');

    fetchTelemetry(selectedLap, driver)
      .then((res) => {
        if (!cancelled) {
          setTelemetryData(res as TelemetryLapData);
          setLoading(false);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setTelemetryData(null);
          setError(err.message);
          setLoading(false);
        }
      });

    return () => { cancelled = true; };
  }, [sourceMode, season, event, session, driver, selectedLap, stintsLoading, stintsData]);

  // Fetch comparison data
  useEffect(() => {
    if (!showCompare || !compareDriver || !event || stintsLoading) return;
    if (stintsData && stintsData.laps.length === 0) return;
    let cancelled = false;
    setCompareLoading(true);

    fetchTelemetry(selectedLap, driver, true)
      .then((res) => {
        if (!cancelled) {
          setCompareData(res as TelemetryCompareData);
          setCompareLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCompareData(null);
          setCompareLoading(false);
        }
      });

    return () => { cancelled = true; };
  }, [showCompare, compareDriver, compareLap, sourceMode, season, event, session, driver, selectedLap, stintsLoading, stintsData]);

  if (error) {
    return (
      <ErrorState
        message={error}
        onFallbackToSimulated={sourceMode === 'fastf1' ? onFallbackToSimulated : undefined}
      />
    );
  }

  const config = CHANNEL_CONFIG[channel];
  const primary = telemetryData;
  const secondary = showCompare ? compareData?.secondary : undefined;
  const delta = showCompare ? compareData?.delta : undefined;
  const primaryChannelArr = primary?.[channel];
  const channelAvailable = Boolean(
    primary && Array.isArray(primaryChannelArr) && primaryChannelArr.some((v) => v !== null && Number.isFinite(v))
  );

  const signalAnalytics = useMemo(() => {
    if (!primary) return null;
    return computeTelemetrySignalAnalytics(
      primary.distance,
      primary.speed_kmh,
      primary.throttle_pct,
      primary.brake_pct,
      circuit?.length_km
    );
  }, [primary, circuit?.length_km]);

  const compareSectorSpeeds = useMemo(() => {
    if (!secondary || !secondary.distance?.length || !secondary.speed_kmh) return null;
    return computeTelemetrySignalAnalytics(
      secondary.distance,
      secondary.speed_kmh,
      secondary.throttle_pct,
      secondary.brake_pct,
      circuit?.length_km
    ).sectorStats;
  }, [secondary, circuit?.length_km]);

  const telemetryInsights = useMemo<EngineeringInsightItem[]>(() => {
    if (!signalAnalytics) return [];
    const actualTime = primary?.lap_time;
    const trapTime = signalAnalytics.trapezoidalTimeS;
    const intError = actualTime && trapTime ? Math.abs(trapTime - actualTime) : null;
    return [
      {
        id: 'tel-derivative-accel',
        title: 'Longitudinal Kinematics (a = v·dv/ds)',
        result:
          signalAnalytics.peakDecelG !== null
            ? `${signalAnalytics.peakAccelG ?? 0}G / −${signalAnalytics.peakDecelG}G`
            : 'Unavailable',
        meaning:
          signalAnalytics.peakDecelG !== null
            ? `Derived spatial velocity gradient shows peak braking deceleration of −${signalAnalytics.peakDecelG.toFixed(2)}G and peak acceleration of +${(signalAnalytics.peakAccelG ?? 0).toFixed(2)}G.`
            : 'Speed derivative requires valid speed and track-distance intervals.',
        interpretation:
          'Steeper negative dv/ds zones correspond to heavy thermal and longitudinal tyre loading before corner entry.',
        model: 'Finite-difference chain rule a_x = v(s) · dv/ds over normalized track samples.',
        assumptions: `Assumes uniform circuit arc length (${circuit?.length_km ?? 'unavailable'} km) across distance samples.`,
        uncertainty: signalAnalytics.meanDsMeters ? `Mean spatial step Δs ≈ ${signalAnalytics.meanDsMeters.toFixed(1)} m (${signalAnalytics.sampleCount} samples).` : undefined,
        tone: 'red',
      },
      {
        id: 'tel-integration',
        title: 'Numerical Integral Lap-Time Check',
        result: trapTime !== null ? `${trapTime.toFixed(2)}s (Trapezoidal)` : 'Unavailable',
        meaning:
          trapTime !== null && actualTime !== null && actualTime !== undefined
            ? `Trapezoidal integral ∫ ds/v(s) = ${trapTime.toFixed(2)}s vs measured lap ${actualTime.toFixed(3)}s (Δ ${intError?.toFixed(2)}s).`
            : 'Integrates speed inverse over physical track segments.',
        interpretation:
          smoothingWindow > 1
            ? `Active ${smoothingWindow}-point moving-average filter attenuates sensor jitter without shifting corner-zone alignment.`
            : 'Switch smoothing toggle (5-pt / 9-pt MA) to filter high-frequency throttle or brake spikes.',
        model: 'Trapezoidal rule ∑ Δs_i / (0.5·(v_i + v_{i-1})) + symmetric centered Moving Average.',
        assumptions: 'Applies speed floor v ≥ 2 m/s only to avoid division by zero on standing intervals.',
        tone: 'cyan',
      },
      {
        id: 'tel-correlation',
        title: 'Driver Control Channel Correlation',
        result:
          signalAnalytics.corrSpeedThrottle !== null
            ? `r(V,Thr) ${signalAnalytics.corrSpeedThrottle.toFixed(2)}`
            : 'Unavailable',
        meaning:
          signalAnalytics.corrSpeedThrottle !== null
            ? `Speed–Throttle Pearson r = ${signalAnalytics.corrSpeedThrottle.toFixed(2)}${signalAnalytics.corrSpeedBrake !== null ? ` · Speed–Brake r = ${signalAnalytics.corrSpeedBrake.toFixed(2)}` : ''}.`
            : 'Insufficient paired speed and pedal samples for correlation.',
        interpretation:
          'High positive Speed–Throttle or inverse Speed–Brake coupling confirms clean traction-to-braking phase separation.',
        model: 'Sample Pearson correlation coefficient across paired normalized telemetry points.',
        assumptions: 'Computed strictly on non-null samples within the active primary lap.',
        tone: 'emerald',
      },
    ];
  }, [signalAnalytics, primary, circuit?.length_km, smoothingWindow]);

  const chartData = useMemo(() => {
    if (!primary || !primaryChannelArr || !channelAvailable) return [];
    const n = primary.distance.length;
    const smoothPrimary =
      smoothingWindow > 1 && channel !== 'gear' && channel !== 'drs'
        ? rollingMovingAverage(primaryChannelArr, smoothingWindow)
        : primaryChannelArr;
    const rawSecArr = secondary?.[channel];
    const smoothSec =
      rawSecArr && smoothingWindow > 1 && channel !== 'gear' && channel !== 'drs'
        ? rollingMovingAverage(rawSecArr, smoothingWindow)
        : rawSecArr;
    const deltaKey =
      channel === 'speed_kmh' || channel === 'throttle_pct' || channel === 'brake_pct' ? channel : null;
    const deltaArr = deltaKey ? delta?.[deltaKey] : null;

    const arr: Array<Record<string, number | null>> = [];
    for (let i = 0; i < n; i++) {
      const point: Record<string, number | null> = {
        distance: primary.distance[i],
        primary: smoothPrimary[i] ?? null,
      };
      if (smoothSec && i < smoothSec.length) point.secondary = smoothSec[i] ?? null;
      if (deltaArr && i < deltaArr.length) point.delta = deltaArr[i] ?? null;
      arr.push(point);
    }
    return arr;
  }, [primary, secondary, delta, channel, primaryChannelArr, channelAvailable, smoothingWindow]);

  const yDomain = config.domain ? config.domain : ['auto', 'auto' as const];

  return (
    <div className="space-y-4">
      <SectionHeader
        eyebrow="PIT WALL · DISTANCE-NORMALIZED CHANNELS & OPENF1"
        title="Telemetry Lab"
        badge={
          primary && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-mono font-semibold border ${primary.fallback
                  ? 'border-amber-400/45 bg-amber-500/12 text-amber-200'
                  : primary.source === 'fastf1'
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                    : 'border-amber-400/35 bg-amber-500/10 text-amber-200'
                }`}
            >
              {primary.fallback
                ? 'SIMULATED FALLBACK'
                : primary.source === 'fastf1'
                  ? 'FASTF1 TELEMETRY'
                  : 'SIMULATED TELEMETRY'}
            </span>
          )
        }
        subtitle={
          stintsLoading
            ? 'Loading session stints...'
            : stintsData && stintsData.laps.length === 0
              ? `No laps match ${compound} / Stint ${stint}`
              : primary?.label || 'Loading telemetry...'
        }
        actions={
          <div className="glass-standard flex flex-wrap items-center gap-1 rounded-lg p-1">
            {(Object.entries(CHANNEL_CONFIG) as Array<[Channel, { label: string; unit: string; color: string }]>).map(
              ([key, cfg]) => {
                const active = channel === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setChannel(key)}
                    className={`pitwall-btn-sm rounded-md text-[11px] font-medium ${active
                        ? 'pitwall-btn-ghost pitwall-btn-active'
                        : 'pitwall-btn-ghost !border-transparent !bg-transparent'
                      }`}
                  >
                    <span
                      className="inline-block h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: cfg.color }}
                    />
                    <span>{cfg.label}</span>
                  </button>
                );
              }
            )}
          </div>
        }
      >
        <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-white/10 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-[#9BA5B4]">Primary Lap:</span>
            <select
              value={selectedLap}
              onChange={(e) => setSelectedLap(Number(e.target.value))}
              disabled={loading || stintsLoading || !stintsData?.laps.length}
              className="pitwall-input px-2.5 py-1 text-xs font-mono"
            >
              {stintsData?.laps.map((l) => (
                <option key={l.lap} value={l.lap} className="bg-[#101722]">
                  Lap {l.lap} ({l.compound}, age {l.tyre_age}, {l.lap_time.toFixed(3)}s)
                </option>
              ))}
            </select>
          </div>

          <label className="glass-standard min-h-[34px] inline-flex items-center gap-2 rounded-lg px-2.5 py-1 text-[#E2E8F0] cursor-pointer">
            <input
              type="checkbox"
              checked={showCompare}
              onChange={(e) => setShowCompare(e.target.checked)}
              className="accent-[#E10600] h-3.5 w-3.5"
            />
            <span>Compare Driver</span>
          </label>

          {showCompare && (
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[11px] text-[#9BA5B4]">Driver:</span>
                <select
                  aria-label="Compare Driver"
                  value={compareDriver}
                  onChange={(e) => setCompareDriver(e.target.value)}
                  className="pitwall-input px-2 py-1 text-xs font-mono"
                >
                  <option value="" className="bg-[#101722]">Select driver</option>
                  {availableCompareDrivers.map((code) => (
                    <option key={code} value={code} className="bg-[#101722]">
                      {code}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[11px] text-[#9BA5B4]">Lap:</span>
                <input
                  type="number"
                  value={compareLap}
                  onChange={(e) => setCompareLap(Math.max(1, Number(e.target.value) || 1))}
                  min={1}
                  className="pitwall-input px-2 py-1 text-xs font-mono w-16"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="glass-standard flex items-center gap-1 rounded-lg p-1 text-[10.5px] font-mono">
                  <span className="px-1.5 text-[#9BA5B4]">Filter:</span>
                  {([1, 5, 9] as const).map((win) => (
                    <button
                      key={win}
                      type="button"
                      onClick={() => setSmoothingWindow(win)}
                      className={`pitwall-btn-sm rounded font-mono ${smoothingWindow === win
                          ? 'pitwall-btn-primary'
                          : 'pitwall-btn-ghost !border-transparent !bg-transparent'
                        }`}
                    >
                      {win === 1 ? 'Raw' : `${win}-pt MA`}
                    </button>
                  ))}
                </div>
                {compareLoading && <span className="text-xs font-mono text-cyan-400">Loading comparison...</span>}
              </div>
            </div>
          )}
        </div>
      </SectionHeader>

      {/* Stint summary table */}
      {stintsData && stintsData.stints.length > 0 && (
        <div className="telemetry-panel rounded-xl p-4 sm:p-5">
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-white">Stint Pace Summary</h2>
            <span className="text-[11px] font-mono text-[#9BA5B4]">{stintsData.stints.length} stints</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-[#9BA5B4]">
                <tr>
                  <th className="py-2 pr-4 font-semibold">Stint</th>
                  <th className="py-2 pr-4 font-semibold">Compound</th>
                  <th className="py-2 pr-4 font-semibold">Laps</th>
                  <th className="py-2 pr-4 font-semibold">Avg Lap</th>
                  <th className="py-2 pr-4 font-semibold">Best Lap</th>
                  <th className="py-2 pr-4 font-semibold">Max Speed</th>
                  <th className="py-2 font-semibold">Avg Track Temp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {stintsData.stints.map((s) => (
                  <tr key={s.stint} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-2.5 pr-4 font-mono text-[#CBD5E1]">Stint {s.stint}</td>
                    <td className="py-2.5 pr-4 font-mono font-semibold" style={{ color: COMPOUND_COLORS[s.compound] || '#f8fafc' }}>
                      {s.compound}
                    </td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-[#CBD5E1]">{s.laps}</td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-white">{s.avg_lap_time.toFixed(3)}s</td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-emerald-300">{s.best_lap_time.toFixed(3)}s</td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-[#E2E8F0]">
                      {s.max_speed_kmh != null ? `${s.max_speed_kmh} km/h` : '—'}
                    </td>
                    <td className="py-2.5 font-mono tabular-nums text-[#CBD5E1]">
                      {s.avg_track_temp != null ? `${s.avg_track_temp}°C` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Main telemetry chart */}
      {!stintsLoading && stintsData && stintsData.laps.length === 0 ? (
        <EmptyState
          title="No Telemetry Laps Match Active Filters"
          description={`No laps found for compound '${compound}'${stint !== 'ALL' ? ` and Stint ${stint}` : ''}. Choose 'All' in the top bar filters to inspect telemetry.`}
        />
      ) : (
        <>
          <ChartCard
            title={`${config.label} vs Distance`}
            subtitle={
              primary
                ? `Lap ${selectedLap} · ${primary.compound || '—'} · Tyre Age ${primary.tyre_age ?? '—'} · ${primary.lap_time != null ? `${primary.lap_time.toFixed(3)}s` : '—'}${showCompare && secondary ? ` vs ${secondary.driver} Lap ${compareLap}` : ''}`
                : 'Loading...'
            }
            loading={loading || stintsLoading || compareLoading}
            empty={!loading && !stintsLoading && (!primary || !channelAvailable)}
            emptyTitle={`${config.label} Channel Unavailable`}
            emptyDescription="This channel is absent for the selected session or data source."
          >
            <ResponsiveContainer width="100%" height={320}>
              <LineChart data={chartData} margin={{ top: 8, right: 18, left: 6, bottom: 14 }}>
                <CartesianGrid {...CHART_GRID_PROPS} />
                <XAxis
                  dataKey="distance"
                  stroke={CHART_COLORS.axis}
                  tick={CHART_AXIS_TICK}
                  label={{ value: 'Distance (normalized)', position: 'insideBottom', offset: -6, fill: CHART_COLORS.tick, fontSize: 11 }}
                  tickFormatter={(v) => (v * 100).toFixed(0) + '%'}
                />
                <YAxis
                  domain={yDomain}
                  stroke={CHART_COLORS.axis}
                  tick={CHART_AXIS_TICK}
                  label={{ value: `${config.label} (${config.unit})`, angle: -90, position: 'insideLeft', offset: 10, fill: CHART_COLORS.tick, fontSize: 11 }}
                />
                <Tooltip
                  isAnimationActive={false}
                  cursor={{ stroke: 'rgba(255,255,255,0.16)', strokeWidth: 1, strokeDasharray: '3 3' }}
                  wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
                  contentStyle={CHART_TOOLTIP_STYLE}
                  formatter={(value: number, name: string) => {
                    if (name === 'primary') return [`${value.toFixed(1)} ${config.unit}`, `Primary (${driver} Lap ${selectedLap})`];
                    if (name === 'secondary') return [`${value.toFixed(1)} ${config.unit}`, `Compare (${secondary?.driver} Lap ${compareLap})`];
                    if (name === 'delta') return [`${value >= 0 ? '+' : ''}${value.toFixed(1)} ${config.unit}`, 'Delta (Compare - Primary)'];
                    return [value, name];
                  }}
                />
                {/* Delta line (only for speed, throttle, brake) */}
                {delta && channel !== 'rpm' && channel !== 'gear' && channel !== 'drs' && (
                  <Line
                    type="monotone"
                    dataKey="delta"
                    stroke={CHART_COLORS.crimson}
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    dot={false}
                    isAnimationActive={false}
                  />
                )}
                {/* Primary line */}
                <Line
                  type="monotone"
                  dataKey="primary"
                  stroke={config.color}
                  strokeWidth={2}
                  dot={{ r: 0 }}
                  activeDot={{ r: 4, fill: config.color, stroke: '#ffffff', strokeWidth: 1.5 }}
                  isAnimationActive={false}
                />
                {/* Secondary line */}
                {secondary && (
                  <Line
                    type="monotone"
                    dataKey="secondary"
                    stroke="#9BA5B4"
                    strokeWidth={1.5}
                    strokeDasharray="6 4"
                    dot={{ r: 0 }}
                    activeDot={{ r: 4, fill: '#9BA5B4', stroke: '#ffffff', strokeWidth: 1.5 }}
                    isAnimationActive={false}
                  />
                )}
                {primary && primary.distance[telemetrySampleIdx] !== undefined && (
                  <ReferenceLine
                    x={primary.distance[telemetrySampleIdx]}
                    stroke="#FF3030"
                    strokeDasharray="3 3"
                  />
                )}
              </LineChart>
            </ResponsiveContainer>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-[#9BA5B4]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: config.color }} />
                Primary ({driver} Lap {selectedLap})
              </span>
              {secondary && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#9BA5B4]" />
                  Compare ({secondary.driver} Lap {compareLap})
                </span>
              )}
              {delta && channel !== 'rpm' && channel !== 'gear' && channel !== 'drs' && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-5 bg-[#E10600]" />
                  Delta (Compare − Primary)
                </span>
              )}
            </div>
          </ChartCard>

          {/* Braking & Cornering Physics Diagnostics + Sector/Signal Math */}
          {(primary?.physics || signalAnalytics) && (
            <div className="telemetry-panel rounded-xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-semibold text-[#F2F4F7]">
                    Braking Kinematics, Signal Processing &amp; Sector Breakdown
                  </h2>
                  <p className="text-[11px] text-[#9BA5B4]">
                    Derived derivatives (a = v·dv/ds), trapezoidal integral ∫ ds/v, channel correlations &amp; track thirds
                  </p>
                </div>
                <span className="rounded border border-white/10 bg-[#151E2A] px-2 py-0.5 text-[10px] font-mono text-[#9BA5B4]">
                  LAP {selectedLap} KINEMATICS
                </span>
              </div>

              {primary?.physics && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                  <div className="pitwall-subcard rounded-lg p-3">
                    <div className="text-[10px] font-mono text-[#9BA5B4]">Peak Straight</div>
                    <div className="mt-1 font-mono text-sm font-bold text-cyan-300 tabular-nums">
                      {primary.physics.max_speed_kmh != null ? `${primary.physics.max_speed_kmh} km/h` : 'Unavailable'}
                    </div>
                  </div>
                  <div className="pitwall-subcard rounded-lg p-3">
                    <div className="text-[10px] font-mono text-[#9BA5B4]">Min Apex Speed</div>
                    <div className="mt-1 font-mono text-sm font-bold text-[#F2F4F7] tabular-nums">
                      {primary.physics.min_corner_speed_kmh != null ? `${primary.physics.min_corner_speed_kmh} km/h` : 'Unavailable'}
                    </div>
                  </div>
                  <div className="pitwall-subcard rounded-lg p-3">
                    <div className="text-[10px] font-mono text-[#9BA5B4]">Peak Braking Load</div>
                    <div className="mt-1 font-mono text-sm font-bold text-[#FF3030] tabular-nums">
                      {primary.physics.peak_braking_g != null ? `${primary.physics.peak_braking_g.toFixed(2)} G` : 'Unavailable'}
                    </div>
                  </div>
                  <div className="pitwall-subcard rounded-lg p-3">
                    <div className="text-[10px] font-mono text-[#9BA5B4]">Max Braking Zone</div>
                    <div className="mt-1 font-mono text-sm font-bold text-amber-300 tabular-nums">
                      {primary.physics.longest_braking_distance_m != null ? `${primary.physics.longest_braking_distance_m} m` : 'Unavailable'}
                    </div>
                  </div>
                  <div className="pitwall-subcard rounded-lg p-3">
                    <div className="text-[10px] font-mono text-[#9BA5B4]">DRS Active Share</div>
                    <div className="mt-1 font-mono text-sm font-bold text-emerald-400 tabular-nums">
                      {primary.physics.drs_active_pct != null ? `${primary.physics.drs_active_pct}%` : 'Absent in source'}
                    </div>
                  </div>
                </div>
              )}

              {signalAnalytics && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-2 border-t border-white/10">
                  <div className="lg:col-span-5 grid grid-cols-2 gap-2 text-xs">
                    <div className="pitwall-subcard rounded-lg p-2.5">
                      <div className="text-[10px] font-mono text-[#9BA5B4]">Integrated Lap ∫ ds/v</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-white tabular-nums">
                        {signalAnalytics.trapezoidalTimeS != null ? `${signalAnalytics.trapezoidalTimeS.toFixed(2)}s` : 'Unavailable'}
                      </div>
                    </div>
                    <div className="pitwall-subcard rounded-lg p-2.5">
                      <div className="text-[10px] font-mono text-[#9BA5B4]">Peak Accel Gradient</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-emerald-300 tabular-nums">
                        {signalAnalytics.peakAccelG != null ? `+${signalAnalytics.peakAccelG.toFixed(2)} G` : 'Unavailable'}
                      </div>
                    </div>
                    <div className="pitwall-subcard rounded-lg p-2.5">
                      <div className="text-[10px] font-mono text-[#9BA5B4]">corr(Speed, Throttle)</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-cyan-300 tabular-nums">
                        {signalAnalytics.corrSpeedThrottle != null ? signalAnalytics.corrSpeedThrottle.toFixed(3) : 'Unavailable'}
                      </div>
                    </div>
                    <div className="pitwall-subcard rounded-lg p-2.5">
                      <div className="text-[10px] font-mono text-[#9BA5B4]">corr(Speed, Brake)</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-[#FF3030] tabular-nums">
                        {signalAnalytics.corrSpeedBrake != null ? signalAnalytics.corrSpeedBrake.toFixed(3) : 'Unavailable'}
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-7 overflow-x-auto rounded-lg border border-white/10">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#151E2A] border-b border-white/10 text-[#9BA5B4]">
                        <tr>
                          <th className="py-2 px-3">Distance Split</th>
                          <th className="py-2 pr-3">Avg Speed</th>
                          <th className="py-2 pr-3">Peak Speed</th>
                          <th className="py-2 pr-3">Mean Throttle</th>
                          {compareSectorSpeeds && <th className="py-2 pr-3">Compare Avg Δ</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {signalAnalytics.sectorStats.map((sec, idx) => {
                          const cmp = compareSectorSpeeds?.[idx];
                          const speedDelta =
                            sec.avgSpeed != null && cmp?.avgSpeed != null ? cmp.avgSpeed - sec.avgSpeed : null;
                          return (
                            <tr key={sec.sector}>
                              <td className="py-2 px-3 font-mono text-[#F2F4F7]">{sec.sector}</td>
                              <td className="py-2 pr-3 font-mono tabular-nums text-cyan-300">
                                {sec.avgSpeed != null ? `${sec.avgSpeed.toFixed(1)} km/h` : '—'}
                              </td>
                              <td className="py-2 pr-3 font-mono tabular-nums text-white">
                                {sec.peakSpeed != null ? `${sec.peakSpeed.toFixed(0)} km/h` : '—'}
                              </td>
                              <td className="py-2 pr-3 font-mono tabular-nums text-emerald-300">
                                {sec.avgThrottle != null ? `${sec.avgThrottle.toFixed(0)}%` : '—'}
                              </td>
                              {compareSectorSpeeds && (
                                <td className="py-2 pr-3 font-mono tabular-nums text-[#E10600]">
                                  {speedDelta != null ? `${speedDelta >= 0 ? '+' : ''}${speedDelta.toFixed(1)} km/h` : '—'}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Multi-channel overview */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {(Object.keys(CHANNEL_CONFIG) as Channel[]).map((ch) => (
              <MiniChannelChart
                key={ch}
                channel={ch}
                primary={primary}
                secondary={secondary}
                delta={delta}
                active={ch === channel}
                onClick={() => setChannel(ch)}
              />
            ))}
          </div>

          {/* Optional Interactive 3D Open-Wheel Car Telemetry Visualizer */}
          <TelemetryCarVisualizer
            telemetry={primary}
            driver={driver}
            lap={selectedLap}
            selectedIndex={telemetrySampleIdx}
            onChangeIndex={setTelemetrySampleIdx}
          />
        </>
      )}

      {/* OpenF1 Stint, Pit Stop & Weather Insights */}
      {openF1Data && (
        <div className="telemetry-panel rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-semibold text-white">
                OpenF1 Pit Stops, Stints &amp; Weather — {openF1Data.driver.full_name} ({openF1Data.driver.team})
              </h2>
              <p className="text-xs text-[#9BA5B4]">{openF1Data.message}</p>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-mono font-semibold border ${openF1Data.source === 'openf1'
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                }`}
            >
              {openF1Data.source === 'openf1' ? 'OPENF1 LIVE API' : 'SIMULATED FALLBACK'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="pitwall-subcard rounded-lg p-2.5">
              <div className="text-[10px] font-mono text-[#9BA5B4]">Track / Air Temp</div>
              <div className="mt-0.5 font-mono text-white font-semibold">
                {openF1Data.weather.track_temp ?? '—'}°C / {openF1Data.weather.air_temp ?? '—'}°C
              </div>
            </div>
            <div className="pitwall-subcard rounded-lg p-2.5">
              <div className="text-[10px] font-mono text-[#9BA5B4]">Humidity / Wind</div>
              <div className="mt-0.5 font-mono text-white font-semibold">
                {openF1Data.weather.humidity ?? '—'}% / {openF1Data.weather.wind_speed ?? '—'} m/s
              </div>
            </div>
            <div className="pitwall-subcard rounded-lg p-2.5">
              <div className="text-[10px] font-mono text-[#9BA5B4]">Pit Stops Recorded</div>
              <div className="mt-0.5 font-mono text-white font-semibold">
                {openF1Data.pit_stops.length > 0
                  ? openF1Data.pit_stops.map((p) => `L${p.lap} (${p.pit_duration ?? p.lane_duration ?? '—'}s)`).join(', ')
                  : '0 stops'}
              </div>
            </div>
            <div className="pitwall-subcard rounded-lg p-2.5">
              <div className="text-[10px] font-mono text-[#9BA5B4]">Stint Sequence</div>
              <div className="mt-0.5 font-mono text-white font-semibold">
                {openF1Data.stints.map((s) => `${s.compound[0]}(L${s.lap_start}-${s.lap_end})`).join(' → ') || '—'}
              </div>
            </div>
          </div>

          {openF1Data.stint_summary && openF1Data.stint_summary.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {openF1Data.stint_summary.map((ss) => (
                <span
                  key={ss.stint}
                  className="pitwall-subcard rounded-md px-2.5 py-1 text-[11px] font-mono text-[#E2E8F0]"
                >
                  S{ss.stint} {ss.compound} (L{ss.lap_start}–{ss.lap_end}):{' '}
                  {ss.avg_lap_time !== null ? `avg ${ss.avg_lap_time.toFixed(3)}s / best ${ss.best_lap_time?.toFixed(3)}s` : 'no clean laps'}
                </span>
              ))}
            </div>
          )}

          {openF1Data.race_control && openF1Data.race_control.length > 0 && (
            <div className="pt-2 border-t border-white/10 space-y-1.5">
              <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#9BA5B4]">
                Race Control &amp; Track Status Events
              </div>
              <div className="flex flex-wrap gap-1.5">
                {openF1Data.race_control.map((rc, i) => (
                  <span
                    key={i}
                    className={`rounded-md border px-2 py-0.5 text-[10.5px] font-mono ${rc.category === 'SafetyCar' || rc.flag === 'YELLOW' || rc.flag === 'RED'
                        ? 'border-amber-400/40 bg-amber-500/12 text-amber-200'
                        : 'border-white/10 bg-[#151E2A] text-[#9BA5B4]'
                      }`}
                  >
                    {rc.lap ? `L${rc.lap} · ` : ''}{rc.message}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {telemetryInsights.length > 0 && (
        <EngineeringInsights
          title="Telemetry Signal & Kinematics Insights"
          subtitle="Derivatives, trapezoidal lap integration, smoothing, and channel correlation analysis"
          sourceLabel={primary?.fallback ? 'SIMULATED FALLBACK' : primary?.source === 'fastf1' ? 'FASTF1' : 'SIMULATED'}
          insights={telemetryInsights}
        />
      )}
    </div>
  );
}

function MiniChannelChart({
  channel,
  primary,
  secondary,
  delta,
  active,
  onClick,
}: {
  channel: Channel;
  primary: TelemetryLapData | null;
  secondary: TelemetryCompareData['secondary'] | null | undefined;
  delta: TelemetryCompareData['delta'] | null | undefined;
  active: boolean;
  onClick: () => void;
}) {
  const config = CHANNEL_CONFIG[channel];
  const rawArr = primary?.[channel];
  if (!primary || !Array.isArray(rawArr)) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`rounded-xl border p-2.5 h-24 flex flex-col justify-between transition-all ${active ? 'border-[#E10600]/75 bg-[#E10600]/10' : 'border-white/10 bg-[#101722]'
          }`}
      >
        <div className="flex items-center justify-between w-full">
          <span className="text-[10px] font-medium text-white">{config.label}</span>
          <span className="text-[10px] font-mono text-[#9BA5B4]">{config.unit}</span>
        </div>
        <div className="text-[10px] text-[#9BA5B4]">Channel unavailable</div>
      </button>
    );
  }

  const validNums = rawArr.filter((v): v is number => v !== null && Number.isFinite(v));
  const secArr = secondary?.[channel];
  const data = rawArr.map((v, i) => ({
    distance: primary.distance[i],
    primary: v,
    secondary: secArr && i < secArr.length ? secArr[i] : undefined,
    delta:
      delta && (channel === 'speed_kmh' || channel === 'throttle_pct' || channel === 'brake_pct')
        ? delta[channel]?.[i]
        : undefined,
  }));

  return (
    <button
      onClick={onClick}
      className={`rounded-xl border p-2.5 h-24 flex flex-col justify-between transition-all ${active
          ? 'border-[#E10600]/75 bg-[#E10600]/10 shadow-[0_0_0_1px_rgba(255,30,45,0.2)]'
          : 'border-white/10 bg-[#101722] hover:border-white/[0.16]'
        }`}
      style={{ cursor: 'pointer' }}
    >
      <div className="flex items-center justify-between w-full">
        <span className="text-[10.5px] font-semibold text-white">{config.label}</span>
        <span className="text-[10px] font-mono text-[#9BA5B4]">{config.unit}</span>
      </div>
      {validNums.length === 0 ? (
        <div className="text-[10px] text-[#9BA5B4] my-auto">Channel unavailable</div>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={60}>
            <LineChart data={data} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
              <XAxis dataKey="distance" axisLine={false} tickLine={false} tick={false} />
              <YAxis axisLine={false} tickLine={false} tick={false} domain={config.domain ? config.domain : ['auto', 'auto']} />
              <Line
                type="monotone"
                dataKey="primary"
                stroke={config.color}
                strokeWidth={1.5}
                dot={false}
                isAnimationActive={false}
              />
              {secArr && (
                <Line
                  type="monotone"
                  dataKey="secondary"
                  stroke="#4b5162"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                  dot={false}
                  isAnimationActive={false}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
          <div className="text-[9.5px] font-mono text-[#9BA5B4] flex items-center justify-between w-full">
            <span>Avg: {(validNums.reduce((a, b) => a + b, 0) / validNums.length).toFixed(config.unit === '' ? 0 : 1)} {config.unit}</span>
            <span>Max: {Math.max(...validNums).toFixed(config.unit === '' ? 0 : 1)} {config.unit}</span>
          </div>
        </>
      )}
    </button>
  );
}