import { Info, Play, Plus, RotateCcw, Save, Trash2, Trophy } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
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
import {
  CHART_AXIS_TICK,
  CHART_COLORS,
  CHART_GRID_PROPS,
  CHART_TOOLTIP_STYLE,
  COMPOUND_COLORS,
  ChartCard,
  EngineeringInsights,
  SectionHeader,
} from '../components/ui';
import type { EngineeringInsightItem } from '../components/ui';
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
  sc_pit_used?: boolean;
  label: string;
}

interface SimResponse {
  label: string;
  results: SimResultItem[];
  fastest: string;
  gaps: Record<string, number>;
  crossover_series?: Array<Record<string, number>>;
  safety_car_lap?: number | null;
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

const LINE_COLORS = [CHART_COLORS.crimson, CHART_COLORS.cyan, CHART_COLORS.amber, CHART_COLORS.violet];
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
  const [useSafetyCar, setUseSafetyCar] = useState<boolean>(false);
  const [safetyCarLap, setSafetyCarLap] = useState<number>(Math.max(5, Math.floor((circuit?.race_laps || 52) * 0.45)));
  const [safetyCarPitLoss, setSafetyCarPitLoss] = useState<number>(11.5);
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
          safety_car_lap: useSafetyCar ? Math.min(raceLaps, Math.max(1, safetyCarLap)) : null,
          safety_car_pit_loss: useSafetyCar ? safetyCarPitLoss : null,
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

  const sensitivityRows = useMemo(() => {
    if (!result || result.results.length < 2) return [];
    const offsets = [-4, -2, 0, 2, 4];
    return offsets.map((dp) => {
      const effectivePit = Math.max(0, pitLoss + dp);
      const totals = result.results.map((r) => ({
        name: r.name,
        total: r.track_time + r.pit_stops * effectivePit,
      }));
      const winner = totals.slice().sort((a, b) => a.total - b.total)[0];
      return {
        deltaPit: dp,
        effectivePit,
        winner: winner.name,
        totals,
      };
    });
  }, [result, pitLoss]);

