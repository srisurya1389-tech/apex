import { AlertCircle, BarChart3, BookOpen, CheckSquare } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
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
  EngineeringInsights,
  KpiCard,
  LoadingSkeleton,
  SectionHeader,
} from '../components/ui';
import type { EngineeringInsightItem } from '../components/ui';
import { ErrorState } from '../components/StateCards';
import { clusterDriversInPcaSpace } from '../utils/engineeringMath';
import type { DataSourceMode, JolpicaRaceSummary, PcaResponse } from '../types';

interface PerformanceOutletContext {
  sourceMode: DataSourceMode;
  season: number;
  event: string;
  session: string;
  driver: string;
  onFallbackToSimulated: () => void;
}

const FEATURE_OPTIONS = [
  { id: 'avg_lap_time', label: 'Avg Lap Time' },
  { id: 'pace_std', label: 'Pace Consistency (Std)' },
  { id: 'deg_slope_k', label: 'Degradation Slope k' },
  { id: 'mean_tyre_age', label: 'Mean Tyre Age' },
  { id: 'stint_count', label: 'Stint Count' },
  { id: 'best_lap_time', label: 'Best Lap Time' },
  { id: 'avg_track_temp', label: 'Avg Track Temp' },
];

const BAR_COLORS = [CHART_COLORS.crimson, CHART_COLORS.cyan, CHART_COLORS.emerald, CHART_COLORS.amber];

function corrCellColor(val: number): string {
  const clamped = Math.max(-1, Math.min(1, val));
  const alpha = (0.14 + Math.abs(clamped) * 0.52).toFixed(2);
  if (clamped >= 0) return `rgba(255, 30, 45, ${alpha})`;
  return `rgba(34, 211, 238, ${alpha})`;
}

