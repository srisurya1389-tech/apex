import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { Activity, AlertTriangle, CheckCircle2, Sigma } from 'lucide-react';
import { CHART_AXIS_TICK, CHART_COLORS, CHART_GRID_PROPS, CHART_TOOLTIP_STYLE } from '../ui';
import type { DataSourceMode, DegradationAnalysis, PcaResponse } from '../../types';

type ExplorerTab = 'regression' | 'svd' | 'pca' | 'eigen' | 'correlation' | 'outliers' | 'stats';

const TABS: { id: ExplorerTab; code: string; label: string }[] = [
  { id: 'regression', code: 'A', label: 'Linear Regression' },
  { id: 'svd', code: 'B', label: 'SVD & Rank' },
  { id: 'pca', code: 'C', label: 'PCA Variance' },
  { id: 'eigen', code: 'D', label: 'Eigenvalues' },
  { id: 'correlation', code: 'E', label: 'Correlation' },
  { id: 'outliers', code: 'F', label: 'Outlier Detection' },
  { id: 'stats', code: 'G', label: 'Statistical Fit' },
];

export interface AppliedMathExplorerProps {
  sourceMode: DataSourceMode;
  season: number;
  event: string;
  session: string;
  driver: string;
  degradation: DegradationAnalysis | null;
}

function corrShade(val: number): string {
  const c = Math.max(-1, Math.min(1, val));
  const alpha = (0.14 + Math.abs(c) * 0.5).toFixed(2);
  return c >= 0 ? `rgba(225, 6, 0, ${alpha})` : `rgba(34, 211, 238, ${alpha})`;
}

