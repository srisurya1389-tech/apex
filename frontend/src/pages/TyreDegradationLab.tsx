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
import { ChartCard, EmptyState, LoadingSkeleton } from '../components/ui';
import { ErrorState } from '../components/StateCards';
import { useToast } from '../components/Toast';
import type { DegradationAnalysis, LapRecord } from '../types';

const COMPOUND_COLORS: Record<string, string> = {
  SOFT: '#e10600',
  MEDIUM: '#f59e0b',
  HARD: '#e5e7eb',
};

const STINT_COLORS = ['#e10600', '#38bdf8', '#22c55e', '#f59e0b', '#a855f7'];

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

  const sortedByAge = useMemo(() => {
    const pts = [...(degradation?.series || [])];
    pts.sort((a, b) => a.tyre_age - b.tyre_age || a.lap - b.lap);
    return pts.map((p) => ({
      ...p,
      bandRange: [p.linear_band_low, p.linear_band_high] as [number, number],
    }));
  }, [degradation]);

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
      <div className="telemetry-panel relative overflow-hidden rounded-xl p-4 sm:p-5">
        <div className="absolute inset-y-0 left-0 w-[3px] bg-[#e10600]" aria-hidden="true" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#e10600] font-semibold">
              PIT WALL · THIN-SVD REGRESSION &amp; FORECASTING
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">Tyre Degradation Lab</h1>
              <span className="rounded border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 text-[10.5px] font-mono font-semibold text-sky-300">
                MEASURED vs MODEL-ESTIMATED
              </span>
            </div>
            <p className="text-xs text-[#8b909c] mt-0.5">
              Source: {degradation?.fallback ? 'Simulated Fallback' : degradation?.source === 'simulated' ? 'Simulated' : 'Real (FastF1)'} ·{' '}
              Filter: {compound} / Stint {stint} ·{' '}
              {degradation ? `${degradation.n_used} / ${degradation.n_laps} laps used (${degradation.n_outliers ?? 0} outliers flagged)` : 'Loading...'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 rounded-lg border border-[#242938] bg-[#0d0f15] px-3 py-1.5 text-xs text-gray-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={excludeOutliers}
                onChange={(e) => onToggleExcludeOutliers(e.target.checked)}
                className="accent-[#e10600] h-3.5 w-3.5"
              />
              <Filter className="h-3.5 w-3.5 text-[#e10600]" />
              <span>Exclude pit, SC & traffic outliers</span>
            </label>

            <button
              type="button"
              onClick={handleSave}
              disabled={!degradation || degradation.n_laps === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#e10600] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#c50500] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Snapshot</span>
            </button>
          </div>
        </div>
      </div>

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
        subtitle="Measured lap times vs Model-Estimated linear trend (T = T0 + kL) and 95% Student-t prediction band"
        loading={loading}
        empty={!loading && sortedByAge.length === 0}
      >
        <ResponsiveContainer width="100%" height={300}>
          <ComposedChart data={sortedByAge} margin={{ top: 10, right: 18, left: 6, bottom: 16 }}>
            <CartesianGrid stroke="#1e222f" strokeDasharray="3 3" />
            <XAxis
              dataKey="tyre_age"
              stroke="#4b5162"
              tick={{ fill: '#8b909c', fontSize: 11.5 }}
              label={{ value: 'Tyre Age L (laps)', position: 'insideBottom', offset: -8, fill: '#8b909c', fontSize: 11.5 }}
            />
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
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload;
                return (
                  <div className="rounded-lg border border-[#2b303c] bg-[#0f1116] p-2.5 text-xs space-y-1 shadow-xl">
                    <div className="font-semibold text-white">
                      Lap {d.lap} · Age {d.tyre_age} · {d.compound} (Stint {d.stint})
                    </div>
                    <div className="text-[#e10600] font-semibold">Measured: {d.measured_lap_time.toFixed(3)}s</div>
                    <div className="text-sky-400">Model-Estimated (Linear): {d.linear_pred.toFixed(3)}s</div>
                    <div className="text-[#8b909c]">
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
              fill="#38bdf8"
              fillOpacity={0.14}
              name="Model-Estimated 95% Prediction Band"
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="linear_pred"
              stroke="#38bdf8"
              strokeWidth={2}
              strokeDasharray="5 4"
              dot={false}
              name="Model-Estimated Trend (T = T0 + kL)"
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="measured_lap_time"
              stroke="#e10600"
              strokeWidth={1.8}
              dot={{ r: 2.5, fill: '#e10600', strokeWidth: 0 }}
              name="Measured Lap Time (s)"
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Chart 2 & Chart 3: Compound Comparison & Stint Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard
          title="Compound Comparison"
          subtitle="Measured compound pace (dots) vs Model-Estimated linear trend lines"
          loading={loading}
          empty={!loading && compoundComparison.length === 0}
        >
          <ResponsiveContainer width="100%" height={270}>
            <LineChart data={compoundComparison} margin={{ top: 8, right: 16, left: 4, bottom: 16 }}>
              <CartesianGrid stroke="#1e222f" strokeDasharray="3 3" />
              <XAxis
                dataKey="tyre_age"
                stroke="#4b5162"
                tick={{ fill: '#8b909c', fontSize: 11.5 }}
                label={{ value: 'Tyre Age L (laps)', position: 'insideBottom', offset: -8, fill: '#8b909c', fontSize: 11 }}
              />
              <YAxis domain={['auto', 'auto']} stroke="#4b5162" tick={{ fill: '#8b909c', fontSize: 11.5 }} tickFormatter={(v: number) => `${v.toFixed(1)}s`} />
              <Tooltip
                isAnimationActive={false}
                wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
                contentStyle={{ background: '#0f1116', border: '1px solid #2b303c', borderRadius: 8, lineHeight: 1.45 }}
              />
              <Legend />
              {Object.keys(degradation?.per_compound_linear || {}).map((comp) => (
                <Line
                  key={`${comp}_est`}
                  type="monotone"
                  dataKey={`${comp}_est`}
                  stroke={COMPOUND_COLORS[comp] || '#38bdf8'}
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
                  dot={{ r: 2.5, fill: COMPOUND_COLORS[comp] || '#38bdf8', strokeWidth: 0 }}
                  name={`${comp} (Measured)`}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Stint Comparison"
          subtitle="Measured lap times per stint across tyre age"
          loading={loading}
          empty={!loading && stintComparison.rows.length === 0}
        >
          <ResponsiveContainer width="100%" height={270}>
            <LineChart data={stintComparison.rows} margin={{ top: 8, right: 16, left: 4, bottom: 16 }}>
              <CartesianGrid stroke="#1e222f" strokeDasharray="3 3" />
              <XAxis
                dataKey="tyre_age"
                stroke="#4b5162"
                tick={{ fill: '#8b909c', fontSize: 11.5 }}
                label={{ value: 'Tyre Age L (laps)', position: 'insideBottom', offset: -8, fill: '#8b909c', fontSize: 11 }}
              />
              <YAxis domain={['auto', 'auto']} stroke="#4b5162" tick={{ fill: '#8b909c', fontSize: 11.5 }} tickFormatter={(v: number) => `${v.toFixed(1)}s`} />
              <Tooltip
                isAnimationActive={false}
                wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
                contentStyle={{ background: '#0f1116', border: '1px solid #2b303c', borderRadius: 8, lineHeight: 1.45 }}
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
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Linear Model Table */}
        <div className="rounded-xl border border-[#1f2330] bg-[#11131a] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Model 1: Linear (T = T0 + kL)</h2>
              <p className="text-[11px] text-[#8b909c]">Model-Estimated OLS coefficients ± Standard Error & R²</p>
            </div>
            {degradation?.overall_linear && (
              <span className="rounded border border-[#282d3d] bg-[#0d0f15] px-2 py-0.5 text-[11px] text-gray-300">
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
                <thead className="border-b border-[#1f2330] text-[#8b909c]">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">Scope</th>
                    <th className="py-2 pr-3 font-semibold">T0 ± SE (Est.)</th>
                    <th className="py-2 pr-3 font-semibold">k ± SE (Est. s/lap)</th>
                    <th className="py-2 pr-3 font-semibold">R²</th>
                    <th className="py-2 font-semibold">n</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#191c26]">
                  {degradation.overall_linear && (
                    <tr className="bg-white/[0.02]">
                      <td className="py-2 pr-3 font-semibold text-sky-300">OVERALL</td>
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
                      <td colSpan={5} className="py-3 text-[#8b909c]">
                        Insufficient clean observations for linear regression (need at least 2 laps).
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              <p className="mt-3 text-[11.5px] text-[#8b909c]">{degradation.note}</p>
            </div>
          )}
        </div>

        {/* Multivariate Quadratic Model Table */}
        <div className="rounded-xl border border-[#1f2330] bg-[#11131a] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Model 2: Multivariate (T = b0 + b1L + b2L² + b3F + b4W)</h2>
              <p className="text-[11px] text-[#8b909c]">Model-Estimated coefficients, Standard Errors & Collinearity check</p>
            </div>
            {degradation && (
              <span className="rounded border border-[#282d3d] bg-[#0d0f15] px-2 py-0.5 text-[11px] text-gray-300">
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
                  <thead className="border-b border-[#1f2330] text-[#8b909c]">
                    <tr>
                      <th className="py-2 pr-3 font-semibold">Term</th>
                      <th className="py-2 pr-3 font-semibold">Estimate (Model-Est.)</th>
                      <th className="py-2 pr-3 font-semibold">Std. Error</th>
                      <th className="py-2 font-semibold">|t|-stat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#191c26]">
                    {Object.keys(degradation.advanced.coef).length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-3 text-[#8b909c]">
                          Multivariate coefficients unavailable — at least 6 clean observations are required.
                        </td>
                      </tr>
                    ) : (
                      Object.entries(degradation.advanced.coef).map(([term, val]) => {
                        const se = degradation.advanced.se?.[term] ?? 0;
                        const tStat = se > 1e-12 ? Math.abs(val / se) : 0;
                        return (
                          <tr key={term}>
                            <td className="py-2 pr-3 text-gray-300 font-mono">{term}</td>
                            <td className="py-2 pr-3 font-mono tabular-nums text-white">{val.toFixed(5)}</td>
                            <td className="py-2 pr-3 font-mono tabular-nums text-[#8b909c]">± {se.toFixed(5)}</td>
                            <td className="py-2 font-mono tabular-nums text-gray-300">{tStat.toFixed(2)}</td>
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
        <div className="rounded-xl border border-[#1f2330] bg-[#11131a] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Forward Tyre-Age Forecast (+5 Laps Beyond Observed Stint)
              </h2>
              <p className="text-[11px] text-[#8b909c]">
                Model-Estimated extrapolation T = T0 + kL with widening 95% Student-t prediction intervals
              </p>
            </div>
            <span className="rounded border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 text-[10.5px] font-semibold text-sky-300">
              MODEL-ESTIMATED EXTRAPOLATION
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {Object.entries(degradation.compound_forecasts).map(([comp, rows]) => (
              <div key={comp} className="rounded-lg border border-[#1f2330] bg-[#0d0f15] p-3">
                <div className="text-xs font-semibold mb-2" style={{ color: COMPOUND_COLORS[comp] || '#fff' }}>
                  {comp} Compound
                </div>
                <table className="w-full text-left text-[11px]">
                  <thead className="border-b border-[#1f2330] text-[#8b909c]">
                    <tr>
                      <th className="py-1 pr-2">Age L*</th>
                      <th className="py-1 pr-2">Pred (s)</th>
                      <th className="py-1">95% Student-t Band</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#191c26]">
                    {rows.map((r) => (
                      <tr key={r.tyre_age}>
                        <td className="py-1 pr-2 font-mono">{r.tyre_age}</td>
                        <td className="py-1 pr-2 font-mono text-white">{r.predicted_lap_time.toFixed(3)}s</td>
                        <td className="py-1 font-mono text-[#8b909c]">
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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7">
          <ChartCard
            title="Residual Plot (Measured − Model-Estimated)"
            subtitle={
              residualModel === 'advanced' && degradation?.advanced.insufficient_samples
                ? 'Multivariate fit unavailable (n ≤ 5) — showing residuals vs sample mean'
                : 'Inspect zero-mean scatter to spot unmodelled stint shifts or remaining outliers'
            }
            loading={loading}
            empty={!loading && residualsData.length === 0}
            action={
              <div className="inline-flex rounded-lg border border-[#242938] bg-[#0d0f15] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setResidualModel('linear')}
                  className={`rounded-md px-2.5 py-1 font-medium ${
                    residualModel === 'linear' ? 'bg-[#2a0d10] text-white' : 'text-[#8b909c]'
                  }`}
                >
                  Linear (T0 + kL)
                </button>
                <button
                  type="button"
                  disabled={Boolean(degradation?.advanced.insufficient_samples)}
                  title={degradation?.advanced.insufficient_samples ? 'Requires at least 6 clean laps' : undefined}
                  onClick={() => setResidualModel('advanced')}
                  className={`rounded-md px-2.5 py-1 font-medium disabled:opacity-40 disabled:cursor-not-allowed ${
                    residualModel === 'advanced' ? 'bg-[#2a0d10] text-white' : 'text-[#8b909c]'
                  }`}
                >
                  Multivariate
                </button>
              </div>
            }
          >
            <ResponsiveContainer width="100%" height={250}>
              <ScatterChart margin={{ top: 10, right: 16, left: 4, bottom: 14 }}>
                <CartesianGrid stroke="#1e222f" strokeDasharray="3 3" />
                <XAxis type="number" dataKey="lap" name="Lap" stroke="#4b5162" tick={{ fill: '#8b909c', fontSize: 11 }} />
                <YAxis
                  type="number"
                  dataKey="residual"
                  name="Residual (s)"
                  stroke="#4b5162"
                  tick={{ fill: '#8b909c', fontSize: 11 }}
                  tickFormatter={(v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}s`}
                />
                <ZAxis range={[60, 60]} />
                <ReferenceLine y={0} stroke="#38bdf8" strokeDasharray="4 4" />
                <Tooltip
                  isAnimationActive={false}
                  wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const p = payload[0].payload;
                    return (
                      <div className="rounded-lg border border-[#2b303c] bg-[#0f1116] p-2.5 text-xs space-y-0.5">
                        <div className="font-semibold text-white">Lap {p.lap} ({p.compound} · Stint {p.stint})</div>
                        <div className="text-gray-300">Measured: {p.measured.toFixed(3)}s</div>
                        <div className="text-sky-400">Model-Estimated: {p.predicted.toFixed(3)}s</div>
                        <div className="text-[#e10600] font-semibold">
                          Residual: {p.residual >= 0 ? '+' : ''}{p.residual.toFixed(3)}s
                        </div>
                      </div>
                    );
                  }}
                />
                <Scatter data={residualsData} fill="#e10600" name="Residual (Measured - Estimated)" />
              </ScatterChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        {/* Plain-English Model Assumptions Panel */}
        <section className="lg:col-span-5 rounded-xl border border-[#1f2330] bg-[#11131a] p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-3">
            <BookOpen className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-white">Model Assumptions (Plain English)</h2>
          </div>
          <ul className="space-y-2.5 text-xs text-gray-300 leading-relaxed">
            {(degradation?.assumptions || []).map((item, idx) => (
              <li key={idx} className="rounded-lg border border-[#1c202c] bg-[#0d0f15] px-3 py-2">
                {item}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Lap Table: Lap, Tyre Age, Lap Time, Compound, Stint */}
      <div className="rounded-xl border border-[#1f2330] bg-[#11131a] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="text-sm font-semibold text-white">Measured Lap Data & Outlier Status</h2>
            <p className="text-xs text-[#8b909c]">
              Lap, tyre age, measured lap time, compound, stint, and outlier classification
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              checked={showOutliersOnly}
              onChange={(e) => setShowOutliersOnly(e.target.checked)}
              className="accent-[#e10600]"
            />
            <span>Show flagged outliers only ({degradation?.n_outliers ?? 0})</span>
          </label>
        </div>

        {loading || !degradation ? (
          <LoadingSkeleton variant="table" rows={6} />
        ) : (
          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#11131a] border-b border-[#1f2330] text-[#8b909c]">
                <tr>
                  <th className="py-2 pr-4 font-semibold">Lap</th>
                  <th className="py-2 pr-4 font-semibold">Tyre Age</th>
                  <th className="py-2 pr-4 font-semibold">Lap Time (Measured)</th>
                  <th className="py-2 pr-4 font-semibold">Compound</th>
                  <th className="py-2 pr-4 font-semibold">Stint</th>
                  <th className="py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#191c26]">
                {lapTableRows.map((row) => (
                  <tr key={row.lap} className={row.is_outlier ? 'bg-[#e10600]/5' : ''}>
                    <td className="py-2 pr-4 tabular-nums">{row.lap}</td>
                    <td className="py-2 pr-4 tabular-nums">{row.tyre_age}</td>
                    <td className="py-2 pr-4 tabular-nums font-medium text-white">{row.lap_time.toFixed(3)}s</td>
                    <td className="py-2 pr-4 font-semibold" style={{ color: COMPOUND_COLORS[row.compound] || '#fff' }}>
                      {row.compound}
                    </td>
                    <td className="py-2 pr-4 tabular-nums">Stint {row.stint}</td>
                    <td className="py-2">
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
        </>
      )}
    </div>
  );
}
