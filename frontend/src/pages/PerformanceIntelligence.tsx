import { AlertCircle, BarChart3, BookOpen, CheckSquare } from 'lucide-react';
import { useEffect, useState } from 'react';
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
import { ChartCard, KpiCard, LoadingSkeleton } from '../components/ui';
import { ErrorState } from '../components/StateCards';
import type { DataSourceMode, PcaResponse } from '../types';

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

const BAR_COLORS = ['#e10600', '#38bdf8', '#22c55e', '#f59e0b'];

function corrCellColor(val: number): string {
  const clamped = Math.max(-1, Math.min(1, val));
  const alpha = (0.14 + Math.abs(clamped) * 0.55).toFixed(2);
  if (clamped >= 0) return `rgba(225, 6, 0, ${alpha})`;
  return `rgba(56, 189, 248, ${alpha})`;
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

  return (
    <div className="space-y-4">
      {(pca?.fallback || (sourceMode === 'fastf1' && pca?.source === 'simulated')) && (
        <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
          <span>FastF1 multi-driver session unavailable — PCA and matrices are computed from simulated fallback laps.</span>
        </div>
      )}

      {/* Variable Selection Bar */}
      <div className="telemetry-panel relative overflow-hidden rounded-xl p-4 sm:p-5">
        <div className="absolute inset-y-0 left-0 w-[3px] bg-[#e10600]" aria-hidden="true" />
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#e10600] font-semibold">
              PIT WALL · SPECTRAL EIGEN &amp; SVD PCA
            </div>
            <h1 className="mt-0.5 text-base sm:text-lg font-bold tracking-tight text-white">Performance Intelligence &amp; PCA</h1>
            <p className="text-xs text-[#8b909c]">
              Select 2 or more variables to recompute correlation, covariance, eigenvalues/eigenvectors, and SVD PCA
            </p>
          </div>
          <span className="rounded border border-[#282d3d] bg-[#0d0f15] px-2.5 py-1 text-[11px] text-gray-300">
            {selectedVars.length} variables selected
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {FEATURE_OPTIONS.map((opt) => {
            const active = selectedVars.includes(opt.id);
            return (
              <label
                key={opt.id}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs cursor-pointer select-none ${
                  active
                    ? 'border-[#e10600] bg-[#2a0d10] text-white'
                    : 'border-[#242938] bg-[#0d0f15] text-[#8b909c] hover:text-white'
                }`}
              >
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() => toggleVar(opt.id)}
                  className="accent-[#e10600]"
                />
                <CheckSquare className="h-3.5 w-3.5" />
                <span>{opt.label}</span>
              </label>
            );
          })}
        </div>
      </div>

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
            accentColor="#e10600"
          />
          <KpiCard
            label="PC2 Variance (λ₂ / SVD)"
            value={`${((pca.explained_variance_ratio[1] || 0) * 100).toFixed(1)}%`}
            subtext={`λ₂ = ${pca.eigenvalues?.[1]?.toFixed(2) ?? '—'}`}
            icon={BarChart3}
            accentColor="#38bdf8"
          />
          <KpiCard
            label="2D Cumulative Variance"
            value={`${((pca.cumulative_variance?.[1] ?? pca.cumulative_variance?.[0] ?? 0) * 100).toFixed(1)}%`}
            subtext={`${pca.points.length} drivers`}
            icon={BarChart3}
            accentColor="#22c55e"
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
            accentColor="#f59e0b"
          />
        </div>
      )}

      {/* Plain-English Explanations Panel */}
      {pca?.explanations && (
        <section className="rounded-xl border border-[#1f2330] bg-[#11131a] p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-3">
            <BookOpen className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-white">Plain-English Interpretation</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs text-gray-300">
            <div className="rounded-lg border border-[#1c202c] bg-[#0d0f15] p-3">
              <div className="font-semibold text-white mb-1">Principal Component 1</div>
              <p>{pca.explanations.pc1}</p>
            </div>
            <div className="rounded-lg border border-[#1c202c] bg-[#0d0f15] p-3">
              <div className="font-semibold text-white mb-1">Principal Component 2</div>
              <p>{pca.explanations.pc2}</p>
            </div>
            <div className="rounded-lg border border-[#1c202c] bg-[#0d0f15] p-3">
              <div className="font-semibold text-white mb-1">Strongest Correlation</div>
              <p>{pca.explanations.correlation}</p>
            </div>
            <div className="rounded-lg border border-[#1c202c] bg-[#0d0f15] p-3">
              <div className="font-semibold text-white mb-1">Driver Pace & Consistency</div>
              <p>{pca.explanations.drivers}</p>
            </div>
            <div className="rounded-lg border border-[#1c202c] bg-[#0d0f15] p-3 md:col-span-2">
              <div className="font-semibold text-white mb-1">Compound Pace Comparison</div>
              <p>{pca.explanations.compounds}</p>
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
              <CartesianGrid stroke="#1e222f" strokeDasharray="3 3" />
              <XAxis dataKey="driver" stroke="#4b5162" tick={{ fill: '#8b909c', fontSize: 11.5 }} />
              <YAxis domain={['auto', 'auto']} stroke="#4b5162" tick={{ fill: '#8b909c', fontSize: 11.5 }} tickFormatter={(v: number) => `${v.toFixed(1)}s`} />
              <Tooltip
                isAnimationActive={false}
                wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
                contentStyle={{ background: '#0f1116', border: '1px solid #2b303c', borderRadius: 8, lineHeight: 1.45 }}
              />
              <Bar dataKey="avg_lap_time" fill="#e10600" name="Avg Lap Time (s)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <div className="rounded-xl border border-[#1f2330] bg-[#11131a] p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-white mb-3">Compound Comparison (All Drivers)</h2>
          {loading || !pca?.compound_summary ? (
            <LoadingSkeleton variant="table" rows={4} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#1f2330] text-[#8b909c]">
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
                <tbody className="divide-y divide-[#191c26]">
                  {pca.compound_summary.map((c) => (
                    <tr key={c.compound}>
                      <td className="py-2.5 pr-3 font-semibold text-white">{c.compound}</td>
                      <td className="py-2.5 pr-3 tabular-nums">{c.laps}</td>
                      <td className="py-2.5 pr-3 tabular-nums">{c.mean_lap_time.toFixed(3)}s</td>
                      <td className="py-2.5 pr-3 tabular-nums">{c.median_lap_time.toFixed(3)}s</td>
                      <td className="py-2.5 pr-3 tabular-nums text-emerald-400">{c.best_lap_time.toFixed(3)}s</td>
                      <td className="py-2.5 pr-3 tabular-nums">
                        {c.q25.toFixed(2)}–{c.q75.toFixed(2)}s
                      </td>
                      <td className="py-2.5 tabular-nums">{c.std_lap_time.toFixed(3)}s</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Lap-Time Distributions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7">
          <ChartCard
            title="Lap-Time Distribution Histogram"
            subtitle="Frequency across lap-time bins"
            loading={loading}
            empty={!loading && !pca?.distributions?.histogram?.length}
            action={
              <div className="inline-flex rounded-lg border border-[#242938] bg-[#0d0f15] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setDistMode('drivers')}
                  className={`rounded-md px-2.5 py-1 font-medium ${
                    distMode === 'drivers' ? 'bg-[#2a0d10] text-white' : 'text-[#8b909c]'
                  }`}
                >
                  By Driver
                </button>
                <button
                  type="button"
                  onClick={() => setDistMode('compounds')}
                  className={`rounded-md px-2.5 py-1 font-medium ${
                    distMode === 'compounds' ? 'bg-[#2a0d10] text-white' : 'text-[#8b909c]'
                  }`}
                >
                  By Compound
                </button>
              </div>
            }
          >
            <ResponsiveContainer width="100%" height={270}>
              <BarChart data={pca?.distributions?.histogram || []} margin={{ top: 8, right: 16, left: 4, bottom: 16 }}>
                <CartesianGrid stroke="#1e222f" strokeDasharray="3 3" />
                <XAxis dataKey="bin" stroke="#4b5162" tick={{ fill: '#8b909c', fontSize: 10.5 }} />
                <YAxis stroke="#4b5162" tick={{ fill: '#8b909c', fontSize: 11 }} />
                <Tooltip
                  isAnimationActive={false}
                  wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
                  contentStyle={{ background: '#0f1116', border: '1px solid #2b303c', borderRadius: 8, lineHeight: 1.45 }}
                />
                <Legend />
                {distKeys.map((key, idx) => (
                  <Bar key={key} dataKey={key} fill={BAR_COLORS[idx % BAR_COLORS.length]} radius={[3, 3, 0, 0]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-[#1f2330] bg-[#11131a] p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-white mb-3">Driver Distribution Quartiles</h2>
          {loading || !pca?.distributions?.driver_box_stats ? (
            <LoadingSkeleton variant="table" rows={6} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#1f2330] text-[#8b909c]">
                  <tr>
                    <th className="py-1.5 pr-3">Driver</th>
                    <th className="py-1.5 pr-3">Min</th>
                    <th className="py-1.5 pr-3">Median</th>
                    <th className="py-1.5 pr-3">Max</th>
                    <th className="py-1.5">Std</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#191c26]">
                  {pca.distributions.driver_box_stats.map((d) => (
                    <tr key={d.driver}>
                      <td className={`py-1.5 pr-3 font-semibold ${d.driver === activeDriver ? 'text-[#e10600]' : 'text-white'}`}>
                        {d.driver}
                      </td>
                      <td className="py-1.5 pr-3 tabular-nums">{d.min.toFixed(2)}s</td>
                      <td className="py-1.5 pr-3 tabular-nums">{d.median.toFixed(2)}s</td>
                      <td className="py-1.5 pr-3 tabular-nums">{d.max.toFixed(2)}s</td>
                      <td className="py-1.5 tabular-nums">{d.std.toFixed(3)}s</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Correlation Heatmap & Covariance Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#1f2330] bg-[#11131a] p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-white">Correlation Heatmap (Pearson r)</h2>
            <span className="text-[11px] text-[#8b909c]">Red = +1.0 · Blue = −1.0</span>
          </div>
          {loading || !pca?.correlation_matrix ? (
            <LoadingSkeleton variant="table" rows={5} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-center text-[11px] border-separate border-spacing-1">
                <thead>
                  <tr>
                    <th className="text-left text-[#8b909c] pr-2" />
                    {pca.correlation_matrix.variables.map((v) => (
                      <th key={v} className="text-[#8b909c] font-medium px-1 py-1 truncate max-w-[85px]" title={v}>
                        {v.replace('_', ' ')}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pca.correlation_matrix.variables.map((rowName, rIdx) => (
                    <tr key={rowName}>
                      <td className="text-left font-medium text-gray-300 pr-2 whitespace-nowrap">{rowName}</td>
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

        <div className="rounded-xl border border-[#1f2330] bg-[#11131a] p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-white mb-3">Covariance Matrix (Sample Cov(X))</h2>
          {loading || !pca?.covariance_matrix ? (
            <LoadingSkeleton variant="table" rows={5} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-[11px]">
                <thead className="border-b border-[#1f2330] text-[#8b909c]">
                  <tr>
                    <th className="text-left py-1.5 pr-2">Variable</th>
                    {pca.covariance_matrix.variables.map((v) => (
                      <th key={v} className="py-1.5 px-2 truncate max-w-[85px]">
                        {v}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#191c26]">
                  {pca.covariance_matrix.variables.map((rowName, rIdx) => (
                    <tr key={rowName}>
                      <td className="text-left py-2 pr-2 font-medium text-gray-300 whitespace-nowrap">{rowName}</td>
                      {pca.covariance_matrix!.matrix[rIdx].map((val, cIdx) => (
                        <td key={cIdx} className="py-2 px-2 font-mono tabular-nums text-gray-200">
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

      {/* PCA Scatter, Eigenvalues / Singular Values, & Eigenvectors / Loadings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard
          title="PCA Driver Projection (PC1 vs PC2)"
          subtitle={pca?.label}
          loading={loading}
          empty={!loading && !pca?.points.length}
        >
          <ResponsiveContainer width="100%" height={290}>
            <ScatterChart margin={{ top: 12, right: 20, left: 6, bottom: 16 }}>
              <CartesianGrid stroke="#1e222f" strokeDasharray="3 3" />
              <XAxis type="number" dataKey="pc1" name="PC1" stroke="#4b5162" tick={{ fill: '#8b909c', fontSize: 11.5 }} />
              <YAxis type="number" dataKey="pc2" name="PC2" stroke="#4b5162" tick={{ fill: '#8b909c', fontSize: 11.5 }} />
              <ZAxis range={[90, 90]} />
              <Tooltip
                isAnimationActive={false}
                cursor={{ strokeDasharray: '3 3' }}
                wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const p = payload[0].payload;
                  return (
                    <div className="rounded-lg border border-[#2b303c] bg-[#0f1116] p-2.5 text-xs">
                      <div className="font-semibold text-white">
                        {p.driver} — {p.name}
                      </div>
                      <div className="text-[#8b909c]">{p.team}</div>
                      <div className="mt-1 text-gray-200">
                        PC1: {p.pc1.toFixed(2)} · PC2: {p.pc2.toFixed(2)}
                      </div>
                      <div className="text-gray-300">
                        Avg Lap: {p.metrics.avg_lap_time}s · k: {p.metrics.deg_slope_k}
                      </div>
                    </div>
                  );
                }}
              />
              <Scatter data={pca?.points || []} fill="#e10600" />
            </ScatterChart>
          </ResponsiveContainer>
        </ChartCard>

        <div className="rounded-xl border border-[#1f2330] bg-[#11131a] p-4 sm:p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">Eigenvalues (λ = σ²/N), SVD Singular Values &amp; Eigenvectors</h2>
          {loading || !pca ? (
            <LoadingSkeleton variant="table" rows={6} />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#1f2330] text-[#8b909c]">
                    <tr>
                      <th className="py-1.5 pr-3">Component</th>
                      <th className="py-1.5 pr-3">Eigenvalue λ</th>
                      <th className="py-1.5 pr-3">SVD σ</th>
                      <th className="py-1.5 pr-3">Variance %</th>
                      <th className="py-1.5">Cumulative %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#191c26]">
                    {pca.explained_variance_ratio.map((ev, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5 pr-3 font-semibold text-white">PC{idx + 1}</td>
                        <td className="py-1.5 pr-3 font-mono tabular-nums">{pca.eigenvalues?.[idx]?.toFixed(4) ?? '—'}</td>
                        <td className="py-1.5 pr-3 font-mono tabular-nums">{pca.svd_singular_values?.[idx]?.toFixed(4) ?? '—'}</td>
                        <td className="py-1.5 pr-3 tabular-nums">{(ev * 100).toFixed(1)}%</td>
                        <td className="py-1.5 tabular-nums">{((pca.cumulative_variance?.[idx] ?? ev) * 100).toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#1f2330] text-[#8b909c]">
                    <tr>
                      <th className="py-1.5 pr-3">Variable</th>
                      <th className="py-1.5 pr-3">SVD Vᵀ (PC1)</th>
                      <th className="py-1.5 pr-3">SVD Vᵀ (PC2)</th>
                      <th className="py-1.5 pr-3">Eigvec 1</th>
                      <th className="py-1.5">Eigvec 2</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#191c26]">
                    {pca.loadings.map((l) => (
                      <tr key={l.feature}>
                        <td className="py-1.5 pr-3 text-gray-300">{l.feature}</td>
                        <td className="py-1.5 pr-3 font-mono tabular-nums">{l.pc1.toFixed(3)}</td>
                        <td className="py-1.5 pr-3 font-mono tabular-nums">{l.pc2.toFixed(3)}</td>
                        <td className="py-1.5 pr-3 font-mono tabular-nums">{(l.eigvec_1 ?? l.pc1).toFixed(3)}</td>
                        <td className="py-1.5 font-mono tabular-nums">{(l.eigvec_2 ?? l.pc2).toFixed(3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
