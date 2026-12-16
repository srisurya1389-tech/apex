import { Info, Play, Plus, RotateCcw, Save, Trash2, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartCard } from '../components/ui';
import { ErrorState } from '../components/StateCards';
import { useToast } from '../components/Toast';
import type { CircuitInfo, DataSourceMode, DegradationAnalysis } from '../types';

type Compound = 'SOFT' | 'MEDIUM' | 'HARD';

interface StintInput {
  compound: Compound;
  laps: number;
}

interface StrategyInput {
  name: string;
  stints: StintInput[];
}

interface StintResultItem {
  stint: number;
  compound: string;
  laps: number;
  start_lap: number;
  end_lap: number;
  avg_lap: number;
  duration: number;
}

interface SimResultItem {
  name: string;
  lap_times: number[];
  cumulative_times: number[];
  stints: StintResultItem[];
  pit_stops: number;
  track_time: number;
  pit_loss_total: number;
  total_time: number;
  label: string;
}

interface SimResponse {
  label: string;
  results: SimResultItem[];
  fastest: string;
  gaps: Record<string, number>;
  explanation: string;
  deg_used: Record<string, number>;
  base_pace_used: number;
}

interface StrategySimulatorContext {
  sourceMode: DataSourceMode;
  season: number;
  event: string;
  driver: string;
  circuit?: CircuitInfo;
  degradation: DegradationAnalysis | null;
  refetchReports: () => Promise<void>;
}

const LINE_COLORS = ['#e10600', '#38bdf8', '#f59e0b', '#a855f7'];
const COMPOUND_ROTATION: Compound[] = ['SOFT', 'MEDIUM', 'HARD', 'MEDIUM'];

function distributeStints(totalLaps: number, stops: number, existing?: StintInput[]): StintInput[] {
  const nStints = Math.max(1, stops + 1);
  const baseLen = Math.floor(totalLaps / nStints);
  const rem = totalLaps % nStints;
  return Array.from({ length: nStints }, (_, i) => ({
    compound: existing?.[i]?.compound || COMPOUND_ROTATION[i % COMPOUND_ROTATION.length],
    laps: Math.max(1, baseLen + (i < rem ? 1 : 0)),
  }));
}

function buildDefaultStrategies(totalLaps: number): StrategyInput[] {
  const s1L1 = Math.max(1, Math.floor(totalLaps * 0.38));
  const s1L2 = Math.max(1, totalLaps - s1L1);
  const s2L1 = Math.max(1, Math.floor(totalLaps * 0.23));
  const s2L2 = Math.max(1, Math.floor(totalLaps * 0.35));
  const s2L3 = Math.max(1, totalLaps - s2L1 - s2L2);
  return [
    {
      name: 'Strategy A (1-Stop)',
      stints: [
        { compound: 'MEDIUM', laps: s1L1 },
        { compound: 'HARD', laps: s1L2 },
      ],
    },
    {
      name: 'Strategy B (2-Stop)',
      stints: [
        { compound: 'SOFT', laps: s2L1 },
        { compound: 'MEDIUM', laps: s2L2 },
        { compound: 'HARD', laps: s2L3 },
      ],
    },
  ];
}