export function PerformanceIntelligence() {
  const {
    sourceMode,
    season,
    event,
    session,
    driver: activeDriver,
    onFallbackToSimulated,
  } = useOutletContext<PerformanceOutletContext>();

  const [selectedVars, setSelectedVars] = useState<string[]>([
    'avg_lap_time',
    'pace_std',
    'deg_slope_k',
    'mean_tyre_age',
    'stint_count',
  ]);
  const [distMode, setDistMode] = useState<'drivers' | 'compounds'>('drivers');
  const [pca, setPca] = useState<PcaResponse | null>(null);
  const [jolpica, setJolpica] = useState<JolpicaRaceSummary | null>(null);
  const [jolpicaLoading, setJolpicaLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!event) return;
    let cancelled = false;
    setJolpicaLoading(true);
    const q = new URLSearchParams({ source: sourceMode, season: String(season), event });
    fetch('/api/jolpica/race-summary?' + q.toString())
      .then((r) => (r.ok ? r.json() : null))
      .then((res: JolpicaRaceSummary | null) => {
        if (!cancelled) {
          setJolpica(res);
          setJolpicaLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setJolpica(null);
          setJolpicaLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [sourceMode, season, event]);

  useEffect(() => {
    if (!event) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    const q = new URLSearchParams({
      source: sourceMode,
      season: String(season),
      event,
      session,
      variables: selectedVars.join(','),
    });
    fetch('/api/performance/pca?' + q.toString())
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(typeof j.detail === 'string' ? j.detail : 'Failed to load PCA');
        return j as PcaResponse;
      })
      .then((res) => {
        if (!cancelled) {
          setPca(res);
          setLoading(false);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setError(err.message);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [sourceMode, season, event, session, selectedVars]);

  const toggleVar = (id: string) => {
    setSelectedVars((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 2) return prev;
        return prev.filter((v) => v !== id);
      }
      return [...prev, id];
    });
  };

  if (error) {
    return (
      <ErrorState
        message={error}
        onFallbackToSimulated={sourceMode === 'fastf1' ? onFallbackToSimulated : undefined}
      />
    );
  }

  const distKeys =
    distMode === 'drivers'
      ? pca?.distributions?.drivers || []
      : pca?.distributions?.compounds || [];

  const driverClusters = useMemo(
    () => (pca?.points?.length ? clusterDriversInPcaSpace(pca.points) : []),
    [pca]
  );

  const normalizedFeatures = useMemo(() => {
    const rows = pca?.driver_summary || [];
    if (rows.length < 2) return [];
    const cols = ['avg_lap_time', 'pace_std', 'deg_slope_k', 'best_lap_time'] as const;
    const stats = Object.fromEntries(
      cols.map((col) => {
        const vals = rows.map((r) => r[col]);
        const mu = vals.reduce((a, b) => a + b, 0) / vals.length;
        const sigma = Math.sqrt(vals.reduce((a, v) => a + (v - mu) ** 2, 0) / vals.length) || 1;
        return [col, { mu, sigma }];
      })
    );
    return rows.map((r) => {
      const cluster = driverClusters.find((c) => c.driver === r.driver);
      return {
        driver: r.driver,
        clusterLabel: cluster?.clusterLabel || 'Single Group',
        zAvg: (r.avg_lap_time - stats.avg_lap_time.mu) / stats.avg_lap_time.sigma,
        zStd: (r.pace_std - stats.pace_std.mu) / stats.pace_std.sigma,
        zDeg: (r.deg_slope_k - stats.deg_slope_k.mu) / stats.deg_slope_k.sigma,
        zBest: (r.best_lap_time - stats.best_lap_time.mu) / stats.best_lap_time.sigma,
      };
    });
  }, [pca, driverClusters]);

  const perfInsights = useMemo<EngineeringInsightItem[]>(() => {
    if (!pca) return [];
    const var2d = ((pca.cumulative_variance?.[1] ?? pca.cumulative_variance?.[0] ?? 0) * 100).toFixed(1);
    const activeCluster = driverClusters.find((c) => c.driver === activeDriver);
    return [
      {
        id: 'perf-svd-pca',
        title: 'Standardized SVD & Spectral Variance',
        result: `${var2d}% (PC1+PC2)`,
        meaning: pca.explanations?.pc1 || `PC1 and PC2 retain ${var2d}% of multi-driver performance variance across ${selectedVars.length} normalized variables.`,
        interpretation:
          'Z-score standardization prevents variables with large scales (e.g. lap time ~90s) from drowning smaller metrics (slope ~0.04 s/lap).',
        model: 'Standardized Z = (X − μ)/σ decomposed by R = ZᵀZ/N = VΛVᵀ (eigh) and Z = UΣVᵀ (thin SVD).',
        assumptions: `Eigenvalues satisfy λ_k = σ_k²/N within numerical tolerance; constant columns are safely guarded.`,
        tone: 'cyan',
      },
      {
        id: 'perf-clustering',
        title: 'Driver Performance Clustering',
        result: activeCluster ? `${activeDriver}: ${activeCluster.clusterLabel}` : `${pca.points.length} drivers`,
        meaning:
          driverClusters.length >= 3
            ? `2D k-Means separates the grid into Pace Leaders, Balanced Midfield, and Higher Wear profiles along (PC1, PC2).`
            : 'Requires at least 3 drivers for multi-cluster separation.',
        interpretation: pca.explanations?.drivers || 'Compare drivers within the same cluster to identify overtaking vs undercut rivals.',
        model: 'Deterministic 2D k-Means partitioning over standardized Principal Component scores.',
        assumptions: 'Cluster boundaries reflect only the currently selected feature subset.',
        tone: 'red',
      },
      {
        id: 'perf-correlation-matrix',
        title: 'Multivariable Coupling & Covariance',
        result: `Top Eigen λ₁ = ${pca.eigenvalues?.[0]?.toFixed(2) ?? '—'}`,
        meaning: pca.explanations?.correlation || 'Pearson heatmap highlights direct vs inverse trade-offs between pace consistency, stint length, and wear.',
        interpretation: pca.explanations?.compounds || 'Compare compound IQR ranges alongside correlation heatmaps before committing race stints.',
        model: 'Sample Covariance Cov(X) = X̃ᵀX̃/(N−1) and dimensionless Pearson Correlation R ∈ [−1, 1].',
        assumptions: 'Computed across driver clean-lap summaries for the active Grand Prix filter.',
        tone: 'emerald',
      },
    ];
  }, [pca, driverClusters, activeDriver, selectedVars.length]);

  return (
    <div className="space-y-4">
      {(pca?.fallback || (sourceMode === 'fastf1' && pca?.source === 'simulated')) && (
        <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
          <span>FastF1 multi-driver session unavailable — PCA and matrices are computed from simulated fallback laps.</span>
        </div>
      )}

      {/* Variable Selection Bar */}
      <SectionHeader
        eyebrow="PIT WALL · SPECTRAL EIGEN & SVD PCA"
        title="Performance Intelligence & PCA"
        subtitle="Select 2 or more variables to recompute correlation, covariance, eigenvalues/eigenvectors, and SVD PCA"
        actions={
          <span className="pitwall-subcard rounded-md px-2.5 py-1 text-[11px] font-mono text-[#E2E8F0]">
            {selectedVars.length} variables selected
          </span>
        }
      >
        <div className="flex flex-wrap gap-2 pt-1 border-t border-white/10">
          {FEATURE_OPTIONS.map((opt) => {
            const active = selectedVars.includes(opt.id);
            return (
              <label
                key={opt.id}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs cursor-pointer select-none transition-all ${
                  active
                    ? 'border-[#E10600]/70 bg-[#E10600]/16 text-white'
                    : 'border-white/10 bg-[#151E2A] text-[#9BA5B4] hover:border-white/[0.16] hover:text-white'
                }`}
              >
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() => toggleVar(opt.id)}
                  className="accent-[#E10600]"
                />
                <CheckSquare className="h-3.5 w-3.5" />
                <span>{opt.label}</span>
              </label>
            );
          })}
        </div>
      </SectionHeader>

      {/* KPIs */}
      {loading || !pca ? (
        <LoadingSkeleton variant="kpi" count={4} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <KpiCard
            label="PC1 Variance (λ₁ / SVD)"
            value={`${((pca.explained_variance_ratio[0] || 0) * 100).toFixed(1)}%`}
            subtext={`λ₁ = ${pca.eigenvalues?.[0]?.toFixed(2) ?? '—'}`}
            icon={BarChart3}
            accentColor={CHART_COLORS.crimson}
          />
          <KpiCard
            label="PC2 Variance (λ₂ / SVD)"
            value={`${((pca.explained_variance_ratio[1] || 0) * 100).toFixed(1)}%`}
            subtext={`λ₂ = ${pca.eigenvalues?.[1]?.toFixed(2) ?? '—'}`}
            icon={BarChart3}
            accentColor={CHART_COLORS.cyan}
          />
          <KpiCard
            label="2D Cumulative Variance"
            value={`${((pca.cumulative_variance?.[1] ?? pca.cumulative_variance?.[0] ?? 0) * 100).toFixed(1)}%`}
            subtext={`${pca.points.length} drivers`}
            icon={BarChart3}
            accentColor={CHART_COLORS.emerald}
          />
          <KpiCard
            label="Data Source"
            value={
              pca.fallback || (sourceMode === 'fastf1' && pca.source === 'simulated')
                ? 'Sim Fallback'
                : pca.source === 'simulated'
                  ? 'Simulated'
                  : 'FastF1'
            }
            subtext={pca.source === 'mixed' ? 'Mixed sources' : undefined}
            icon={BarChart3}
            accentColor={CHART_COLORS.amber}
          />
        </div>
      )}

      {/* Plain-English Explanations Panel */}
      {pca?.explanations && (
        <section className="telemetry-panel rounded-xl p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-3">
            <BookOpen className="h-4 w-4 text-cyan-400" />
            <h2 className="font-display text-sm font-semibold text-white">Plain-English Interpretation</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs text-[#CBD5E1]">
            <div className="pitwall-subcard rounded-lg p-3">
              <div className="font-semibold text-white mb-1">Principal Component 1</div>
              <p className="leading-relaxed">{pca.explanations.pc1}</p>
            </div>
            <div className="pitwall-subcard rounded-lg p-3">
              <div className="font-semibold text-white mb-1">Principal Component 2</div>
              <p className="leading-relaxed">{pca.explanations.pc2}</p>
            </div>
            <div className="pitwall-subcard rounded-lg p-3">
              <div className="font-semibold text-white mb-1">Strongest Correlation</div>
              <p className="leading-relaxed">{pca.explanations.correlation}</p>
            </div>
            <div className="pitwall-subcard rounded-lg p-3">
              <div className="font-semibold text-white mb-1">Driver Pace &amp; Consistency</div>
              <p className="leading-relaxed">{pca.explanations.drivers}</p>
            </div>
            <div className="pitwall-subcard rounded-lg p-3 md:col-span-2">
              <div className="font-semibold text-white mb-1">Compound Pace Comparison</div>
              <p className="leading-relaxed">{pca.explanations.compounds}</p>
            </div>
          </div>
        </section>
      )}

      {/* Driver & Compound Comparisons */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard
          title="Driver Comparison (Average Clean Lap Time)"
          subtitle="Measured / simulated clean-lap average per driver"
          loading={loading}
          empty={!loading && !pca?.driver_summary?.length}
        >
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={pca?.driver_summary || []} margin={{ top: 8, right: 16, left: 6, bottom: 12 }}>
              <CartesianGrid {...CHART_GRID_PROPS} />
              <XAxis dataKey="driver" stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} />
              <YAxis domain={['auto', 'auto']} stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} tickFormatter={(v: number) => `${v.toFixed(1)}s`} />
              <Tooltip
                isAnimationActive={false}
                wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
                contentStyle={CHART_TOOLTIP_STYLE}
              />
              <Bar dataKey="avg_lap_time" fill={CHART_COLORS.crimson} name="Avg Lap Time (s)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <div className="telemetry-panel rounded-xl p-4 sm:p-5">
          <h2 className="font-display text-sm font-semibold text-white mb-3">Compound Comparison (All Drivers)</h2>
          {loading || !pca?.compound_summary ? (
            <LoadingSkeleton variant="table" rows={4} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-[#9BA5B4]">
                  <tr>
                    <th className="py-2 pr-3">Compound</th>
                    <th className="py-2 pr-3">Laps</th>
                    <th className="py-2 pr-3">Mean</th>
                    <th className="py-2 pr-3">Median</th>
                    <th className="py-2 pr-3">Best</th>
                    <th className="py-2 pr-3">IQR (Q25–Q75)</th>
                    <th className="py-2">Std</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {pca.compound_summary.map((c) => (
                    <tr key={c.compound} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 pr-3 font-mono font-semibold" style={{ color: COMPOUND_COLORS[c.compound] || '#f8fafc' }}>
                        {c.compound}
                      </td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-[#CBD5E1]">{c.laps}</td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-white">{c.mean_lap_time.toFixed(3)}s</td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-[#CBD5E1]">{c.median_lap_time.toFixed(3)}s</td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-emerald-400">{c.best_lap_time.toFixed(3)}s</td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-[#CBD5E1]">
                        {c.q25.toFixed(2)}–{c.q75.toFixed(2)}s
                      </td>
                      <td className="py-2.5 font-mono tabular-nums text-[#CBD5E1]">{c.std_lap_time.toFixed(3)}s</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Lap-Time Distributions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 flex flex-col">
          <ChartCard
            className="h-full flex flex-col justify-between"
            title="Lap-Time Distribution Histogram"
            subtitle="Frequency across lap-time bins"
            loading={loading}
            empty={!loading && !pca?.distributions?.histogram?.length}
            action={
              <div className="inline-flex rounded-lg border border-white/10 bg-[#101722] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setDistMode('drivers')}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                    distMode === 'drivers' ? 'bg-[#E10600]/18 text-white border border-[#E10600]/45' : 'text-[#9BA5B4] border border-transparent hover:text-white'
                  }`}
                >
                  By Driver
                </button>
                <button
                  type="button"
                  onClick={() => setDistMode('compounds')}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                    distMode === 'compounds' ? 'bg-[#E10600]/18 text-white border border-[#E10600]/45' : 'text-[#9BA5B4] border border-transparent hover:text-white'
                  }`}
                >
                  By Compound
                </button>
              </div>
            }
          >
            <ResponsiveContainer width="100%" height={290}>
              <BarChart data={pca?.distributions?.histogram || []} margin={{ top: 8, right: 16, left: 4, bottom: 16 }}>
                <CartesianGrid {...CHART_GRID_PROPS} />
                <XAxis dataKey="bin" stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} />
                <YAxis stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} />
                <Tooltip
                  isAnimationActive={false}
                  wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
                  contentStyle={CHART_TOOLTIP_STYLE}
                />
                <Legend />
                {distKeys.map((key, idx) => (
                  <Bar key={key} dataKey={key} fill={BAR_COLORS[idx % BAR_COLORS.length]} radius={[3, 3, 0, 0]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        <div className="lg:col-span-5 telemetry-panel rounded-xl p-4 sm:p-5 h-full flex flex-col justify-between">
          <div>
            <h2 className="font-display text-sm font-semibold text-white mb-3">Driver Distribution Quartiles</h2>
          {loading || !pca?.distributions?.driver_box_stats ? (
            <LoadingSkeleton variant="table" rows={6} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-[#9BA5B4]">
                  <tr>
                    <th className="py-1.5 pr-3">Driver</th>
                    <th className="py-1.5 pr-3">Min</th>
                    <th className="py-1.5 pr-3">Median</th>
                    <th className="py-1.5 pr-3">Max</th>
                    <th className="py-1.5">Std</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {pca.distributions.driver_box_stats.map((d) => (
                    <tr key={d.driver} className="hover:bg-white/[0.02]">
                      <td className={`py-1.5 pr-3 font-mono font-semibold ${d.driver === activeDriver ? 'text-[#E10600]' : 'text-white'}`}>
                        {d.driver}
                      </td>
                      <td className="py-1.5 pr-3 font-mono tabular-nums text-[#CBD5E1]">{d.min.toFixed(2)}s</td>
                      <td className="py-1.5 pr-3 font-mono tabular-nums text-white">{d.median.toFixed(2)}s</td>
                      <td className="py-1.5 pr-3 font-mono tabular-nums text-[#CBD5E1]">{d.max.toFixed(2)}s</td>
                      <td className="py-1.5 font-mono tabular-nums text-[#CBD5E1]">{d.std.toFixed(3)}s</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          </div>
        </div>
      </div>

      {/* Correlation Heatmap & Covariance Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        <div className="telemetry-panel rounded-xl p-4 sm:p-5 h-full flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-sm font-semibold text-white">Correlation Heatmap (Pearson r)</h2>
            <span className="text-[11px] font-mono text-[#9BA5B4]">Crimson = +1.0 · Cyan = −1.0</span>
          </div>
          {loading || !pca?.correlation_matrix ? (
            <LoadingSkeleton variant="table" rows={5} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-center text-[11px] border-separate border-spacing-1">
                <thead>
                  <tr>
                    <th className="text-left text-[#9BA5B4] pr-2" />
                    {pca.correlation_matrix.variables.map((v) => (
                      <th key={v} className="text-[#9BA5B4] font-medium px-1 py-1 truncate max-w-[85px]" title={v}>
                        {v.replace('_', ' ')}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pca.correlation_matrix.variables.map((rowName, rIdx) => (
                    <tr key={rowName}>
                      <td className="text-left font-medium text-[#CBD5E1] pr-2 whitespace-nowrap">{rowName}</td>
                      {pca.correlation_matrix!.matrix[rIdx].map((val, cIdx) => (
                        <td
                          key={cIdx}
                          style={{ backgroundColor: corrCellColor(val) }}
                          className="rounded px-2 py-2 font-mono font-semibold text-white tabular-nums"
                        >
                          {val.toFixed(2)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="telemetry-panel rounded-xl p-4 sm:p-5 h-full flex flex-col justify-between">
          <div>
            <h2 className="font-display text-sm font-semibold text-white mb-3">Covariance Matrix (Sample Cov(X))</h2>
          {loading || !pca?.covariance_matrix ? (
            <LoadingSkeleton variant="table" rows={5} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-[11px]">
                <thead className="border-b border-white/10 text-[#9BA5B4]">
                  <tr>
                    <th className="text-left py-1.5 pr-2">Variable</th>
                    {pca.covariance_matrix.variables.map((v) => (
                      <th key={v} className="py-1.5 px-2 truncate max-w-[85px]">
                        {v}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {pca.covariance_matrix.variables.map((rowName, rIdx) => (
                    <tr key={rowName} className="hover:bg-white/[0.02]">
                      <td className="text-left py-2 pr-2 font-medium text-[#CBD5E1] whitespace-nowrap">{rowName}</td>
                      {pca.covariance_matrix!.matrix[rIdx].map((val, cIdx) => (
                        <td key={cIdx} className="py-2 px-2 font-mono tabular-nums text-[#E2E8F0]">
                          {val.toFixed(4)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          </div>
        </div>
      </div>

      {/* PCA Scatter, Eigenvalues / Singular Values, & Eigenvectors / Loadings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        <ChartCard
          className="h-full flex flex-col justify-between"
          title="PCA Driver Projection (PC1 vs PC2)"
          subtitle={pca?.label}
          loading={loading}
          empty={!loading && !pca?.points.length}
        >
          <ResponsiveContainer width="100%" height={320}>
            <ScatterChart margin={{ top: 12, right: 20, left: 6, bottom: 16 }}>
              <CartesianGrid {...CHART_GRID_PROPS} />
              <XAxis type="number" dataKey="pc1" name="PC1" stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} />
              <YAxis type="number" dataKey="pc2" name="PC2" stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} />
              <ZAxis range={[90, 90]} />
              <Tooltip
                isAnimationActive={false}
                cursor={{ strokeDasharray: '3 3' }}
                wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const p = payload[0].payload;
                  return (
                    <div className="rounded-xl border border-white/[0.12] bg-[#101722]/95 p-2.5 text-xs shadow-2xl">
                      <div className="font-semibold text-white">
                        {p.driver} — {p.name}
                      </div>
                      <div className="text-[#9BA5B4]">{p.team}</div>
                      <div className="mt-1 font-mono text-cyan-300">
                        PC1: {p.pc1.toFixed(2)} · PC2: {p.pc2.toFixed(2)}
                      </div>
                      <div className="font-mono text-[#CBD5E1]">
                        Avg Lap: {p.metrics.avg_lap_time}s · k: {p.metrics.deg_slope_k}
                      </div>
                    </div>
                  );
                }}
              />
              <Scatter data={pca?.points || []} fill={CHART_COLORS.crimson} />
            </ScatterChart>
          </ResponsiveContainer>
          {pca && pca.explained_variance_ratio.length >= 2 && (
            <div className="mt-3 pt-3 border-t border-white/10 grid grid-cols-3 gap-2 text-[11px] font-mono">
              <div className="pitwall-subcard rounded-lg px-2.5 py-2 flex items-center justify-between gap-1">
                <span className="text-[#9BA5B4]">PC1 VAR</span>
                <span className="text-white font-semibold tabular-nums">
                  {(pca.explained_variance_ratio[0] * 100).toFixed(1)}%
                </span>
              </div>
              <div className="pitwall-subcard rounded-lg px-2.5 py-2 flex items-center justify-between gap-1">
                <span className="text-[#9BA5B4]">PC2 VAR</span>
                <span className="text-cyan-300 font-semibold tabular-nums">
                  {(pca.explained_variance_ratio[1] * 100).toFixed(1)}%
                </span>
              </div>
              <div className="pitwall-subcard rounded-lg px-2.5 py-2 flex items-center justify-between gap-1">
                <span className="text-[#9BA5B4]">TOTAL 2D</span>
                <span className="text-emerald-300 font-semibold tabular-nums">
                  {((pca.explained_variance_ratio[0] + pca.explained_variance_ratio[1]) * 100).toFixed(1)}%
                </span>
              </div>
            </div>
          )}
        </ChartCard>

        <div className="telemetry-panel rounded-xl p-4 sm:p-5 space-y-4 h-full flex flex-col justify-between">
          <h2 className="font-display text-sm font-semibold text-white">Eigenvalues (λ = σ²/N), SVD Singular Values &amp; Eigenvectors</h2>
          {loading || !pca ? (
            <LoadingSkeleton variant="table" rows={6} />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 text-[#9BA5B4]">
                    <tr>
                      <th className="py-1.5 pr-3">Component</th>
                      <th className="py-1.5 pr-3">Eigenvalue λ</th>
                      <th className="py-1.5 pr-3">SVD σ</th>
                      <th className="py-1.5 pr-3">Variance %</th>
                      <th className="py-1.5">Cumulative %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {pca.explained_variance_ratio.map((ev, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5 pr-3 font-mono font-semibold text-white">PC{idx + 1}</td>
                        <td className="py-1.5 pr-3 font-mono tabular-nums text-[#E2E8F0]">{pca.eigenvalues?.[idx]?.toFixed(4) ?? '—'}</td>
                        <td className="py-1.5 pr-3 font-mono tabular-nums text-cyan-300">{pca.svd_singular_values?.[idx]?.toFixed(4) ?? '—'}</td>
                        <td className="py-1.5 pr-3 font-mono tabular-nums text-white">{(ev * 100).toFixed(1)}%</td>
                        <td className="py-1.5 font-mono tabular-nums text-[#CBD5E1]">{((pca.cumulative_variance?.[idx] ?? ev) * 100).toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 text-[#9BA5B4]">
                    <tr>
                      <th className="py-1.5 pr-3">Variable</th>
                      <th className="py-1.5 pr-3">SVD Vᵀ (PC1)</th>
                      <th className="py-1.5 pr-3">SVD Vᵀ (PC2)</th>
                      <th className="py-1.5 pr-3">Eigvec 1</th>
                      <th className="py-1.5">Eigvec 2</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {pca.loadings.map((l) => (
                      <tr key={l.feature}>
                        <td className="py-1.5 pr-3 text-[#CBD5E1]">{l.feature}</td>
                        <td className="py-1.5 pr-3 font-mono tabular-nums text-white">{l.pc1.toFixed(3)}</td>
                        <td className="py-1.5 pr-3 font-mono tabular-nums text-white">{l.pc2.toFixed(3)}</td>
                        <td className="py-1.5 pr-3 font-mono tabular-nums text-[#CBD5E1]">{(l.eigvec_1 ?? l.pc1).toFixed(3)}</td>
                        <td className="py-1.5 font-mono tabular-nums text-[#CBD5E1]">{(l.eigvec_2 ?? l.pc2).toFixed(3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Official Ergast / Jolpica Race Classification & Driver Standings */}
      <div className="telemetry-panel rounded-xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#F2F4F7]">
              Official FIA Classification &amp; Driver Standings (Jolpica / Ergast)
            </h2>
            <p className="text-xs text-[#9BA5B4]">
              {jolpica?.message || 'Switch to FastF1 mode when online to fetch Ergast-compatible classification & points.'}
            </p>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-mono font-semibold border ${
              jolpica?.available
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                : 'border-white/10 bg-[#151E2A] text-[#9BA5B4]'
            }`}
          >
            {jolpica?.available ? `JOLPICA · ROUND ${jolpica.round ?? '—'}` : 'HISTORICAL META STANDBY'}
          </span>
        </div>

        {jolpicaLoading ? (
          <LoadingSkeleton variant="table" rows={4} />
        ) : jolpica?.available && jolpica.classification.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 overflow-x-auto max-h-72 overflow-y-auto rounded-lg border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#151E2A] border-b border-white/10 text-[#9BA5B4]">
                  <tr>
                    <th className="py-2 px-3">Pos</th>
                    <th className="py-2 pr-3">Driver</th>
                    <th className="py-2 pr-3">Constructor</th>
                    <th className="py-2 pr-3">Grid</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Pts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {jolpica.classification.map((row) => (
                    <tr key={`${row.position}-${row.driver}`} className={row.driver === activeDriver ? 'bg-[#E10600]/15' : 'hover:bg-white/[0.02]'}>
                      <td className="py-1.5 px-3 font-mono font-bold text-[#F2F4F7]">{row.position}</td>
                      <td className="py-1.5 pr-3 font-mono font-semibold text-[#F2F4F7]">{row.driver}</td>
                      <td className="py-1.5 pr-3 text-[#9BA5B4] whitespace-nowrap">{row.constructor}</td>
                      <td className="py-1.5 pr-3 font-mono text-[#9BA5B4]">P{row.grid}</td>
                      <td className="py-1.5 pr-3 text-[#9BA5B4] whitespace-nowrap">{row.status}</td>
                      <td className="py-1.5 pr-3 font-mono text-cyan-300">{row.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="lg:col-span-5 overflow-x-auto max-h-72 overflow-y-auto rounded-lg border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#151E2A] border-b border-white/10 text-[#9BA5B4]">
                  <tr>
                    <th className="py-2 px-3">#</th>
                    <th className="py-2 pr-3">Championship Top 10</th>
                    <th className="py-2 pr-3">Wins</th>
                    <th className="py-2 pr-3">Pts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {jolpica.driver_standings.map((st) => (
                    <tr key={st.driver} className={st.driver === activeDriver ? 'bg-[#E10600]/15' : 'hover:bg-white/[0.02]'}>
                      <td className="py-1.5 px-3 font-mono text-[#9BA5B4]">{st.position}</td>
                      <td className="py-1.5 pr-3 font-medium text-[#F2F4F7] whitespace-nowrap">
                        <span className="font-mono font-semibold mr-1.5">{st.driver}</span>
                        <span className="text-[#9BA5B4] text-[11px]">{st.constructor}</span>
                      </td>
                      <td className="py-1.5 pr-3 font-mono text-[#9BA5B4]">{st.wins}</td>
                      <td className="py-1.5 pr-3 font-mono font-semibold text-emerald-400">{st.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="pitwall-subcard rounded-lg px-3.5 py-2.5 text-xs text-[#9BA5B4]">
            No fabricated classification rows shown. Switch Data Mode to <strong className="text-[#F2F4F7]">FastF1</strong> when online to query official Jolpica race results and WDC standings.
          </div>
        )}
      </div>

      {/* Z-Score Normalization & Driver Performance Clustering */}
      {normalizedFeatures.length >= 2 && (
        <div className="telemetry-panel rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-semibold text-white">
                Z-Score Standardized Driver Features &amp; PCA Clusters
              </h2>
              <p className="text-xs text-[#9BA5B4]">
                Dimensionless z = (x − μ) / σ scores before SVD PCA and k-Means performance grouping (negative z_avg / z_deg indicates faster / lower-wear)
              </p>
            </div>
            <span className="rounded border border-white/10 bg-[#151E2A] px-2 py-0.5 text-[10px] font-mono text-cyan-300">
              STANDARDIZED MATRIX
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-[#9BA5B4]">
                <tr>
                  <th className="py-2 pr-3">Driver</th>
                  <th className="py-2 pr-3">Cluster Tier</th>
                  <th className="py-2 pr-3">z(Avg Lap)</th>
                  <th className="py-2 pr-3">z(Consistency)</th>
                  <th className="py-2 pr-3">z(Wear k)</th>
                  <th className="py-2">z(Best Lap)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {normalizedFeatures.map((row) => (
                  <tr key={row.driver} className={row.driver === activeDriver ? 'bg-[#E10600]/15' : 'hover:bg-white/[0.02]'}>
                    <td className="py-2 pr-3 font-mono font-semibold text-white">{row.driver}</td>
                    <td className="py-2 pr-3 font-mono text-cyan-300">{row.clusterLabel}</td>
                    <td className="py-2 pr-3 font-mono tabular-nums text-[#CBD5E1]">{row.zAvg >= 0 ? `+${row.zAvg.toFixed(2)}` : row.zAvg.toFixed(2)}</td>
                    <td className="py-2 pr-3 font-mono tabular-nums text-[#CBD5E1]">{row.zStd >= 0 ? `+${row.zStd.toFixed(2)}` : row.zStd.toFixed(2)}</td>
                    <td className="py-2 pr-3 font-mono tabular-nums text-[#CBD5E1]">{row.zDeg >= 0 ? `+${row.zDeg.toFixed(2)}` : row.zDeg.toFixed(2)}</td>
                    <td className="py-2 font-mono tabular-nums text-[#CBD5E1]">{row.zBest >= 0 ? `+${row.zBest.toFixed(2)}` : row.zBest.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {perfInsights.length > 0 && (
        <EngineeringInsights
          title="Performance & Multivariate PCA Insights"
          subtitle="Feature normalization, Eigen/SVD variance retention, and data-driven driver clustering"
          sourceLabel={pca?.fallback ? 'SIMULATED FALLBACK' : pca?.source === 'simulated' ? 'SIMULATED' : 'FASTF1'}
          insights={perfInsights}
        />
      )}
    </div>
  );
}