  const strategyInsights = useMemo<EngineeringInsightItem[]>(() => {
    if (!result) return [];
    const sorted = result.results.slice().sort((a, b) => a.total_time - b.total_time);
    const best = sorted[0];
    const runner = sorted[1];
    const gap = best && runner ? runner.total_time - best.total_time : 0;
    const stopDiff = best && runner ? runner.pit_stops - best.pit_stops : 0;
    const trackDiff = best && runner ? runner.track_time - best.track_time : 0;
    const breakEvenPit = stopDiff !== 0 ? trackDiff / -stopDiff : null;

    return [
      {
        id: 'strat-cost-fn',
        title: 'Race-Time Cost Function Outcome',
        result: best ? `${best.name} (${formatRaceTime(best.total_time)})` : 'SIMULATION',
        meaning:
          best && runner
            ? `${best.name} (${best.pit_stops} stops) saves ${gap.toFixed(2)}s overall vs ${runner.name} (${runner.pit_stops} stops).`
            : 'Single strategy evaluated.',
        interpretation:
          breakEvenPit !== null && breakEvenPit > 0
            ? `Pit-loss crossover threshold between ${best.name} and ${runner.name} sits at ${breakEvenPit.toFixed(1)}s per stop (currently ${pitLoss.toFixed(1)}s).`
            : result.explanation,
        model: 'J(S) = Σ_{l=1..N} [T_base(c_l) + k_{c_l}·age_l − 0.035·l] + N_pit · Δ_pit.',
        assumptions: 'SIMULATION ONLY — Deterministic linear compound wear with fixed −0.035 s/lap fuel burn benefit and clean air.',
        uncertainty: useSafetyCar ? `Includes Safety Car stop discount (${safetyCarPitLoss}s) near Lap ${safetyCarLap}.` : 'Excludes unscheduled Safety Cars and overtaking traffic delay.',
        tone: 'emerald',
      },
      {
        id: 'strat-sensitivity',
        title: 'Pit-Lane Time Loss Sensitivity',
        result: sensitivityRows.length ? `±4s Pit Sweep` : 'Pending',
        meaning:
          sensitivityRows.length
            ? `Sweeping pit-lane delta from ${(Math.max(0, pitLoss - 4)).toFixed(1)}s to ${(pitLoss + 4).toFixed(1)}s identifies whether lower-stop strategies overtake higher-stop pace.`
            : 'Run simulation with ≥2 strategies to test sensitivity.',
        interpretation:
          'When pit-lane loss rises (longer pit lane or low-speed limit), 1-stop durability becomes disproportionately favored.',
        model: 'Linear sensitivity dJ / dΔ_pit = N_pit holding stint compound sequence fixed.',
        assumptions: 'Assumes stint lengths remain fixed across the ±4s pit-lane perturbation.',
        tone: 'amber',
      },
      {
        id: 'strat-wear-inputs',
        title: 'Calibrated Degradation Slopes',
        result: `M ${degSlopes.MEDIUM.toFixed(3)} / H ${degSlopes.HARD.toFixed(3)}`,
        meaning: `Active SIMULATION uses fuel-adjusted slopes: SOFT +${degSlopes.SOFT.toFixed(3)}, MEDIUM +${degSlopes.MEDIUM.toFixed(3)}, HARD +${degSlopes.HARD.toFixed(3)} s/lap.`,
        interpretation:
          'Higher SOFT vs HARD spread amplifies the undercut recovery requirement for an extra pit stop.',
        model: 'Pre-filled from Tyre Degradation Lab SVD OLS (+0.035 s/lap fuel compensation) and user editable.',
        assumptions: 'Thermal graining and cliff step-changes beyond observed stint windows are not modeled.',
        tone: 'cyan',
      },
    ];
  }, [result, pitLoss, useSafetyCar, safetyCarLap, safetyCarPitLoss, degSlopes, sensitivityRows]);