export function StrategySimulator() {
  const { sourceMode, season, event, driver, circuit, degradation, refetchReports } =
    useOutletContext<StrategySimulatorContext>();
  const { notify } = useToast();

  const [raceLaps, setRaceLaps] = useState<number>(circuit?.race_laps || 52);
  const [pitLoss, setPitLoss] = useState<number>(circuit?.pit_loss_s || 22.0);
  const [basePace, setBasePace] = useState<number>(circuit?.base_lap_s || 90.0);
  const [degSlopes, setDegSlopes] = useState<Record<Compound, number>>({
    SOFT: 0.12,
    MEDIUM: 0.07,
    HARD: 0.045,
  });
  const [degSourceNote, setDegSourceNote] = useState<string>('Pre-filled from circuit / Tyre Lab baseline');
  const [strategies, setStrategies] = useState<StrategyInput[]>(() => buildDefaultStrategies(circuit?.race_laps || 52));
  const [result, setResult] = useState<SimResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const applyFittedFromTyreLab = () => {
    const mult = circuit?.deg_multiplier ?? 1.0;
    const per = degradation?.per_compound_linear || {};
    const fittedSoft = per.SOFT?.k !== undefined ? Math.max(0.01, Number((per.SOFT.k + 0.035).toFixed(4))) : Number((0.12 * mult).toFixed(4));
    const fittedMed = per.MEDIUM?.k !== undefined ? Math.max(0.01, Number((per.MEDIUM.k + 0.035).toFixed(4))) : Number((0.07 * mult).toFixed(4));
    const fittedHard = per.HARD?.k !== undefined ? Math.max(0.01, Number((per.HARD.k + 0.035).toFixed(4))) : Number((0.045 * mult).toFixed(4));

    const derivedBase =
      per.MEDIUM?.T0 !== undefined
        ? Number((per.MEDIUM.T0 - 1.5).toFixed(2))
        : circuit?.base_lap_s || 90.0;

    setBasePace(derivedBase);
    setDegSlopes({ SOFT: fittedSoft, MEDIUM: fittedMed, HARD: fittedHard });
    const hasFit = Object.keys(per).length > 0;
    setDegSourceNote(
      hasFit
        ? `Pre-filled from fitted Tyre Lab slopes (fuel-adjusted +0.035 s/lap for ${Object.keys(per).join(', ')})`
        : `Pre-filled from ${event} circuit model (×${mult})`
    );
  };

  useEffect(() => {
    const targetLaps = circuit?.race_laps || 52;
    setRaceLaps(targetLaps);
    setPitLoss(circuit?.pit_loss_s || 22.0);
    setStrategies(buildDefaultStrategies(targetLaps));
    setResult(null);
  }, [event, sourceMode, circuit?.race_laps, circuit?.pit_loss_s]);

  useEffect(() => {
    applyFittedFromTyreLab();
  }, [event, circuit, degradation]);

  const setStrategyStops = (sIdx: number, stops: number) => {
    const clampedStops = Math.max(0, Math.min(4, stops));
    setStrategies((prev) =>
      prev.map((strat, i) =>
        i !== sIdx
          ? strat
          : {
              ...strat,
              stints: distributeStints(raceLaps, clampedStops, strat.stints),
            }
      )
    );
  };

  const updateStint = (sIdx: number, stIdx: number, patch: Partial<StintInput>) => {
    setStrategies((prev) =>
      prev.map((strat, i) =>
        i !== sIdx
          ? strat
          : {
              ...strat,
              stints: strat.stints.map((st, j) => (j === stIdx ? { ...st, ...patch } : st)),
            }
      )
    );
  };

  const addStrategy = () => {
    const letter = String.fromCharCode(65 + strategies.length);
    setStrategies((prev) => [
      ...prev,
      {
        name: `Strategy ${letter} (1-Stop)`,
        stints: distributeStints(raceLaps, 1),
      },
    ]);
  };

  const removeStrategy = (sIdx: number) => {
    if (strategies.length <= 2) return;
    setStrategies((prev) => prev.filter((_, i) => i !== sIdx));
  };

  const runSimulation = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/strategy/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          race_laps: raceLaps,
          pit_loss: pitLoss,
          base_pace: basePace,
          deg_slopes: degSlopes,
          event,
          strategies,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(typeof data.detail === 'string' ? data.detail : 'Simulation failed');
      }
      setResult(data as SimResponse);
      notify(`SIMULATION complete — Fastest: ${(data as SimResponse).fastest}`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simulation failed');
    } finally {
      setLoading(false);
    }
  };

  const saveStrategyReport = async () => {
    if (!result) return;
    try {
      await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `SIMULATION — ${event} (${result.fastest})`,
          kind: 'strategy',
          source: sourceMode,
          driver,
          event,
          season,
          payload: {
            label: 'SIMULATION',
            fastest: result.fastest,
            gaps: result.gaps,
            explanation: result.explanation,
            race_laps: raceLaps,
            pit_loss: pitLoss,
            deg_used: result.deg_used,
          },
        }),
      });
      await refetchReports();
      notify('SIMULATION saved to Reports.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed', 'error');
    }
  };

  const formatRaceTime = (sec: number) => {
    const hrs = Math.floor(sec / 3600);
    const rem = sec % 3600;
    const mins = Math.floor(rem / 60);
    const s = (rem % 60).toFixed(1).padStart(4, '0');
    return hrs > 0 ? `${hrs}:${String(mins).padStart(2, '0')}:${s}` : `${mins}:${s}`;
  };

  const paceChartData = result
    ? Array.from({ length: raceLaps }, (_, idx) => {
        const point: Record<string, number> = { lap: idx + 1 };
        result.results.forEach((r) => {
          point[r.name] = Number((r.lap_times[idx] ?? 0).toFixed(3));
        });
        return point;
      })
    : [];

  const gapChartData = result
    ? Array.from({ length: raceLaps }, (_, idx) => {
        const bestCum = Math.min(...result.results.map((r) => r.cumulative_times[idx] ?? 0));
        const point: Record<string, number> = { lap: idx + 1 };
        result.results.forEach((r) => {
          point[r.name] = Number(((r.cumulative_times[idx] ?? 0) - bestCum).toFixed(2));
        });
        return point;
      })
    : [];

  return (
    <div className="space-y-4">
      <section className="telemetry-panel relative overflow-hidden rounded-xl p-4 sm:p-5">
        <div className="absolute inset-y-0 left-0 w-[3px] bg-[#e10600]" aria-hidden="true" />
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#e10600] font-semibold">
              PIT WALL · DETERMINISTIC STINT STRATEGY MODEL
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">Race Strategy Simulator</h1>
              <span className="rounded border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 text-[10.5px] font-bold tracking-wide text-amber-200">
                SIMULATION
              </span>
            </div>
            <p className="text-xs text-[#8b909c] mt-0.5">
              SIMULATION ONLY — Theoretical stint-pace & pit-loss comparison, not an actual team strategy
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={applyFittedFromTyreLab}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#242938] bg-[#161923] px-3 py-1.5 text-xs font-medium text-gray-200 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset to Fitted Tyre Lab</span>
            </button>
            <button
              type="button"
              onClick={addStrategy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#242938] bg-[#161923] px-3 py-1.5 text-xs font-medium text-gray-200 hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Strategy</span>
            </button>
          </div>
        </div>

        {/* Race & Fitted Degradation Parameters Form */}
        <div className="rounded-lg border border-[#1f2330] bg-[#0d0f15] p-3.5 mb-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white">SIMULATION Race & Tyre Degradation Parameters</span>
            <span className="text-[11px] text-sky-300">{degSourceNote}</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <label className="flex flex-col gap-1 text-[11px] text-[#8b909c]">
              <span>Race Laps</span>
              <input
                type="number"
                min={1}
                value={raceLaps}
                onChange={(e) => setRaceLaps(Math.max(1, Number(e.target.value)))}
                className="rounded-lg border border-[#242938] bg-[#141720] px-2.5 py-1.5 text-xs text-white"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-[#8b909c]">
              <span>Pit Loss (s)</span>
              <input
                type="number"
                step="0.5"
                min={0}
                value={pitLoss}
                onChange={(e) => setPitLoss(Math.max(0, Number(e.target.value)))}
                className="rounded-lg border border-[#242938] bg-[#141720] px-2.5 py-1.5 text-xs text-white"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-[#8b909c]">
              <span>Base Pace (s)</span>
              <input
                type="number"
                step="0.1"
                min={40}
                value={basePace}
                onChange={(e) => setBasePace(Math.max(40, Number(e.target.value)))}
                className="rounded-lg border border-[#242938] bg-[#141720] px-2.5 py-1.5 text-xs text-white"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-red-300">
              <span>SOFT Slope (s/lap)</span>
              <input
                type="number"
                step="0.005"
                value={degSlopes.SOFT}
                onChange={(e) => setDegSlopes((p) => ({ ...p, SOFT: Number(e.target.value) }))}
                className="rounded-lg border border-[#242938] bg-[#141720] px-2.5 py-1.5 text-xs text-white"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-amber-300">
              <span>MEDIUM Slope (s/lap)</span>
              <input
                type="number"
                step="0.005"
                value={degSlopes.MEDIUM}
                onChange={(e) => setDegSlopes((p) => ({ ...p, MEDIUM: Number(e.target.value) }))}
                className="rounded-lg border border-[#242938] bg-[#141720] px-2.5 py-1.5 text-xs text-white"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-gray-200">
              <span>HARD Slope (s/lap)</span>
              <input
                type="number"
                step="0.005"
                value={degSlopes.HARD}
                onChange={(e) => setDegSlopes((p) => ({ ...p, HARD: Number(e.target.value) }))}
                className="rounded-lg border border-[#242938] bg-[#141720] px-2.5 py-1.5 text-xs text-white"
              />
            </label>
          </div>
        </div>

        {/* Side-by-Side Strategy Forms */}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3 mb-4">
          {strategies.map((strat, sIdx) => {
            const sum = strat.stints.reduce((a, b) => a + b.laps, 0);
            const valid = sum === raceLaps;
            const stops = Math.max(0, strat.stints.length - 1);
            return (
              <div key={sIdx} className="rounded-lg border border-[#1f2330] bg-[#0d0f15] p-3.5 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <input
                    aria-label={`Strategy ${sIdx + 1} Name`}
                    value={strat.name}
                    onChange={(e) =>
                      setStrategies((prev) =>
                        prev.map((s, i) => (i === sIdx ? { ...s, name: e.target.value } : s))
                      )
                    }
                    className="rounded-md border border-[#242938] bg-[#141720] px-2.5 py-1 text-xs font-semibold text-white flex-1 min-w-0"
                  />
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-medium shrink-0 ${
                      valid ? 'bg-emerald-500/15 text-emerald-300' : 'bg-[#e10600]/20 text-red-300'
                    }`}
                  >
                    {sum} / {raceLaps} laps
                  </span>
                  {strategies.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeStrategy(sIdx)}
                      aria-label="Remove strategy"
                      className="text-[#8b909c] hover:text-red-400 p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <label className="flex items-center justify-between text-xs text-[#8b909c]">
                  <span>Number of Pit Stops</span>
                  <select
                    aria-label={`${strat.name} Pit Stops`}
                    value={stops}
                    onChange={(e) => setStrategyStops(sIdx, Number(e.target.value))}
                    className="rounded border border-[#242938] bg-[#141720] px-2.5 py-1 text-xs text-white"
                  >
                    <option value={0}>0 Stops (1 Stint)</option>
                    <option value={1}>1 Stop (2 Stints)</option>
                    <option value={2}>2 Stops (3 Stints)</option>
                    <option value={3}>3 Stops (4 Stints)</option>
                  </select>
                </label>

                <div className="space-y-2">
                  {strat.stints.map((st, stIdx) => (
                    <div key={stIdx} className="flex items-center gap-2 text-xs">
                      <span className="text-[#8b909c] w-14">Stint {stIdx + 1}</span>
                      <select
                        aria-label={`${strat.name} Stint ${stIdx + 1} Compound`}
                        value={st.compound}
                        onChange={(e) => updateStint(sIdx, stIdx, { compound: e.target.value as Compound })}
                        className="rounded border border-[#242938] bg-[#141720] px-2 py-1 text-xs text-white flex-1"
                      >
                        <option value="SOFT">SOFT</option>
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="HARD">HARD</option>
                      </select>
                      <input
                        aria-label={`${strat.name} Stint ${stIdx + 1} Laps`}
                        type="number"
                        min={1}
                        value={st.laps}
                        onChange={(e) => updateStint(sIdx, stIdx, { laps: Math.max(1, Number(e.target.value)) })}
                        className="w-16 rounded border border-[#242938] bg-[#141720] px-2 py-1 text-xs text-white text-right"
                      />
                      <span className="text-[#8b909c]">laps</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={runSimulation}
          disabled={loading || strategies.some((s) => s.stints.reduce((a, b) => a + b.laps, 0) !== raceLaps)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#e10600] px-4 py-2 text-xs font-semibold text-white hover:bg-[#c50500] disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5" />
          <span>{loading ? 'Running Simulation...' : 'Run SIMULATION'}</span>
        </button>

        <p className="mt-2.5 text-[11px] text-[#8b909c]">
          Deterministic simulation assumptions: pre-filled slopes are fuel-adjusted from fitted {sourceMode === 'simulated' ? 'simulated' : 'FastF1'} Tyre Lab data (editable above); fuel burn gain is fixed at −0.035 s/lap; pit-lane loss is constant; safety cars, traffic, and warm-up are excluded.
        </p>

        {error && <div className="mt-3"><ErrorState message={error} /></div>}
      </section>

      {result && (
        <>
          {/* Explanation Banner */}
          <div className="rounded-xl border border-sky-500/35 bg-sky-500/10 p-4 flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-start gap-2.5 text-xs text-sky-100">
              <Info className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-white mb-0.5">Why These Simulated Strategies Differ (SIMULATION)</div>
                <p>{result.explanation}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={saveStrategyReport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#242938] bg-[#161923] px-3 py-1.5 text-xs font-medium text-gray-200 hover:text-white shrink-0"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save SIMULATION</span>
            </button>
          </div>

          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {result.results.map((r) => {
              const best = r.name === result.fastest;
              return (
                <div
                  key={r.name}
                  className={`rounded-xl border bg-[#11131a] p-4 ${
                    best ? 'border-[#e10600]' : 'border-[#1f2330]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[#8b909c] truncate">
                      {r.name} ({r.pit_stops} stops)
                    </span>
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-200">
                      SIMULATION
                    </span>
                  </div>
                  <div className="mt-1 text-2xl font-bold text-white tabular-nums">
                    {formatRaceTime(r.total_time)}
                  </div>
                  <div className="mt-1.5 text-xs text-[#8b909c] flex items-center justify-between">
                    {best ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                        <Trophy className="h-3.5 w-3.5" /> Fastest (0.00s)
                      </span>
                    ) : (
                      <span className="text-red-300 font-medium">+{result.gaps[r.name].toFixed(2)}s gap</span>
                    )}
                    <span>Pit: {r.pit_loss_total.toFixed(1)}s</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Race-Time Comparison Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ChartCard
              title="SIMULATION — Lap-by-Lap Pace Comparison"
              subtitle={result.label}
              loading={loading}
            >
              <ResponsiveContainer width="100%" height={290}>
                <LineChart data={paceChartData} margin={{ top: 8, right: 18, left: 6, bottom: 14 }}>
                  <CartesianGrid stroke="#1e222f" strokeDasharray="3 3" />
                  <XAxis dataKey="lap" stroke="#4b5162" tick={{ fill: '#8b909c', fontSize: 11.5 }} />
                  <YAxis
                    domain={['auto', 'auto']}
                    stroke="#4b5162"
                    tick={{ fill: '#8b909c', fontSize: 11.5 }}
                    tickFormatter={(v: number) => `${v.toFixed(1)}s`}
                  />
                  <Tooltip
                    isAnimationActive={false}
                    cursor={{ stroke: 'rgba(255,255,255,0.16)', strokeWidth: 1, strokeDasharray: '3 3' }}
                    wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
                    contentStyle={{ background: '#0f1116', border: '1px solid #2b303c', borderRadius: 8, lineHeight: 1.45 }}
                  />
                  <Legend />
                  {result.results.map((r, idx) => (
                    <Line
                      key={r.name}
                      type="monotone"
                      dataKey={r.name}
                      stroke={LINE_COLORS[idx % LINE_COLORS.length]}
                      strokeWidth={r.name === result.fastest ? 2.2 : 1.6}
                      dot={false}
                      isAnimationActive={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="SIMULATION — Cumulative Gap to Leader Over Race"
              subtitle="SIMULATION ONLY — Includes pit-lane time loss on stop laps"
              loading={loading}
            >
              <ResponsiveContainer width="100%" height={290}>
                <LineChart data={gapChartData} margin={{ top: 8, right: 18, left: 6, bottom: 14 }}>
                  <CartesianGrid stroke="#1e222f" strokeDasharray="3 3" />
                  <XAxis dataKey="lap" stroke="#4b5162" tick={{ fill: '#8b909c', fontSize: 11.5 }} />
                  <YAxis
                    domain={['auto', 'auto']}
                    stroke="#4b5162"
                    tick={{ fill: '#8b909c', fontSize: 11.5 }}
                    tickFormatter={(v: number) => `+${v.toFixed(1)}s`}
                  />
                  <ReferenceLine y={0} stroke="#38bdf8" strokeDasharray="4 4" />
                  <Tooltip
                    isAnimationActive={false}
                    cursor={{ stroke: 'rgba(255,255,255,0.16)', strokeWidth: 1, strokeDasharray: '3 3' }}
                    wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
                    contentStyle={{ background: '#0f1116', border: '1px solid #2b303c', borderRadius: 8, lineHeight: 1.45 }}
                  />
                  <Legend />
                  {result.results.map((r, idx) => (
                    <Line
                      key={r.name}
                      type="monotone"
                      dataKey={r.name}
                      stroke={LINE_COLORS[idx % LINE_COLORS.length]}
                      strokeWidth={r.name === result.fastest ? 2.2 : 1.6}
                      dot={false}
                      isAnimationActive={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          {/* Stint Breakdown Table */}
          <div className="rounded-xl border border-[#1f2330] bg-[#11131a] p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-white">SIMULATION — Stint Breakdown</h2>
              <span className="text-[11px] text-amber-200">{result.label}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#1f2330] text-[#8b909c]">
                  <tr>
                    <th className="py-2 pr-4 font-semibold">Strategy</th>
                    <th className="py-2 pr-4 font-semibold">Stint</th>
                    <th className="py-2 pr-4 font-semibold">Compound</th>
                    <th className="py-2 pr-4 font-semibold">Lap Window</th>
                    <th className="py-2 pr-4 font-semibold">Length</th>
                    <th className="py-2 pr-4 font-semibold">Sim Avg Lap</th>
                    <th className="py-2 font-semibold">Stint Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#191c26]">
                  {result.results.flatMap((r) =>
                    r.stints.map((st) => (
                      <tr key={`${r.name}-${st.stint}`}>
                        <td className="py-2 pr-4 font-medium text-white">{r.name}</td>
                        <td className="py-2 pr-4">Stint {st.stint}</td>
                        <td className="py-2 pr-4 font-semibold text-gray-200">{st.compound}</td>
                        <td className="py-2 pr-4 tabular-nums">
                          L{st.start_lap}–L{st.end_lap}
                        </td>
                        <td className="py-2 pr-4 tabular-nums">{st.laps} laps</td>
                        <td className="py-2 pr-4 tabular-nums">{st.avg_lap.toFixed(3)}s</td>
                        <td className="py-2 tabular-nums">{formatRaceTime(st.duration)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