export function AppliedMathExplorer({
  sourceMode,
  season,
  event,
  session,
  driver,
  degradation,
}: AppliedMathExplorerProps) {
  const [tab, setTab] = useState<ExplorerTab>('regression');
  const [pca, setPca] = useState<PcaResponse | null>(null);
  const [pcaLoading, setPcaLoading] = useState<boolean>(false);

  useEffect(() => {
    if (!event) return;
    let cancelled = false;
    setPcaLoading(true);
    const q = new URLSearchParams({
      source: sourceMode,
      season: String(season),
      event,
      session,
      variables: 'avg_lap_time,pace_std,deg_slope_k,mean_tyre_age,stint_count',
    });
    fetch(`/api/performance/pca?${q.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((res: PcaResponse | null) => {
        if (!cancelled) {
          setPca(res);
          setPcaLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPca(null);
          setPcaLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [sourceMode, season, event, session]);

  const regressionRows = useMemo(() => {
    return (degradation?.series || [])
      .slice()
      .sort((a, b) => a.tyre_age - b.tyre_age || a.lap - b.lap)
      .map((s) => ({
        lap: s.lap,
        tyre_age: s.tyre_age,
        measured: s.measured_lap_time,
        pred: s.linear_pred,
        band: [s.linear_band_low, s.linear_band_high] as [number, number],
        residual: s.residual_linear,
        is_outlier: s.is_outlier,
      }));
  }, [degradation]);

  const outlierSplit = useMemo(() => {
    const clean = (degradation?.series || []).filter((s) => !s.is_outlier);
    const flagged = (degradation?.series || []).filter((s) => s.is_outlier);
    return { clean, flagged };
  }, [degradation]);

  const svdBars = useMemo(() => {
    if (!pca?.svd_singular_values) return [];
    return pca.svd_singular_values.map((sigma, idx) => ({
      index: `σ${idx + 1}`,
      sigma: Number(sigma.toFixed(4)),
      lambda: Number((pca.eigenvalues?.[idx] ?? 0).toFixed(4)),
      variancePct: Number(((pca.explained_variance_ratio?.[idx] ?? 0) * 100).toFixed(1)),
    }));
  }, [pca]);

  const overallFit = degradation?.overall_linear;

  return (
    <section className="telemetry-panel rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Sigma className="h-4 w-4 text-[#E10600]" />
            <h2 className="font-display text-sm sm:text-base font-semibold text-[#F2F4F7]">
              Live F1 Session Mathematical Explorer
            </h2>
            <span className="rounded border border-white/10 bg-[#151E2A] px-2 py-0.5 text-[10px] font-mono text-[#9BA5B4]">
              {season} {event} · {driver} ({degradation?.source?.toUpperCase() || sourceMode.toUpperCase()})
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#9BA5B4]">
            Inspect how Regression, SVD, PCA, Eigenvalues, Correlation, Outliers, and Statistical Diagnostics run on active session telemetry
          </p>
        </div>
      </div>

      {/* Tabs A-G */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Session Mathematical Topics">
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                active
                  ? 'border-[#E10600] bg-[#E10600] text-white'
                  : 'border-white/10 bg-[#151E2A] text-[#9BA5B4] hover:text-[#F2F4F7]'
              }`}
            >
              <span className={`font-mono text-[10px] ${active ? 'text-white' : 'text-[#FF3030]'}`}>
                {t.code}
              </span>
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === 'regression' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-4 space-y-2.5">
            <div className="pitwall-subcard rounded-lg p-3">
              <div className="text-[10px] font-mono uppercase text-[#9BA5B4]">OLS Model (T = T0 + kL)</div>
              <div className="mt-1 font-mono text-sm font-bold text-[#F2F4F7]">
                {overallFit ? `T = ${overallFit.T0.toFixed(3)} + (${overallFit.k.toFixed(4)})L` : 'Insufficient clean laps'}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="pitwall-subcard rounded-lg p-2.5">
                <div className="text-[10px] font-mono text-[#9BA5B4]">Slope k</div>
                <div className="font-mono font-bold text-[#FF3030]">
                  {overallFit ? `${overallFit.k >= 0 ? '+' : ''}${overallFit.k.toFixed(4)}` : '—'}
                </div>
              </div>
              <div className="pitwall-subcard rounded-lg p-2.5">
                <div className="text-[10px] font-mono text-[#9BA5B4]">Intercept T0</div>
                <div className="font-mono font-bold text-[#F2F4F7]">
                  {overallFit ? `${overallFit.T0.toFixed(2)}s` : '—'}
                </div>
              </div>
              <div className="pitwall-subcard rounded-lg p-2.5">
                <div className="text-[10px] font-mono text-[#9BA5B4]">R²</div>
                <div className="font-mono font-bold text-cyan-300">
                  {overallFit ? overallFit.r2.toFixed(3) : '—'}
                </div>
              </div>
            </div>
            <p className="text-[11px] text-[#9BA5B4] leading-relaxed">
              Fitted via NumPy thin-SVD least squares on {degradation?.n_used ?? 0} non-outlier laps with Student-t 95% confidence bands.
            </p>
          </div>
          <div className="lg:col-span-8 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={regressionRows} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid {...CHART_GRID_PROPS} />
                <XAxis dataKey="tyre_age" stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} />
                <YAxis domain={['auto', 'auto']} stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} tickFormatter={(v: number) => `${v.toFixed(1)}s`} />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="band" name="95% CI Band" stroke="none" fill={CHART_COLORS.cyan} fillOpacity={0.14} isAnimationActive={false} />
                <Line type="monotone" dataKey="pred" name="OLS Trend" stroke={CHART_COLORS.cyan} strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="measured" name="Measured (s)" stroke={CHART_COLORS.crimsonBright} strokeWidth={1.6} dot={{ r: 2 }} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {tab === 'svd' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-5 space-y-2.5 text-xs">
            <div className="pitwall-subcard rounded-lg p-3">
              <div className="text-[10px] font-mono uppercase text-[#9BA5B4]">Thin-SVD Factorization</div>
              <div className="mt-1 font-mono text-sm font-semibold text-[#F2F4F7]">X = U Σ Vᵀ</div>
              <p className="mt-1 text-[11px] text-[#9BA5B4] leading-relaxed">
                Standardized multi-driver telemetry matrix X is decomposed via SVD so singular values σᵢ measure orthogonal energy and numerical rank.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="pitwall-subcard rounded-lg p-2.5">
                <div className="text-[10px] font-mono text-[#9BA5B4]">Effective Rank (σ &gt; 0)</div>
                <div className="font-mono font-bold text-[#F2F4F7]">
                  {svdBars.filter((b) => b.sigma > 1e-6).length} / {svdBars.length || '—'}
                </div>
              </div>
              <div className="pitwall-subcard rounded-lg p-2.5">
                <div className="text-[10px] font-mono text-[#9BA5B4]">OLS Design Cond κ(X)</div>
                <div className="font-mono font-bold text-amber-300">
                  {degradation?.advanced.condition_number != null ? degradation.advanced.condition_number.toFixed(1) : 'Unavailable'}
                </div>
              </div>
            </div>
          </div>
          <div className="lg:col-span-7 h-56">
            {pcaLoading || !svdBars.length ? (
              <div className="flex h-full items-center justify-center text-xs text-[#9BA5B4]">Loading SVD spectrum...</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={svdBars} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                  <CartesianGrid {...CHART_GRID_PROPS} />
                  <XAxis dataKey="index" stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} />
                  <YAxis stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Bar dataKey="sigma" name="Singular Value σ" fill={CHART_COLORS.crimson} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      )}

      {tab === 'pca' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-5 space-y-2.5">
            {svdBars.slice(0, 3).map((b, i) => (
              <div key={b.index} className="pitwall-subcard rounded-lg p-2.5 flex items-center justify-between text-xs font-mono">
                <span className="text-[#F2F4F7] font-semibold">PC{i + 1} Explained Variance</span>
                <span className="text-cyan-300 font-bold">{b.variancePct}%</span>
              </div>
            ))}
            <p className="text-[11px] text-[#9BA5B4] leading-relaxed">
              {pca?.explanations?.pc1 || 'Principal components project drivers onto orthogonal axes of maximum pace and degradation variance.'}
            </p>
          </div>
          <div className="lg:col-span-7 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid {...CHART_GRID_PROPS} />
                <XAxis type="number" dataKey="pc1" name="PC1" stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} />
                <YAxis type="number" dataKey="pc2" name="PC2" stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} />
                <ZAxis range={[90, 90]} />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Scatter data={pca?.points || []} name="Drivers (PC1 vs PC2)" fill={CHART_COLORS.cyan} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {tab === 'eigen' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-5 space-y-2 text-xs">
            <div className="pitwall-subcard rounded-lg p-3">
              <div className="text-[10px] font-mono uppercase text-[#9BA5B4]">Spectral Covariance Identity</div>
              <div className="mt-1 font-mono text-sm font-semibold text-[#F2F4F7]">C vᵢ = λᵢ vᵢ , λᵢ = σᵢ² / (N − 1)</div>
              <p className="mt-1 text-[11px] text-[#9BA5B4]">
                Eigenvalues of the standardized feature covariance matrix C equal the normalized squared singular values of X.
              </p>
            </div>
            <div className="space-y-1.5">
              {svdBars.slice(0, 4).map((b, i) => (
                <div key={b.index} className="pitwall-subcard rounded px-2.5 py-1.5 flex justify-between font-mono text-[11px]">
                  <span className="text-[#9BA5B4]">Eigenvalue λ{i + 1}</span>
                  <span className="text-[#F2F4F7] font-semibold">{b.lambda}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="lg:col-span-7 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={svdBars} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid {...CHART_GRID_PROPS} />
                <XAxis dataKey="index" stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} />
                <YAxis stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Bar dataKey="lambda" name="Eigenvalue λᵢ" fill={CHART_COLORS.cyan} radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {tab === 'correlation' && (
        <div className="overflow-x-auto">
          {!pca?.correlation_matrix ? (
            <div className="text-xs text-[#9BA5B4] py-6 text-center">Correlation matrix unavailable.</div>
          ) : (
            <table className="w-full text-center text-[11px] border-separate border-spacing-1">
              <thead>
                <tr>
                  <th className="text-left text-[#9BA5B4] pr-2" />
                  {pca.correlation_matrix.variables.map((v) => (
                    <th key={v} className="text-[#9BA5B4] font-mono px-1 py-1 truncate max-w-[95px]">
                      {v}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pca.correlation_matrix.variables.map((rowName, rIdx) => (
                  <tr key={rowName}>
                    <td className="text-left font-mono text-[#F2F4F7] pr-2 whitespace-nowrap">{rowName}</td>
                    {pca.correlation_matrix!.matrix[rIdx].map((val, cIdx) => (
                      <td
                        key={cIdx}
                        style={{ backgroundColor: corrShade(val) }}
                        className="rounded px-2 py-2 font-mono font-semibold text-white tabular-nums"
                      >
                        {val.toFixed(2)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'outliers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-5 space-y-2.5 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div className="pitwall-subcard rounded-lg p-3">
                <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Clean Observations</span>
                </div>
                <div className="mt-1 font-mono text-lg font-bold text-[#F2F4F7]">
                  {outlierSplit.clean.length}
                </div>
              </div>
              <div className="pitwall-subcard rounded-lg p-3">
                <div className="flex items-center gap-1.5 text-amber-300 font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>Flagged Outliers</span>
                </div>
                <div className="mt-1 font-mono text-lg font-bold text-[#F2F4F7]">
                  {degradation?.n_outliers ?? outlierSplit.flagged.length}
                </div>
              </div>
            </div>
            <p className="text-[11px] text-[#9BA5B4] leading-relaxed">
              Outliers (pit-in/out laps, safety cars, and +3.5 MAD pace anomalies) are separated before fitting OLS slopes so fuel/tyre signals are not distorted.
            </p>
          </div>
          <div className="lg:col-span-7 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid {...CHART_GRID_PROPS} />
                <XAxis type="number" dataKey="lap" name="Lap" stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} />
                <YAxis type="number" dataKey="residual_linear" name="Residual (s)" stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} />
                <ZAxis range={[65, 65]} />
                <ReferenceLine y={0} stroke={CHART_COLORS.cyan} strokeDasharray="4 4" />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Scatter data={outlierSplit.clean} name="Clean Laps" fill={CHART_COLORS.emerald} />
                <Scatter data={outlierSplit.flagged} name="Flagged Outliers" fill={CHART_COLORS.crimsonBright} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {tab === 'stats' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="pitwall-subcard rounded-lg p-3">
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-[#9BA5B4]">
              <Activity className="h-3.5 w-3.5 text-[#E10600]" />
              <span>Multivariate R²</span>
            </div>
            <div className="mt-1 font-mono text-lg font-bold text-[#F2F4F7]">
              {degradation && !degradation.advanced.insufficient_samples ? degradation.advanced.r2.toFixed(3) : 'Unavailable'}
            </div>
          </div>
          <div className="pitwall-subcard rounded-lg p-3">
            <div className="text-[10px] font-mono uppercase text-[#9BA5B4]">Adjusted R²</div>
            <div className="mt-1 font-mono text-lg font-bold text-cyan-300">
              {degradation?.advanced.r2_adj != null ? degradation.advanced.r2_adj.toFixed(3) : 'Unavailable'}
            </div>
          </div>
          <div className="pitwall-subcard rounded-lg p-3">
            <div className="text-[10px] font-mono uppercase text-[#9BA5B4]">Residual RMSE (σ)</div>
            <div className="mt-1 font-mono text-lg font-bold text-[#F2F4F7]">
              {degradation?.advanced.sigma != null ? `${degradation.advanced.sigma.toFixed(3)}s` : 'Unavailable'}
            </div>
          </div>
          <div className="pitwall-subcard rounded-lg p-3">
            <div className="text-[10px] font-mono uppercase text-[#9BA5B4]">Sample Size (n_used / n)</div>
            <div className="mt-1 font-mono text-lg font-bold text-emerald-400">
              {degradation ? `${degradation.n_used} / ${degradation.n_laps}` : 'Unavailable'}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
