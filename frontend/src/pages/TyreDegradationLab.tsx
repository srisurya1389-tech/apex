import { AlertTriangle, BookOpen, Filter, Save } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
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
import { useToast } from '../components/Toast';
import { fitQuadraticPolynomial } from '../utils/engineeringMath';
import type { DegradationAnalysis, LapRecord } from '../types';

const STINT_COLORS = [
  CHART_COLORS.crimson,
  CHART_COLORS.cyan,
  CHART_COLORS.emerald,
  CHART_COLORS.amber,
  CHART_COLORS.violet,
];

interface TyreDegradationLabContext {
  sourceMode: 'simulated' | 'fastf1';
  season: number;
  event: string;
  driver: string;
  compound: string;
  stint: string | number;
  excludeOutliers: boolean;
  onToggleExcludeOutliers: (next: boolean) => void;
  degradation: DegradationAnalysis | null;
  laps: LapRecord[];
  loading: boolean;
  error: string;
  onFallbackToSimulated: () => void;
  refetchReports: () => Promise<void>;
}

export function TyreDegradationLab() {
  const {
    sourceMode,
    season,
    event,
    driver,
    compound,
    stint,
    excludeOutliers,
    onToggleExcludeOutliers,
    degradation,
    loading,
    error,
    onFallbackToSimulated,
    refetchReports,
  } = useOutletContext<TyreDegradationLabContext>();

  const { notify } = useToast();
  const [residualModel, setResidualModel] = useState<'linear' | 'advanced'>('linear');
  const [showOutliersOnly, setShowOutliersOnly] = useState(false);
  const [showPolyFit, setShowPolyFit] = useState(true);

  const polyFit = useMemo(() => {
    const clean = (degradation?.series || []).filter((s) => !s.is_outlier);
    if (clean.length < 5) return null;
    return fitQuadraticPolynomial(
      clean.map((s) => s.tyre_age),
      clean.map((s) => s.measured_lap_time)
    );
  }, [degradation]);

  const sortedByAge = useMemo(() => {
    const pts = [...(degradation?.series || [])];
    pts.sort((a, b) => a.tyre_age - b.tyre_age || a.lap - b.lap);
    return pts.map((p) => ({
      ...p,
      bandRange: [p.linear_band_low, p.linear_band_high] as [number, number],
      poly_pred: polyFit ? polyFit.predict(p.tyre_age) : null,
    }));
  }, [degradation, polyFit]);

  // Compound comparison series across tyre age (measured vs model-estimated curves)
  const compoundComparison = useMemo(() => {
    const series = degradation?.series || [];
    const maxAge = series.length ? Math.max(...series.map((s) => s.tyre_age)) : 0;
    const comps = Object.keys(degradation?.per_compound_linear || {});
    if (!maxAge || !comps.length) return [];
    const rows: Array<Record<string, number | null>> = [];
    for (let age = 1; age <= maxAge; age++) {
      const row: Record<string, number | null> = { tyre_age: age };
      for (const comp of comps) {
        const fit = degradation!.per_compound_linear[comp];
        row[`${comp}_est`] = Number((fit.T0 + fit.k * age).toFixed(3));
        const obs = series.filter((s) => s.compound === comp && s.tyre_age === age);
        row[`${comp}_meas`] = obs.length
          ? Number((obs.reduce((a, b) => a + b.measured_lap_time, 0) / obs.length).toFixed(3))
          : null;
      }
      rows.push(row);
    }
    return rows;
  }, [degradation]);

  // Stint comparison series across tyre age
  const stintComparison = useMemo(() => {
    const series = degradation?.series || [];
    const stintIds = Array.from(new Set(series.map((s) => s.stint))).sort((a, b) => a - b);
    const maxAge = series.length ? Math.max(...series.map((s) => s.tyre_age)) : 0;
    if (!maxAge || !stintIds.length) return { stintIds: [], rows: [] };
    const rows: Array<Record<string, number | null>> = [];
    for (let age = 1; age <= maxAge; age++) {
      const row: Record<string, number | null> = { tyre_age: age };
      for (const sid of stintIds) {
        const match = series.find((s) => s.stint === sid && s.tyre_age === age);
        row[`stint_${sid}`] = match ? match.measured_lap_time : null;
      }
      rows.push(row);
    }
    return { stintIds, rows };
  }, [degradation]);

  const residualsData = useMemo(() => {
    return (degradation?.series || []).map((p) => ({
      lap: p.lap,
      tyre_age: p.tyre_age,
      compound: p.compound,
      stint: p.stint,
      residual: residualModel === 'linear' ? p.residual_linear : p.residual_advanced,
      measured: p.measured_lap_time,
      predicted: residualModel === 'linear' ? p.linear_pred : p.advanced_pred,
    }));
  }, [degradation, residualModel]);

  const lapTableRows = useMemo(() => {
    const rows = degradation?.laps_table || [];
    return showOutliersOnly ? rows.filter((r) => r.is_outlier) : rows;
  }, [degradation, showOutliersOnly]);

  const degInsights = useMemo<EngineeringInsightItem[]>(() => {
    if (!degradation) return [];
    const lin = degradation.overall_linear;
    const adv = degradation.advanced;
    const resList = residualsData.map((r) => r.residual);
    const rmse = resList.length ? Math.sqrt(resList.reduce((a, b) => a + b * b, 0) / resList.length) : null;
    const comps = Object.entries(degradation.per_compound_linear || {});
    const bestDurability = comps.length ? comps.slice().sort((a, b) => a[1].k - b[1].k)[0] : null;
    const horizon = lin && lin.k > 0.005 ? Math.round(1.0 / lin.k) : null;

    return [
      {
        id: 'deg-linear-svd',
        title: 'Primary Linear Wear Slope',
        result: lin ? `${lin.k >= 0 ? '+' : ''}${lin.k.toFixed(4)}s/lap` : 'Insufficient n',
        meaning: lin
          ? `Baseline tyre pace T0 = ${lin.T0.toFixed(3)}s shifts by ${(lin.k * 10).toFixed(2)}s every 10 laps (R² = ${lin.r2.toFixed(3)}).`
          : 'At least 2 clean observations are required for linear regression.',
        interpretation:
          horizon !== null
            ? `At this degradation slope, pace crosses a +1.00s cliff threshold around ~${horizon} laps on rubber.`
            : 'Apparent linear slope is flat or negative because fuel burn outweighs tyre wear.',
        model: 'SVD OLS: T(L) = T0 + kL solved via thin Singular Value Decomposition X = UΣVᵀ.',
        assumptions: `${degradation.n_used}/${degradation.n_laps} laps retained (${excludeOutliers ? 'pit/SC/MAD outliers excluded' : 'all laps included'}).`,
        uncertainty: lin ? `k ± ${(lin.k_se ?? 0).toFixed(4)} s/lap · Adj. R² = ${(lin.r2_adj ?? lin.r2).toFixed(3)}.` : undefined,
        tone: 'red',
      },
      {
        id: 'deg-poly-curvature',
        title: 'Non-Linear & Multivariate Curvature',
        result: polyFit
          ? `c₂ = ${polyFit.c2 >= 0 ? '+' : ''}${polyFit.c2.toFixed(4)} (R² ${polyFit.r2.toFixed(3)})`
          : !adv.insufficient_samples
            ? `Multi R² ${adv.r2.toFixed(3)}`
            : 'n < 5 laps',
        meaning: polyFit
          ? `Quadratic polynomial T(L) = c0 + c1L + c2L² ${polyFit.c2 > 0.001 ? 'captures accelerating late-stint wear' : 'tracks near-linear degradation'}.`
          : 'Multivariate model controls simultaneously for L, L², fuel proxy F, and track temperature W.',
        interpretation:
          bestDurability
            ? `${bestDurability[0]} shows the lowest wear gradient (${bestDurability[1].k >= 0 ? '+' : ''}${bestDurability[1].k.toFixed(4)}s/lap) for longer stint life.`
            : adv.warning,
        model: 'Centered quadratic polynomial fit (3×3 Gaussian elimination) & 5-parameter thin-SVD multivariate OLS.',
        assumptions: adv.warning,
        uncertainty: !adv.insufficient_samples && adv.sigma != null ? `Residual σ = ${adv.sigma.toFixed(3)}s · Adj. R² = ${(adv.r2_adj ?? adv.r2).toFixed(3)}.` : undefined,
        tone: 'cyan',
      },
      {
        id: 'deg-residual-ci',
        title: 'Residual & Prediction Band Accuracy',
        result: rmse !== null ? `RMSE ${rmse.toFixed(3)}s` : 'Unavailable',
        meaning:
          rmse !== null
            ? `Measured-minus-predicted scatter stays within ±${rmse.toFixed(3)}s RMS across plotted observations.`
            : 'Load clean laps to inspect prediction residual variance.',
        interpretation:
          '95% Student-t bands widen at higher tyre ages because leverage h(L) grows quadratically away from sample mean age.',
        model: 'Finite-sample 95% Student-t prediction interval ŷ ± t(0.975, n−p)·σ̂·√(1 + xᵀ(XᵀX)⁺x).',
        assumptions: 'Assumes approximate zero-mean homoscedastic errors after MAD outlier removal.',
        uncertainty: `Active residual view: ${residualModel === 'linear' ? 'Linear (T0 + kL)' : 'Multivariate'}.`,
        tone: 'emerald',
      },
    ];
  }, [degradation, residualsData, polyFit, excludeOutliers, residualModel]);

  if (error) {
    return (
      <ErrorState
        message={error}
        onFallbackToSimulated={sourceMode === 'fastf1' ? onFallbackToSimulated : undefined}
      />
    );
  }

  const handleSave = async () => {
    if (!degradation) return;
    try {
      await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `${driver} Degradation (${season} ${event})`,
          kind: 'degradation',
          source: degradation.source === 'simulated' ? 'simulated' : 'fastf1',
          driver,
          event,
          season,
          payload: {
            n_laps: degradation.n_laps,
            n_used: degradation.n_used,
            n_outliers: degradation.n_outliers,
            exclude_outliers: degradation.exclude_outliers,
            per_compound_linear: degradation.per_compound_linear,
            advanced_r2: degradation.advanced.r2,
          },
        }),
      });
      await refetchReports();
      notify('Degradation snapshot saved to Reports.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save snapshot', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Outlier Exclusion Toggle */}
      <SectionHeader
        eyebrow="PIT WALL · THIN-SVD REGRESSION & FORECASTING"
        title="Tyre Degradation Lab"
        badge={
          <span className="rounded-md border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 text-[10.5px] font-mono font-semibold text-cyan-300">
            MEASURED vs MODEL-ESTIMATED
          </span>
        }
        subtitle={`Source: ${degradation?.fallback ? 'Simulated Fallback' : degradation?.source === 'simulated' ? 'Simulated' : 'Real (FastF1)'} · Filter: ${compound} / Stint ${stint} · ${degradation ? `${degradation.n_used} / ${degradation.n_laps} laps used (${degradation.n_outliers ?? 0} outliers flagged)` : 'Loading...'
          }`}
        actions={
          <>
            <label className="pitwall-subcard inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs text-[#E2E8F0] cursor-pointer select-none hover:border-white/[0.16] transition-colors">
              <input
                type="checkbox"
                checked={excludeOutliers}
                onChange={(e) => onToggleExcludeOutliers(e.target.checked)}
                className="accent-[#E10600] h-3.5 w-3.5"
              />
              <Filter className="h-3.5 w-3.5 text-[#E10600]" />
              <span>Exclude pit, SC &amp; traffic outliers</span>
            </label>

            <button
              type="button"
              onClick={handleSave}
              disabled={!degradation || degradation.n_laps === 0}
              className="pitwall-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Snapshot</span>
            </button>
          </>
        }
      />

      {!loading && degradation && (degradation.n_laps === 0 || degradation.empty_filter) ? (
        <EmptyState
          title="No Laps Match the Selected Filters"
          description={`No observations found for compound '${compound}'${stint !== 'ALL' ? ` and Stint ${stint}` : ''}. Choose 'All' in the top bar filters to view degradation fits.`}
        />
      ) : (
        <>

          {/* Chart 1: Lap Time vs Tyre Age with Trend Line & Prediction Band */}
          <ChartCard
            title="Lap Time vs Tyre Age — Trend Line & 95% Prediction Band"
            subtitle="Measured lap times vs Linear OLS (T = T0 + kL), Quadratic Polynomial (L²), and 95% Student-t prediction band"
            loading={loading}
            empty={!loading && sortedByAge.length === 0}
            action={
              polyFit && (
                <button
                  type="button"
                  onClick={() => setShowPolyFit((p) => !p)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-mono transition-colors ${showPolyFit
                      ? 'border-amber-400/60 bg-amber-500/15 text-amber-200 font-semibold'
                      : 'border-white/10 bg-[#151E2A] text-[#9BA5B4] hover:text-white'
                    }`}
                >
                  Poly L² Fit: {showPolyFit ? `ON (R² ${polyFit.r2.toFixed(2)})` : 'OFF'}
                </button>
              )
            }
          >
            <ResponsiveContainer width="100%" height={300}>
              <ComposedChart data={sortedByAge} margin={{ top: 10, right: 18, left: 6, bottom: 16 }}>
                <CartesianGrid {...CHART_GRID_PROPS} />
                <XAxis
                  dataKey="tyre_age"
                  stroke={CHART_COLORS.axis}
                  tick={CHART_AXIS_TICK}
                  label={{ value: 'Tyre Age L (laps)', position: 'insideBottom', offset: -8, fill: CHART_COLORS.tick, fontSize: 11.5 }}
                />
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
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload;
                    return (
                      <div className="rounded-xl border border-white/[0.12] bg-[#101722]/95 backdrop-blur p-2.5 text-xs space-y-1 shadow-2xl">
                        <div className="font-semibold text-white">
                          Lap {d.lap} · Age {d.tyre_age} · {d.compound} (Stint {d.stint})
                        </div>
                        <div className="font-mono text-[#E10600] font-semibold">Measured: {d.measured_lap_time.toFixed(3)}s</div>
                        <div className="font-mono text-cyan-400">Model-Estimated (Linear): {d.linear_pred.toFixed(3)}s</div>
                        <div className="font-mono text-[#9BA5B4]">
                          95% Band: [{d.linear_band_low.toFixed(2)}s, {d.linear_band_high.toFixed(2)}s]
                        </div>
                        {d.is_outlier && <div className="text-amber-300 font-medium">Outlier: {d.outlier_reason}</div>}
                      </div>
                    );
                  }}
                />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="bandRange"
                  stroke="none"
                  fill={CHART_COLORS.cyan}
                  fillOpacity={0.14}
                  name="Model-Estimated 95% Prediction Band"
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="linear_pred"
                  stroke={CHART_COLORS.cyan}
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                  name="Model-Estimated Trend (T = T0 + kL)"
                  isAnimationActive={false}
                />
                {showPolyFit && polyFit && (
                  <Line
                    type="monotone"
                    dataKey="poly_pred"
                    stroke={CHART_COLORS.amber}
                    strokeWidth={2}
                    strokeDasharray="2 3"
                    dot={false}
                    name="Model-Estimated Polynomial (c0 + c1L + c2L²)"
                    isAnimationActive={false}
                  />
                )}
                <Line
                  type="monotone"
                  dataKey="measured_lap_time"
                  stroke={CHART_COLORS.crimson}
                  strokeWidth={1.8}
                  dot={{ r: 2.5, fill: CHART_COLORS.crimson, strokeWidth: 0 }}
                  name="Measured Lap Time (s)"
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Chart 2 & Chart 3: Compound Comparison & Stint Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            <ChartCard
              className="h-full flex flex-col justify-between"
              title="Compound Comparison"
              subtitle="Measured compound pace (dots) vs Model-Estimated linear trend lines"
              loading={loading}
              empty={!loading && compoundComparison.length === 0}
            >
              <ResponsiveContainer width="100%" height={270}>
                <LineChart data={compoundComparison} margin={{ top: 8, right: 16, left: 4, bottom: 16 }}>
                  <CartesianGrid {...CHART_GRID_PROPS} />
                  <XAxis
                    dataKey="tyre_age"
                    stroke={CHART_COLORS.axis}
                    tick={CHART_AXIS_TICK}
                    label={{ value: 'Tyre Age L (laps)', position: 'insideBottom', offset: -8, fill: CHART_COLORS.tick, fontSize: 11 }}
                  />
                  <YAxis domain={['auto', 'auto']} stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} tickFormatter={(v: number) => `${v.toFixed(1)}s`} />
                  <Tooltip
                    isAnimationActive={false}
                    wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
                    contentStyle={CHART_TOOLTIP_STYLE}
                  />
                  <Legend />
                  {Object.keys(degradation?.per_compound_linear || {}).map((comp) => (
                    <Line
                      key={`${comp}_est`}
                      type="monotone"
                      dataKey={`${comp}_est`}
                      stroke={COMPOUND_COLORS[comp] || CHART_COLORS.cyan}
                      strokeWidth={2}
                      dot={false}
                      name={`${comp} (Model-Estimated)`}
                      isAnimationActive={false}
                    />
                  ))}
                  {Object.keys(degradation?.per_compound_linear || {}).map((comp) => (
                    <Line
                      key={`${comp}_meas`}
                      type="monotone"
                      dataKey={`${comp}_meas`}
                      stroke="none"
                      dot={{ r: 2.5, fill: COMPOUND_COLORS[comp] || CHART_COLORS.cyan, strokeWidth: 0 }}
                      name={`${comp} (Measured)`}
                      isAnimationActive={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              className="h-full flex flex-col justify-between"
              title="Stint Comparison"
              subtitle="Measured lap times per stint across tyre age"
              loading={loading}
              empty={!loading && stintComparison.rows.length === 0}
            >
              <ResponsiveContainer width="100%" height={270}>
                <LineChart data={stintComparison.rows} margin={{ top: 8, right: 16, left: 4, bottom: 16 }}>
                  <CartesianGrid {...CHART_GRID_PROPS} />
                  <XAxis
                    dataKey="tyre_age"
                    stroke={CHART_COLORS.axis}
                    tick={CHART_AXIS_TICK}
                    label={{ value: 'Tyre Age L (laps)', position: 'insideBottom', offset: -8, fill: CHART_COLORS.tick, fontSize: 11 }}
                  />
                  <YAxis domain={['auto', 'auto']} stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} tickFormatter={(v: number) => `${v.toFixed(1)}s`} />
                  <Tooltip
                    isAnimationActive={false}
                    wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
                    contentStyle={CHART_TOOLTIP_STYLE}
                  />
                  <Legend />
                  {stintComparison.stintIds.map((sid, idx) => {
                    const stMeta = degradation?.per_stint_linear?.find((x) => x.stint === sid);
                    return (
                      <Line
                        key={sid}
                        type="monotone"
                        dataKey={`stint_${sid}`}
                        stroke={STINT_COLORS[idx % STINT_COLORS.length]}
                        strokeWidth={2}
                        dot={{ r: 2.5, strokeWidth: 0 }}
                        connectNulls
                        name={`Stint ${sid}${stMeta ? ` (${stMeta.compound})` : ''} — Measured`}
                        isAnimationActive={false}
                      />
                    );
                  })}
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          {/* Both Models: Linear (T = T0 + kL) & Multivariate Quadratic (T = b0 + b1L + b2L² + b3F + b4W) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            {/* Linear Model Table */}
            <div className="telemetry-panel rounded-xl p-4 sm:p-5 h-full flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="font-display text-sm font-semibold text-white">Model 1: Linear (T = T0 + kL)</h2>
                  <p className="text-[11px] text-[#9BA5B4]">Model-Estimated OLS coefficients ± Standard Error &amp; R²</p>
                </div>
                {degradation?.overall_linear && (
                  <span className="pitwall-subcard rounded-md px-2 py-0.5 text-[11px] font-mono text-[#E2E8F0]">
                    R² = {degradation.overall_linear.r2.toFixed(3)}
                    {degradation.overall_linear.r2_adj != null ? ` · Adj. R² = ${degradation.overall_linear.r2_adj.toFixed(3)}` : ''}
                  </span>
                )}
              </div>

              {loading || !degradation ? (
                <LoadingSkeleton variant="table" rows={4} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-white/10 text-[#9BA5B4]">
                      <tr>
                        <th className="py-2 pr-3 font-semibold">Scope</th>
                        <th className="py-2 pr-3 font-semibold">T0 ± SE (Est.)</th>
                        <th className="py-2 pr-3 font-semibold">k ± SE (Est. s/lap)</th>
                        <th className="py-2 pr-3 font-semibold">R²</th>
                        <th className="py-2 font-semibold">n</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {degradation.overall_linear && (
                        <tr className="bg-white/[0.02]">
                          <td className="py-2 pr-3 font-mono font-semibold text-cyan-300">OVERALL</td>
                          <td className="py-2 pr-3 tabular-nums">
                            {degradation.overall_linear.T0.toFixed(3)} ± {(degradation.overall_linear.T0_se ?? 0).toFixed(3)}s
                          </td>
                          <td className="py-2 pr-3 tabular-nums">
                            {degradation.overall_linear.k >= 0 ? '+' : ''}
                            {degradation.overall_linear.k.toFixed(4)} ± {(degradation.overall_linear.k_se ?? 0).toFixed(4)}
                          </td>
                          <td className="py-2 pr-3 tabular-nums">{degradation.overall_linear.r2.toFixed(3)}</td>
                          <td className="py-2 tabular-nums">{degradation.overall_linear.n}</td>
                        </tr>
                      )}
                      {Object.entries(degradation.per_compound_linear).map(([comp, fit]) => (
                        <tr key={comp}>
                          <td className="py-2 pr-3 font-semibold" style={{ color: COMPOUND_COLORS[comp] || '#fff' }}>
                            {comp}
                          </td>
                          <td className="py-2 pr-3 tabular-nums">
                            {fit.T0.toFixed(3)} ± {(fit.T0_se ?? 0).toFixed(3)}s
                          </td>
                          <td className="py-2 pr-3 tabular-nums">
                            {fit.k >= 0 ? '+' : ''}
                            {fit.k.toFixed(4)} ± {(fit.k_se ?? 0).toFixed(4)}
                          </td>
                          <td className="py-2 pr-3 tabular-nums">{fit.r2.toFixed(3)}</td>
                          <td className="py-2 tabular-nums">{fit.n ?? '—'}</td>
                        </tr>
                      ))}
                      {!degradation.overall_linear && Object.keys(degradation.per_compound_linear).length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-3 text-[#9BA5B4]">
                            Insufficient clean observations for linear regression (need at least 2 laps).
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                  <p className="mt-3 text-[11.5px] text-[#9BA5B4]">{degradation.note}</p>
                </div>
              )}
            </div>

            {/* Multivariate Quadratic Model Table */}
            <div className="telemetry-panel rounded-xl p-4 sm:p-5 h-full flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="font-display text-sm font-semibold text-white">Model 2: Multivariate (T = b0 + b1L + b2L² + b3F + b4W)</h2>
                  <p className="text-[11px] text-[#9BA5B4]">Model-Estimated coefficients, Standard Errors &amp; Collinearity check</p>
                </div>
                {degradation && (
                  <span className="pitwall-subcard rounded-md px-2 py-0.5 text-[11px] font-mono text-[#E2E8F0]">
                    {degradation.advanced.insufficient_samples
                      ? 'Insufficient samples (n ≤ 5)'
                      : `R² = ${degradation.advanced.r2.toFixed(3)}${degradation.advanced.r2_adj != null ? ` · Adj. ${degradation.advanced.r2_adj.toFixed(3)}` : ''} · σ = ${(degradation.advanced.sigma ?? 0).toFixed(3)}s`}
                  </span>
                )}
              </div>

              {loading || !degradation ? (
                <LoadingSkeleton variant="table" rows={5} />
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-white/10 text-[#9BA5B4]">
                        <tr>
                          <th className="py-2 pr-3 font-semibold">Term</th>
                          <th className="py-2 pr-3 font-semibold">Estimate (Model-Est.)</th>
                          <th className="py-2 pr-3 font-semibold">Std. Error</th>
                          <th className="py-2 font-semibold">|t|-stat</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {Object.keys(degradation.advanced.coef).length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-3 text-[#9BA5B4]">
                              Multivariate coefficients unavailable — at least 6 clean observations are required.
                            </td>
                          </tr>
                        ) : (
                          Object.entries(degradation.advanced.coef).map(([term, val]) => {
                            const se = degradation.advanced.se?.[term] ?? 0;
                            const tStat = se > 1e-12 ? Math.abs(val / se) : 0;
                            return (
                              <tr key={term}>
                                <td className="py-2 pr-3 text-[#CBD5E1] font-mono">{term}</td>
                                <td className="py-2 pr-3 font-mono tabular-nums text-white">{val.toFixed(5)}</td>
                                <td className="py-2 pr-3 font-mono tabular-nums text-[#9BA5B4]">± {se.toFixed(5)}</td>
                                <td className="py-2 font-mono tabular-nums text-[#CBD5E1]">{tStat.toFixed(2)}</td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-3 rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-[11.5px] text-amber-200 flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>{degradation.advanced.warning}</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Forward Tyre-Age OLS Projection (+5 Laps, Model-Estimated) */}
          {degradation?.compound_forecasts && Object.keys(degradation.compound_forecasts).length > 0 && (
            <div className="telemetry-panel rounded-xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-semibold text-white">
                    Tyre Life Horizon &amp; Forward Forecast (+5 Laps Beyond Observed Stint)
                  </h2>
                  <p className="text-[11px] text-[#9BA5B4]">
                    Model-Estimated extrapolation T = T0 + kL with widening 95% Student-t prediction intervals
                  </p>
                </div>
                <span className="rounded-md border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 text-[10.5px] font-mono font-semibold text-cyan-300">
                  MODEL-ESTIMATED EXTRAPOLATION
                </span>
              </div>

              {/* Tyre Life & Pace-Loss Horizon Summary per Compound */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {Object.entries(degradation.per_compound_linear).map(([comp, fit]) => {
                  const obsAges = (degradation.series || [])
                    .filter((s) => s.compound === comp)
                    .map((s) => s.tyre_age);
                  const maxObsAge = obsAges.length ? Math.max(...obsAges) : null;
                  const horizon1s = fit.k > 0.005 ? Math.round(1.0 / fit.k) : null;
                  return (
                    <div key={`life-${comp}`} className="pitwall-subcard rounded-lg p-3 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold" style={{ color: COMPOUND_COLORS[comp] || '#F2F4F7' }}>
                          {comp} Tyre Life
                        </span>
                        <span className="font-mono text-[10.5px] text-[#9BA5B4]">R² {fit.r2.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-[11px]">
                        <span className="text-[#9BA5B4]">Pace loss / 10 laps:</span>
                        <span className="font-mono text-[#F2F4F7]">
                          {fit.k >= 0 ? '+' : ''}
                          {(fit.k * 10).toFixed(2)}s
                        </span>
                      </div>
                      <div className="flex justify-between text-[11px]">
                        <span className="text-[#9BA5B4]">Observed max age:</span>
                        <span className="font-mono text-[#F2F4F7]">{maxObsAge !== null ? `${maxObsAge} laps` : 'Unavailable'}</span>
                      </div>
                      <div className="flex justify-between text-[11px]">
                        <span className="text-[#9BA5B4]">Est. +1.0s loss horizon:</span>
                        <span className="font-mono text-cyan-300">
                          {horizon1s !== null ? `~${horizon1s} laps` : 'Flat / Negative k'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {Object.entries(degradation.compound_forecasts).map(([comp, rows]) => (
                  <div key={comp} className="pitwall-subcard rounded-lg p-3">
                    <div className="text-xs font-mono font-semibold mb-2" style={{ color: COMPOUND_COLORS[comp] || '#fff' }}>
                      {comp} Compound (+5 Laps)
                    </div>
                    <table className="w-full text-left text-[11px]">
                      <thead className="border-b border-white/10 text-[#9BA5B4]">
                        <tr>
                          <th className="py-1 pr-2">Age L*</th>
                          <th className="py-1 pr-2">Pred (s)</th>
                          <th className="py-1">95% Student-t Band</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {rows.map((r) => (
                          <tr key={r.tyre_age}>
                            <td className="py-1 pr-2 font-mono text-[#CBD5E1]">{r.tyre_age}</td>
                            <td className="py-1 pr-2 font-mono text-white">{r.predicted_lap_time.toFixed(3)}s</td>
                            <td className="py-1 font-mono text-[#9BA5B4]">
                              [{r.band_low.toFixed(2)}, {r.band_high.toFixed(2)}]
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Residual Plot & Model Assumptions Panel */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-7 flex flex-col">
              <ChartCard
                className="h-full flex flex-col justify-between"
                title="Residual Plot (Measured − Model-Estimated)"
                subtitle={
                  residualModel === 'advanced' && degradation?.advanced.insufficient_samples
                    ? 'Multivariate fit unavailable (n ≤ 5) — showing residuals vs sample mean'
                    : 'Inspect zero-mean scatter to spot unmodelled stint shifts or remaining outliers'
                }
                loading={loading}
                empty={!loading && residualsData.length === 0}
                action={
                  <div className="inline-flex rounded-lg border border-white/10 bg-[#101722] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setResidualModel('linear')}
                      className={`rounded-md px-2.5 py-1 font-medium transition-colors ${residualModel === 'linear' ? 'bg-[#E10600]/18 text-white border border-[#E10600]/45' : 'text-[#9BA5B4] border border-transparent hover:text-white'
                        }`}
                    >
                      Linear (T0 + kL)
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(degradation?.advanced.insufficient_samples)}
                      title={degradation?.advanced.insufficient_samples ? 'Requires at least 6 clean laps' : undefined}
                      onClick={() => setResidualModel('advanced')}
                      className={`rounded-md px-2.5 py-1 font-medium disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${residualModel === 'advanced' ? 'bg-[#E10600]/18 text-white border border-[#E10600]/45' : 'text-[#9BA5B4] border border-transparent hover:text-white'
                        }`}
                    >
                      Multivariate
                    </button>
                  </div>
                }
              >
                <ResponsiveContainer width="100%" height={295}>
                  <ScatterChart margin={{ top: 10, right: 16, left: 4, bottom: 14 }}>
                    <CartesianGrid {...CHART_GRID_PROPS} />
                    <XAxis type="number" dataKey="lap" name="Lap" stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} />
                    <YAxis
                      type="number"
                      dataKey="residual"
                      name="Residual (s)"
                      stroke={CHART_COLORS.axis}
                      tick={CHART_AXIS_TICK}
                      tickFormatter={(v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}s`}
                    />
                    <ZAxis range={[60, 60]} />
                    <ReferenceLine y={0} stroke={CHART_COLORS.cyan} strokeDasharray="4 4" />
                    <Tooltip
                      isAnimationActive={false}
                      wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const p = payload[0].payload;
                        return (
                          <div className="rounded-xl border border-white/[0.12] bg-[#101722]/95 backdrop-blur p-2.5 text-xs space-y-0.5 shadow-2xl">
                            <div className="font-semibold text-white">Lap {p.lap} ({p.compound} · Stint {p.stint})</div>
                            <div className="font-mono text-[#CBD5E1]">Measured: {p.measured.toFixed(3)}s</div>
                            <div className="font-mono text-cyan-400">Model-Estimated: {p.predicted.toFixed(3)}s</div>
                            <div className="font-mono text-[#E10600] font-semibold">
                              Residual: {p.residual >= 0 ? '+' : ''}{p.residual.toFixed(3)}s
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Scatter data={residualsData} fill={CHART_COLORS.crimson} name="Residual (Measured - Estimated)" />
                  </ScatterChart>
                </ResponsiveContainer>
                {residualsData.length > 0 && (() => {
                  const n = residualsData.length;
                  const sumSq = residualsData.reduce((acc, r) => acc + r.residual * r.residual, 0);
                  const sumAbs = residualsData.reduce((acc, r) => acc + Math.abs(r.residual), 0);
                  const maxAbs = Math.max(...residualsData.map((r) => Math.abs(r.residual)));
                  const meanBias = residualsData.reduce((acc, r) => acc + r.residual, 0) / n;
                  const rmse = Math.sqrt(sumSq / n);
                  const mae = sumAbs / n;
                  return (
                    <div className="mt-3 pt-3 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
                      <div className="pitwall-subcard rounded-lg px-2.5 py-2 flex items-center justify-between gap-1">
                        <span className="text-[#9BA5B4]">RMSE</span>
                        <span className="text-white font-semibold tabular-nums">{rmse.toFixed(3)}s</span>
                      </div>
                      <div className="pitwall-subcard rounded-lg px-2.5 py-2 flex items-center justify-between gap-1">
                        <span className="text-[#9BA5B4]">MAE</span>
                        <span className="text-white font-semibold tabular-nums">{mae.toFixed(3)}s</span>
                      </div>
                      <div className="pitwall-subcard rounded-lg px-2.5 py-2 flex items-center justify-between gap-1">
                        <span className="text-[#9BA5B4]">MAX |e|</span>
                        <span className="text-[#E10600] font-semibold tabular-nums">{maxAbs.toFixed(3)}s</span>
                      </div>
                      <div className="pitwall-subcard rounded-lg px-2.5 py-2 flex items-center justify-between gap-1">
                        <span className="text-[#9BA5B4]">MEAN ē (n={n})</span>
                        <span className="text-cyan-300 font-semibold tabular-nums">
                          {meanBias >= 0 ? '+' : ''}
                          {meanBias.toFixed(3)}s
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </ChartCard>
            </div>

            {/* Plain-English Model Assumptions Panel */}
            <section className="lg:col-span-5 telemetry-panel rounded-xl p-4 sm:p-5 h-full flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <BookOpen className="h-4 w-4 text-cyan-400" />
                  <h2 className="font-display text-sm font-semibold text-white">Model Assumptions (Plain English)</h2>
                </div>
                <ul className="space-y-2.5 text-xs text-[#CBD5E1] leading-relaxed">
                  {(degradation?.assumptions || []).map((item, idx) => (
                    <li key={idx} className="pitwall-subcard rounded-lg px-3 py-2">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>

          {/* Lap Table: Lap, Tyre Age, Lap Time, Compound, Stint */}
          <div className="telemetry-panel rounded-xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div>
                <h2 className="font-display text-sm font-semibold text-white">Measured Lap Data &amp; Outlier Status</h2>
                <p className="text-xs text-[#9BA5B4]">
                  Lap, tyre age, measured lap time, compound, stint, and outlier classification
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showOutliersOnly}
                  onChange={(e) => setShowOutliersOnly(e.target.checked)}
                  className="accent-[#E10600]"
                />
                <span>Show flagged outliers only ({degradation?.n_outliers ?? 0})</span>
              </label>
            </div>

            {loading || !degradation ? (
              <LoadingSkeleton variant="table" rows={6} />
            ) : (
              <div className="overflow-x-auto max-h-96 overflow-y-auto rounded-lg border border-white/10">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-[#151E2A] border-b border-white/10 text-[#9BA5B4]">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Lap</th>
                      <th className="py-2.5 pr-4 font-semibold">Tyre Age</th>
                      <th className="py-2.5 pr-4 font-semibold">Lap Time (Measured)</th>
                      <th className="py-2.5 pr-4 font-semibold">Compound</th>
                      <th className="py-2.5 pr-4 font-semibold">Stint</th>
                      <th className="py-2.5 pr-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {lapTableRows.map((row) => (
                      <tr key={row.lap} className={`hover:bg-white/[0.025] transition-colors ${row.is_outlier ? 'bg-[#E10600]/[0.06]' : ''}`}>
                        <td className="py-2 px-3 font-mono tabular-nums text-[#CBD5E1]">{row.lap}</td>
                        <td className="py-2 pr-4 font-mono tabular-nums text-[#CBD5E1]">{row.tyre_age}</td>
                        <td className="py-2 pr-4 font-mono tabular-nums font-medium text-white">{row.lap_time.toFixed(3)}s</td>
                        <td className="py-2 pr-4 font-mono font-semibold" style={{ color: COMPOUND_COLORS[row.compound] || '#fff' }}>
                          {row.compound}
                        </td>
                        <td className="py-2 pr-4 font-mono tabular-nums text-[#CBD5E1]">Stint {row.stint}</td>
                        <td className="py-2 pr-3">
                          {row.is_outlier ? (
                            <span className="rounded border border-amber-400/40 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-200">
                              {excludeOutliers ? 'Excluded' : 'Included (Outlier)'}: {row.outlier_reason}
                            </span>
                          ) : (
                            <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-300">
                              Included
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <EngineeringInsights
            title="Degradation Modeling Insights"
            subtitle="Linear SVD OLS, polynomial curvature fitting, and Student-t residual uncertainty"
            sourceLabel={degradation?.fallback ? 'SIMULATED FALLBACK' : degradation?.source === 'fastf1' ? 'FASTF1' : 'SIMULATED'}
            insights={degInsights}
          />
        </>
      )}
    </div>
  );
}