  return (
    <div className="space-y-4">
      <SectionHeader
        eyebrow="PIT WALL · DETERMINISTIC STINT STRATEGY MODEL"
        title="Race Strategy Simulator"
        badge={
          <span className="rounded border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 text-[10.5px] font-mono font-bold tracking-wide text-amber-200">
            SIMULATION
          </span>
        }
        subtitle="SIMULATION ONLY — Theoretical stint-pace & pit-loss comparison, not an actual team strategy"
        actions={
          <>
            <button
              type="button"
              onClick={applyFittedFromTyreLab}
              className="pitwall-btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset to Fitted Tyre Lab</span>
            </button>
            <button
              type="button"
              onClick={addStrategy}
              className="pitwall-btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Strategy</span>
            </button>
          </>
        }
      >
        {/* Race & Fitted Degradation Parameters Form */}
        <div className="pitwall-subcard rounded-lg p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white">SIMULATION Race &amp; Tyre Degradation Parameters</span>
            <span className="text-[11px] font-mono text-cyan-300">{degSourceNote}</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <label className="flex flex-col gap-1 text-[11px] text-[#9BA5B4]">
              <span>Race Laps</span>
              <input
                type="number"
                min={1}
                value={raceLaps}
                onChange={(e) => setRaceLaps(Math.max(1, Number(e.target.value)))}
                className="pitwall-input px-2.5 py-1.5 text-xs font-mono"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-[#9BA5B4]">
              <span>Pit Loss (s)</span>
              <input
                type="number"
                step="0.5"
                min={0}
                value={pitLoss}
                onChange={(e) => setPitLoss(Math.max(0, Number(e.target.value)))}
                className="pitwall-input px-2.5 py-1.5 text-xs font-mono"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-[#9BA5B4]">
              <span>Base Pace (s)</span>
              <input
                type="number"
                step="0.1"
                min={40}
                value={basePace}
                onChange={(e) => setBasePace(Math.max(40, Number(e.target.value)))}
                className="pitwall-input px-2.5 py-1.5 text-xs font-mono"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-rose-300">
              <span>SOFT Slope (s/lap)</span>
              <input
                type="number"
                step="0.005"
                value={degSlopes.SOFT}
                onChange={(e) => setDegSlopes((p) => ({ ...p, SOFT: Number(e.target.value) }))}
                className="pitwall-input px-2.5 py-1.5 text-xs font-mono"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-amber-300">
              <span>MEDIUM Slope (s/lap)</span>
              <input
                type="number"
                step="0.005"
                value={degSlopes.MEDIUM}
                onChange={(e) => setDegSlopes((p) => ({ ...p, MEDIUM: Number(e.target.value) }))}
                className="pitwall-input px-2.5 py-1.5 text-xs font-mono"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-[#E2E8F0]">
              <span>HARD Slope (s/lap)</span>
              <input
                type="number"
                step="0.005"
                value={degSlopes.HARD}
                onChange={(e) => setDegSlopes((p) => ({ ...p, HARD: Number(e.target.value) }))}
                className="pitwall-input px-2.5 py-1.5 text-xs font-mono"
              />
            </label>
          </div>

          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-2 text-[#F2F4F7] cursor-pointer">
              <input
                type="checkbox"
                checked={useSafetyCar}
                onChange={(e) => setUseSafetyCar(e.target.checked)}
                className="accent-[#E10600] h-3.5 w-3.5"
              />
              <span className="font-medium">Safety Car Window (SIMULATION)</span>
            </label>

            {useSafetyCar && (
              <>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-[#9BA5B4]">
                  <span>SC Lap:</span>
                  <input
                    type="number"
                    min={1}
                    max={raceLaps}
                    value={safetyCarLap}
                    onChange={(e) => setSafetyCarLap(Math.max(1, Math.min(raceLaps, Number(e.target.value) || 1)))}
                    className="pitwall-input px-2 py-1 text-xs font-mono w-16"
                  />
                </label>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-[#9BA5B4]">
                  <span>SC Pit Loss (s):</span>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={safetyCarPitLoss}
                    onChange={(e) => setSafetyCarPitLoss(Math.max(0, Number(e.target.value) || 0))}
                    className="pitwall-input px-2 py-1 text-xs font-mono w-16"
                  />
                </label>
              </>
            )}
          </div>
        </div>

        {/* Side-by-Side Strategy Forms */}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
          {strategies.map((strat, sIdx) => {
            const sum = strat.stints.reduce((a, b) => a + b.laps, 0);
            const valid = sum === raceLaps;
            const stops = Math.max(0, strat.stints.length - 1);
            return (
              <div key={sIdx} className="pitwall-subcard rounded-lg p-3.5 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <input
                    aria-label={`Strategy ${sIdx + 1} Name`}
                    value={strat.name}
                    onChange={(e) =>
                      setStrategies((prev) =>
                        prev.map((s, i) => (i === sIdx ? { ...s, name: e.target.value } : s))
                      )
                    }
                    className="pitwall-input px-2.5 py-1 text-xs font-semibold flex-1 min-w-0"
                  />
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-mono font-medium shrink-0 ${
                      valid ? 'bg-emerald-500/15 text-emerald-300' : 'bg-[#E10600]/20 text-rose-300'
                    }`}
                  >
                    {sum} / {raceLaps} laps
                  </span>
                  {strategies.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeStrategy(sIdx)}
                      aria-label="Remove strategy"
                      className="text-[#9BA5B4] hover:text-rose-400 p-1 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Visual Stint Compound Bar */}
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/[0.06]" aria-hidden="true">
                  {strat.stints.map((st, idx) => (
                    <div
                      key={idx}
                      style={{
                        width: `${Math.max(4, (st.laps / Math.max(1, sum)) * 100)}%`,
                        backgroundColor: COMPOUND_COLORS[st.compound] || '#9BA5B4',
                      }}
                      className="h-full border-r border-[#080B10] last:border-r-0"
                      title={`Stint ${idx + 1}: ${st.compound} (${st.laps} laps)`}
                    />
                  ))}
                </div>

                <label className="flex items-center justify-between text-xs text-[#9BA5B4]">
                  <span>Number of Pit Stops</span>
                  <select
                    aria-label={`${strat.name} Pit Stops`}
                    value={stops}
                    onChange={(e) => setStrategyStops(sIdx, Number(e.target.value))}
                    className="pitwall-input px-2.5 py-1 text-xs"
                  >
                    <option value={0} className="bg-[#101722]">0 Stops (1 Stint)</option>
                    <option value={1} className="bg-[#101722]">1 Stop (2 Stints)</option>
                    <option value={2} className="bg-[#101722]">2 Stops (3 Stints)</option>
                    <option value={3} className="bg-[#101722]">3 Stops (4 Stints)</option>
                  </select>
                </label>

                <div className="space-y-2">
                  {strat.stints.map((st, stIdx) => (
                    <div key={stIdx} className="flex items-center gap-2 text-xs">
                      <span className="text-[#9BA5B4] font-mono text-[11px] w-14">Stint {stIdx + 1}</span>
                      <select
                        aria-label={`${strat.name} Stint ${stIdx + 1} Compound`}
                        value={st.compound}
                        onChange={(e) => updateStint(sIdx, stIdx, { compound: e.target.value as Compound })}
                        className="pitwall-input px-2 py-1 text-xs font-mono flex-1"
                      >
                        <option value="SOFT" className="bg-[#101722]">SOFT</option>
                        <option value="MEDIUM" className="bg-[#101722]">MEDIUM</option>
                        <option value="HARD" className="bg-[#101722]">HARD</option>
                      </select>
                      <input
                        aria-label={`${strat.name} Stint ${stIdx + 1} Laps`}
                        type="number"
                        min={1}
                        value={st.laps}
                        onChange={(e) => updateStint(sIdx, stIdx, { laps: Math.max(1, Number(e.target.value)) })}
                        className="pitwall-input w-16 px-2 py-1 text-xs font-mono text-right"
                      />
                      <span className="text-[#9BA5B4] text-[11px]">laps</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={runSimulation}
            disabled={loading || strategies.some((s) => s.stints.reduce((a, b) => a + b.laps, 0) !== raceLaps)}
            className="pitwall-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{loading ? 'Running Simulation...' : 'Run SIMULATION'}</span>
          </button>
          <p className="text-[11px] text-[#9BA5B4] flex-1 min-w-[260px]">
            Deterministic simulation assumptions: pre-filled slopes are fuel-adjusted from fitted {sourceMode === 'simulated' ? 'simulated' : 'FastF1'} Tyre Lab data (editable above); fuel burn gain is fixed at −0.035 s/lap; pit-lane loss is constant; safety cars, traffic, and warm-up are excluded.
          </p>
        </div>

        {error && <div className="mt-2"><ErrorState message={error} /></div>}
      </SectionHeader>

      {result && (
        <>
          {/* Explanation Banner */}
          <div className="rounded-xl border border-cyan-500/35 bg-cyan-500/10 p-4 flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-start gap-2.5 text-xs text-cyan-100">
              <Info className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-white mb-0.5">Why These Simulated Strategies Differ (SIMULATION)</div>
                <p className="leading-relaxed">{result.explanation}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={saveStrategyReport}
              className="pitwall-btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium shrink-0"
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
                  className={`telemetry-panel rounded-xl p-4 transition-colors ${
                    best ? '!border-emerald-500/50' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#CBD5E1] truncate">
                      {r.name} ({r.pit_stops} stops)
                    </span>
                    <span className="rounded bg-amber-500/15 border border-amber-400/30 px-1.5 py-0.5 text-[9.5px] font-mono font-bold text-amber-200">
                      SIMULATION
                    </span>
                  </div>
                  <div className="mt-1.5 text-2xl font-mono font-bold text-white tabular-nums">
                    {formatRaceTime(r.total_time)}
                  </div>
                  <div className="mt-1.5 text-xs text-[#9BA5B4] flex items-center justify-between">
                    {best ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                        <Trophy className="h-3.5 w-3.5" /> Fastest (0.00s)
                      </span>
                    ) : (
                      <span className="font-mono text-rose-300 font-medium">+{result.gaps[r.name].toFixed(2)}s gap</span>
                    )}
                    <span className="font-mono">Pit: {r.pit_loss_total.toFixed(1)}s</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Race-Time Comparison Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            <ChartCard
              className="h-full"
              title="SIMULATION — Lap-by-Lap Pace Comparison"
              subtitle={result.label}
              loading={loading}
            >
              <ResponsiveContainer width="100%" height={290}>
                <LineChart data={paceChartData} margin={{ top: 8, right: 18, left: 6, bottom: 14 }}>
                  <CartesianGrid {...CHART_GRID_PROPS} />
                  <XAxis dataKey="lap" stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} />
                  <YAxis
                    domain={['auto', 'auto']}
                    stroke={CHART_COLORS.axis}
                    tick={CHART_AXIS_TICK}
                    tickFormatter={(v: number) => `${v.toFixed(1)}s`}
                  />
                  <Tooltip
                    isAnimationActive={false}
                    cursor={{ stroke: 'rgba(255,255,255,0.16)', strokeWidth: 1, strokeDasharray: '3 3' }}
                    wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
                    contentStyle={CHART_TOOLTIP_STYLE}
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
              className="h-full"
              title="SIMULATION — Cumulative Gap to Leader Over Race"
              subtitle="SIMULATION ONLY — Includes pit-lane time loss on stop laps"
              loading={loading}
            >
              <ResponsiveContainer width="100%" height={290}>
                <LineChart data={gapChartData} margin={{ top: 8, right: 18, left: 6, bottom: 14 }}>
                  <CartesianGrid {...CHART_GRID_PROPS} />
                  <XAxis dataKey="lap" stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} />
                  <YAxis
                    domain={['auto', 'auto']}
                    stroke={CHART_COLORS.axis}
                    tick={CHART_AXIS_TICK}
                    tickFormatter={(v: number) => `+${v.toFixed(1)}s`}
                  />
                  <ReferenceLine y={0} stroke={CHART_COLORS.cyan} strokeDasharray="4 4" />
                  <Tooltip
                    isAnimationActive={false}
                    cursor={{ stroke: 'rgba(255,255,255,0.16)', strokeWidth: 1, strokeDasharray: '3 3' }}
                    wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
                    contentStyle={CHART_TOOLTIP_STYLE}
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

          {result.crossover_series && result.crossover_series.length > 0 && result.results.length >= 2 && (
            <ChartCard
              title={`SIMULATION — Undercut / Overcut Crossover Delta vs ${result.results[0].name}`}
              subtitle="SIMULATION ONLY — Negative values indicate faster cumulative race time than baseline Strategy A"
              loading={loading}
            >
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={result.crossover_series} margin={{ top: 8, right: 18, left: 6, bottom: 14 }}>
                  <CartesianGrid {...CHART_GRID_PROPS} />
                  <XAxis dataKey="lap" stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} />
                  <YAxis
                    domain={['auto', 'auto']}
                    stroke={CHART_COLORS.axis}
                    tick={CHART_AXIS_TICK}
                    tickFormatter={(v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}s`}
                  />
                  <ReferenceLine y={0} stroke="#9BA5B4" strokeDasharray="4 4" />
                  {result.safety_car_lap && (
                    <ReferenceLine
                      x={result.safety_car_lap}
                      stroke="#f59e0b"
                      strokeDasharray="3 3"
                      label={{ value: `SC L${result.safety_car_lap}`, fill: '#fbbf24', fontSize: 10, position: 'top' }}
                    />
                  )}
                  <Tooltip
                    isAnimationActive={false}
                    cursor={{ stroke: 'rgba(255,255,255,0.16)', strokeWidth: 1, strokeDasharray: '3 3' }}
                    wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
                    contentStyle={CHART_TOOLTIP_STYLE}
                  />
                  <Legend />
                  {result.results.slice(1).map((r, idx) => (
                    <Line
                      key={r.name}
                      type="monotone"
                      dataKey={r.name}
                      stroke={LINE_COLORS[(idx + 1) % LINE_COLORS.length]}
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>
          )}

          {/* Stint Breakdown Table */}
          <div className="telemetry-panel rounded-xl p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-sm font-semibold text-white">SIMULATION — Stint Breakdown</h2>
              <span className="text-[11px] font-mono text-amber-200">{result.label}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-[#9BA5B4]">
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
                <tbody className="divide-y divide-white/[0.05]">
                  {result.results.flatMap((r) =>
                    r.stints.map((st) => (
                      <tr key={`${r.name}-${st.stint}`} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-2 pr-4 font-medium text-white">{r.name}</td>
                        <td className="py-2 pr-4 font-mono text-[#CBD5E1]">Stint {st.stint}</td>
                        <td className="py-2 pr-4 font-mono font-semibold" style={{ color: COMPOUND_COLORS[st.compound] || '#e2e8f0' }}>
                          {st.compound}
                        </td>
                        <td className="py-2 pr-4 font-mono tabular-nums text-[#CBD5E1]">
                          L{st.start_lap}–L{st.end_lap}
                        </td>
                        <td className="py-2 pr-4 font-mono tabular-nums text-[#CBD5E1]">{st.laps} laps</td>
                        <td className="py-2 pr-4 font-mono tabular-nums text-white">{st.avg_lap.toFixed(3)}s</td>
                        <td className="py-2 font-mono tabular-nums text-white">{formatRaceTime(st.duration)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Sensitivity Sweep Matrix & Engineering Insights */}
          {sensitivityRows.length > 0 && (
            <div className="telemetry-panel rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-semibold text-white">
                    SIMULATION — Pit-Loss Sensitivity Sweep (ΔPit ∈ [−4s, +4s])
                  </h2>
                  <p className="text-xs text-[#9BA5B4]">
                    Sensitivity of expected total race time under ±2s / ±4s pit-lane loss perturbations
                  </p>
                </div>
                <span className="rounded border border-amber-400/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-mono text-amber-200">
                  SENSITIVITY CHECK
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 text-[#9BA5B4]">
                    <tr>
                      <th className="py-2 pr-4">Pit Loss Assumption</th>
                      {result.results.map((r) => (
                        <th key={r.name} className="py-2 pr-4">{r.name}</th>
                      ))}
                      <th className="py-2">Optimal Strategy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {sensitivityRows.map((row) => (
                      <tr key={row.deltaPit} className={row.deltaPit === 0 ? 'bg-white/[0.03]' : ''}>
                        <td className="py-2 pr-4 font-mono text-[#CBD5E1]">
                          {row.effectivePit.toFixed(1)}s ({row.deltaPit >= 0 ? `+${row.deltaPit}s` : `${row.deltaPit}s`})
                        </td>
                        {row.totals.map((t) => (
                          <td
                            key={t.name}
                            className={`py-2 pr-4 font-mono tabular-nums ${
                              t.name === row.winner ? 'text-emerald-300 font-semibold' : 'text-[#CBD5E1]'
                            }`}
                          >
                            {formatRaceTime(t.total)}
                          </td>
                        ))}
                        <td className="py-2 font-mono font-semibold text-white">{row.winner}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <EngineeringInsights
            title="Strategy Cost & Sensitivity Insights"
            subtitle="Deterministic objective breakdown, pit-stop crossover point, and explicit simulation bounds"
            sourceLabel="SIMULATION ONLY"
            insights={strategyInsights}
          />
        </>
      )}
    </div>
  );
}
