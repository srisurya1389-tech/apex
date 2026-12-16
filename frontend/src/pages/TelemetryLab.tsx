import { useEffect, useState, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartCard, EmptyState, LoadingSkeleton } from '../components/ui';
import { ErrorState } from '../components/StateCards';
import type {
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
  onFallbackToSimulated: () => void;
}

type Channel = 'speed_kmh' | 'throttle_pct' | 'brake_pct' | 'rpm' | 'gear';

const CHANNEL_CONFIG: Record<Channel, { label: string; unit: string; color: string; domain?: [number, number] }> = {
  speed_kmh: { label: 'Speed', unit: 'km/h', color: '#38bdf8', domain: [0, 380] },
  throttle_pct: { label: 'Throttle', unit: '%', color: '#22c55e', domain: [0, 105] },
  brake_pct: { label: 'Brake', unit: '%', color: '#ef4444', domain: [0, 105] },
  rpm: { label: 'RPM', unit: '', color: '#f59e0b', domain: [0, 13000] },
  gear: { label: 'Gear', unit: '', color: '#a855f7', domain: [0.5, 8.5] },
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
  const [loading, setLoading] = useState(true);
  const [compareLoading, setCompareLoading] = useState(false);
  const [error, setError] = useState('');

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

  const chartData = useMemo(() => {
    if (!primary || !primaryChannelArr || !channelAvailable) return [];
    const n = primary.distance.length;
    const secChannelArr = secondary?.[channel];
    const deltaKey =
      channel === 'speed_kmh' || channel === 'throttle_pct' || channel === 'brake_pct' ? channel : null;
    const deltaArr = deltaKey ? delta?.[deltaKey] : null;

    const arr: Array<Record<string, number | null>> = [];
    for (let i = 0; i < n; i++) {
      const point: Record<string, number | null> = {
        distance: primary.distance[i],
        primary: primaryChannelArr[i] ?? null,
      };
      if (secChannelArr && i < secChannelArr.length) point.secondary = secChannelArr[i] ?? null;
      if (deltaArr && i < deltaArr.length) point.delta = deltaArr[i] ?? null;
      arr.push(point);
    }
    return arr;
  }, [primary, secondary, delta, channel, primaryChannelArr, channelAvailable]);

  const yDomain = config.domain ? config.domain : ['auto', 'auto' as const];

  return (
    <div className="space-y-4">
      {/* Header with controls */}
      <div className="telemetry-panel relative overflow-hidden rounded-xl p-4 sm:p-5">
        <div className="absolute inset-y-0 left-0 w-[3px] bg-[#e10600]" aria-hidden="true" />
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#e10600] font-semibold">
              PIT WALL · DISTANCE-NORMALIZED CHANNELS &amp; OPENF1
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">Telemetry Lab</h1>
              {primary && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold border ${
                    primary.fallback
                      ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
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
              )}
            </div>
            <p className="text-xs text-[#8b909c] mt-0.5">
              {stintsLoading
                ? 'Loading session stints...'
                : stintsData && stintsData.laps.length === 0
                  ? `No laps match ${compound} / Stint ${stint}`
                  : primary?.label || 'Loading telemetry...'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as Channel)}
              className="rounded-lg border border-[#242938] bg-[#0d0f15] px-3 py-1.5 text-xs text-white"
            >
              {Object.entries(CHANNEL_CONFIG).map(([key, cfg]) => (
                <option key={key} value={key}>{cfg.label} ({cfg.unit || 'idx'})</option>
              ))}
            </select>
          </div>
        </div>

        {/* Lap selector */}
        <div className="flex flex-wrap items-center gap-3 mb-4 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-[#8b909c]">Primary Lap:</span>
            <select
              value={selectedLap}
              onChange={(e) => setSelectedLap(Number(e.target.value))}
              disabled={loading || stintsLoading || !stintsData?.laps.length}
              className="rounded-lg border border-[#242938] bg-[#0d0f15] px-2 py-1 text-xs text-white"
            >
              {stintsData?.laps.map((l) => (
                <option key={l.lap} value={l.lap}>
                  Lap {l.lap} ({l.compound}, age {l.tyre_age}, {l.lap_time.toFixed(3)}s)
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-[#8b909c] cursor-pointer">
              <input
                type="checkbox"
                checked={showCompare}
                onChange={(e) => setShowCompare(e.target.checked)}
                className="rounded border-[#242938] bg-[#0d0f15] text-[#e10600] focus:ring-[#e10600]"
              />
              <span>Compare</span>
            </label>
          </div>
        </div>

        {showCompare && (
          <div className="flex flex-wrap items-center gap-3 mb-4 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-[#8b909c]">Compare Driver:</span>
              <select
                aria-label="Compare Driver"
                value={compareDriver}
                onChange={(e) => setCompareDriver(e.target.value)}
                className="rounded-lg border border-[#242938] bg-[#0d0f15] px-2 py-1 text-xs text-white"
              >
                <option value="">Select driver</option>
                {availableCompareDrivers.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[#8b909c]">Lap:</span>
              <input
                type="number"
                value={compareLap}
                onChange={(e) => setCompareLap(Math.max(1, Number(e.target.value) || 1))}
                min={1}
                className="rounded-lg border border-[#242938] bg-[#0d0f15] px-2 py-1 text-xs text-white w-16"
              />
            </div>
            {compareLoading && <span className="text-xs text-sky-400">Loading comparison...</span>}
          </div>
        )}

        {/* Stint summary table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1f2330] text-[#8b909c]">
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
            <tbody className="divide-y divide-[#191c26]">
              {stintsData?.stints.map((s) => (
                <tr key={s.stint}>
                  <td className="py-2.5 pr-4">Stint {s.stint}</td>
                  <td className="py-2.5 pr-4 font-semibold text-white">{s.compound}</td>
                  <td className="py-2.5 pr-4 tabular-nums">{s.laps}</td>
                  <td className="py-2.5 pr-4 tabular-nums">{s.avg_lap_time.toFixed(3)}s</td>
                  <td className="py-2.5 pr-4 tabular-nums">{s.best_lap_time.toFixed(3)}s</td>
                  <td className="py-2.5 pr-4 tabular-nums">
                    {s.max_speed_kmh != null ? `${s.max_speed_kmh} km/h` : '—'}
                  </td>
                  <td className="py-2.5 tabular-nums">
                    {s.avg_track_temp != null ? `${s.avg_track_temp}°C` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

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
            <CartesianGrid stroke="#1e222f" strokeDasharray="3 3" />
            <XAxis
              dataKey="distance"
              stroke="#4b5162"
              tick={{ fill: '#8b909c', fontSize: 11.5 }}
              label={{ value: 'Distance (normalized)', position: 'insideBottom', offset: -6, fill: '#8b909c', fontSize: 11 }}
              tickFormatter={(v) => (v * 100).toFixed(0) + '%'}
            />
            <YAxis
              domain={yDomain}
              stroke="#4b5162"
              tick={{ fill: '#8b909c', fontSize: 11.5 }}
              label={{ value: `${config.label} (${config.unit})`, angle: -90, position: 'insideLeft', offset: 10, fill: '#8b909c', fontSize: 11 }}
            />
            <Tooltip
              isAnimationActive={false}
              cursor={{ stroke: 'rgba(255,255,255,0.16)', strokeWidth: 1, strokeDasharray: '3 3' }}
              wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
              contentStyle={{ background: '#0f1116', border: '1px solid #2b303c', borderRadius: 8, lineHeight: 1.45 }}
              formatter={(value: number, name: string) => {
                if (name === 'primary') return [`${value.toFixed(1)} ${config.unit}`, `Primary (${driver} Lap ${selectedLap})`];
                if (name === 'secondary') return [`${value.toFixed(1)} ${config.unit}`, `Compare (${secondary?.driver} Lap ${compareLap})`];
                if (name === 'delta') return [`${value >= 0 ? '+' : ''}${value.toFixed(1)} ${config.unit}`, 'Delta (Compare - Primary)'];
                return [value, name];
              }}
            />
            {/* Delta line (only for speed, throttle, brake) */}
            {delta && channel !== 'rpm' && channel !== 'gear' && (
              <Line
                type="monotone"
                dataKey="delta"
                stroke="#e10600"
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
                stroke="#8b909c"
                strokeWidth={1.5}
                strokeDasharray="6 4"
                dot={{ r: 0 }}
                activeDot={{ r: 4, fill: '#8b909c', stroke: '#ffffff', strokeWidth: 1.5 }}
                isAnimationActive={false}
              />
            )}
          </LineChart>
        </ResponsiveContainer>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-[#9ba1ae]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: config.color }} />
            Primary ({driver} Lap {selectedLap})
          </span>
          {secondary && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-gray-500" />
              Compare ({secondary.driver} Lap {compareLap})
            </span>
          )}
          {delta && channel !== 'rpm' && channel !== 'gear' && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-5 bg-red-500" />
              Delta (Compare − Primary)
            </span>
          )}
        </div>
      </ChartCard>

      {/* Multi-channel overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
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
        </>
      )}

      {/* OpenF1 Stint, Pit Stop & Weather Insights */}
      {openF1Data && (
        <div className="rounded-xl border border-[#1f2330] bg-[#11131a] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">
                OpenF1 Pit Stops, Stints &amp; Weather — {openF1Data.driver.full_name} ({openF1Data.driver.team})
              </h2>
              <p className="text-xs text-[#8b909c]">{openF1Data.message}</p>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold border ${
                openF1Data.source === 'openf1'
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
              }`}
            >
              {openF1Data.source === 'openf1' ? 'OPENF1 LIVE API' : 'SIMULATED FALLBACK'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="rounded-lg border border-[#1f2330] bg-[#0d0f15] p-2.5">
              <div className="text-[10px] text-[#8b909c]">Track / Air Temp</div>
              <div className="mt-0.5 font-mono text-white font-semibold">
                {openF1Data.weather.track_temp ?? '—'}°C / {openF1Data.weather.air_temp ?? '—'}°C
              </div>
            </div>
            <div className="rounded-lg border border-[#1f2330] bg-[#0d0f15] p-2.5">
              <div className="text-[10px] text-[#8b909c]">Humidity / Wind</div>
              <div className="mt-0.5 font-mono text-white font-semibold">
                {openF1Data.weather.humidity ?? '—'}% / {openF1Data.weather.wind_speed ?? '—'} m/s
              </div>
            </div>
            <div className="rounded-lg border border-[#1f2330] bg-[#0d0f15] p-2.5">
              <div className="text-[10px] text-[#8b909c]">Pit Stops Recorded</div>
              <div className="mt-0.5 font-mono text-white font-semibold">
                {openF1Data.pit_stops.length > 0
                  ? openF1Data.pit_stops.map((p) => `L${p.lap} (${p.pit_duration ?? p.lane_duration ?? '—'}s)`).join(', ')
                  : '0 stops'}
              </div>
            </div>
            <div className="rounded-lg border border-[#1f2330] bg-[#0d0f15] p-2.5">
              <div className="text-[10px] text-[#8b909c]">Stint Sequence</div>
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
                  className="rounded border border-[#242938] bg-[#0d0f15] px-2.5 py-1 text-[11px] font-mono text-gray-200"
                >
                  S{ss.stint} {ss.compound} (L{ss.lap_start}–{ss.lap_end}):{' '}
                  {ss.avg_lap_time !== null ? `avg ${ss.avg_lap_time.toFixed(3)}s / best ${ss.best_lap_time?.toFixed(3)}s` : 'no clean laps'}
                </span>
              ))}
            </div>
          )}
        </div>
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
        className={`rounded-lg border p-2 h-24 flex flex-col justify-between transition-colors ${
          active ? 'border-[#e10600] bg-[#1a0a0e]' : 'border-[#1f2330] bg-[#11131a]'
        }`}
      >
        <div className="flex items-center justify-between w-full">
          <span className="text-[10px] font-medium text-white">{config.label}</span>
          <span className="text-[10px] text-[#8b909c]">{config.unit}</span>
        </div>
        <div className="text-[10px] text-[#8b909c]">Channel unavailable</div>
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
      className={`rounded-lg border p-2 h-24 flex flex-col justify-between transition-colors ${
        active
          ? 'border-[#e10600] bg-[#1a0a0e]'
          : 'border-[#1f2330] bg-[#11131a] hover:border-[#242938]'
      }`}
      style={{ cursor: 'pointer' }}
    >
      <div className="flex items-center justify-between w-full">
        <span className="text-[10px] font-medium text-white">{config.label}</span>
        <span className="text-[10px] text-[#8b909c]">{config.unit}</span>
      </div>
      {validNums.length === 0 ? (
        <div className="text-[10px] text-[#8b909c] my-auto">Channel unavailable</div>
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
          <div className="text-[9px] text-[#8b909c] flex items-center justify-between w-full">
            <span>Avg: {(validNums.reduce((a, b) => a + b, 0) / validNums.length).toFixed(config.unit === '' ? 0 : 1)} {config.unit}</span>
            <span>Max: {Math.max(...validNums).toFixed(config.unit === '' ? 0 : 1)} {config.unit}</span>
          </div>
        </>
      )}
    </button>
  );
}