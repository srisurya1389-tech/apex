import { FormEvent, useMemo, useState } from 'react';
import { Bot, CornerDownLeft, Cpu, Gauge, ShieldAlert, Sparkles, TrendingDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import type {
  CircuitInfo,
  CompoundFit,
  DataSourceMode,
  DegradationAnalysis,
  LapRecord,
  PcaResponse,
  TelemetryLapData,
} from '../../types';
import type { SimPreviewSummary } from './KeyInsightsCard';

export interface AIPitWallAdvisorProps {
  sourceMode: DataSourceMode;
  fallback?: boolean;
  season: number;
  event: string;
  session: string;
  driver: string;
  compound: string;
  degradation: DegradationAnalysis | null;
  activeFit: (CompoundFit & { compound: string }) | null;
  laps: LapRecord[];
  pcaDrivers: PcaResponse | null;
  simPreview: SimPreviewSummary | null;
  telemetryLap: TelemetryLapData | null;
  circuit?: CircuitInfo;
  className?: string;
}

type PromptKey = 'cliff' | 'strategy' | 'drivers' | 'diagnostics';

interface AdvisorMessage {
  prompt: string;
  headline: string;
  bullets: string[];
  actionLabel: string;
  actionTo: string;
}

const QUICK_PROMPTS: { id: PromptKey; label: string; query: string }[] = [
  { id: 'cliff', label: 'Tyre Cliff & Slope', query: 'Analyse tyre cliff and degradation slope' },
  { id: 'strategy', label: 'Optimal Pit Window', query: 'Should we run a 1-stop or 2-stop strategy?' },
  { id: 'drivers', label: 'Field Pace (PCA)', query: 'How does the selected driver compare vs the field?' },
  { id: 'diagnostics', label: 'OLS & SVD Math Health', query: 'Check R², collinearity, residuals, and outliers' },
];

function fmtTime(sec: number): string {
  const hrs = Math.floor(sec / 3600);
  const rem = sec % 3600;
  const mins = Math.floor(rem / 60);
  const s = (rem % 60).toFixed(1).padStart(4, '0');
  return hrs > 0 ? `${hrs}:${String(mins).padStart(2, '0')}:${s}` : `${mins}:${s}`;
}

export function AIPitWallAdvisor({
  sourceMode,
  fallback,
  season,
  event,
  session,
  driver,
  compound,
  degradation,
  activeFit,
  laps,
  pcaDrivers,
  simPreview,
  telemetryLap,
  circuit,
  className,
}: AIPitWallAdvisorProps) {
  const [selectedChip, setSelectedChip] = useState<PromptKey>('cliff');
  const [customInput, setCustomInput] = useState<string>('');
  const [customQuery, setCustomQuery] = useState<string | null>(null);

  const isSimulated = Boolean(fallback || sourceMode === 'simulated');
  const sourceTag = isSimulated ? 'SIMULATED' : 'FASTF1 LIVE';

  const stats = useMemo(() => {
    const validLaps = laps.filter((l) => l.lap_time > 0);
    const avgLap = validLaps.length
      ? validLaps.reduce((acc, l) => acc + l.lap_time, 0) / validLaps.length
      : null;
    const validSpeeds = (telemetryLap?.speed_kmh || []).filter(
      (v): v is number => v !== null && v !== undefined && Number.isFinite(v)
    );
    const maxSpeed = validSpeeds.length ? Math.max(...validSpeeds) : null;
    const avgSpeed = validSpeeds.length
      ? validSpeeds.reduce((a, b) => a + b, 0) / validSpeeds.length
      : null;

    const compEntries = Object.entries(degradation?.per_compound_linear || {});
    const lowestSlope = compEntries.length
      ? compEntries.slice().sort((a, b) => a[1].k - b[1].k)[0]
      : null;

    const adv = degradation?.advanced;
    const b2 = adv?.coef?.['b2_L2'] ?? adv?.coef?.['b2_age_sq'] ?? null;

    const sortedSim = simPreview?.results
      ? simPreview.results.slice().sort((a, b) => a.total_time - b.total_time)
      : [];
    const runnerUpGap =
      sortedSim.length >= 2 ? sortedSim[1].total_time - sortedSim[0].total_time : null;

    const summaryDrivers = pcaDrivers?.driver_summary || [];
    const activeDriverRow = summaryDrivers.find((d) => d.driver === driver) || null;
    const fastestAvgDriver = summaryDrivers.length
      ? summaryDrivers.slice().sort((a, b) => a.avg_lap_time - b.avg_lap_time)[0]
      : null;

    return {
      cleanCount: degradation?.n_used ?? validLaps.length,
      avgLap,
      maxSpeed,
      avgSpeed,
      lowestSlope,
      b2,
      sortedSim,
      runnerUpGap,
      activeDriverRow,
      fastestAvgDriver,
    };
  }, [laps, telemetryLap, degradation, simPreview, pcaDrivers, driver]);

  const activeResponse = useMemo<AdvisorMessage>(() => {
    const queryText = (customQuery ?? QUICK_PROMPTS.find((q) => q.id === selectedChip)?.query ?? '').toLowerCase();

    // Route question deterministically across live telemetry, strategy, PCA, and math diagnostics
    if (
      queryText.includes('pit') ||
      queryText.includes('stop') ||
      queryText.includes('strategy') ||
      queryText.includes('undercut') ||
      queryText.includes('overcut')
    ) {
      const winner = stats.sortedSim[0];
      const runnerUp = stats.sortedSim[1];
      const pitLoss = circuit?.pit_loss_s;
      const raceLaps = circuit?.race_laps;
      return {
        prompt: customQuery || 'Optimal Strategy & Pit Window Analysis',
        headline: winner
          ? `SIMULATION recommends ${winner.name} (${winner.pit_stops} stops) at ${fmtTime(winner.total_time)}`
          : `Strategy simulation awaiting circuit & compound parameters for ${event}`,
        bullets: [
          winner && runnerUp && stats.runnerUpGap !== null
            ? `Projected race gap vs ${runnerUp.name} (${runnerUp.pit_stops} stops): +${stats.runnerUpGap.toFixed(2)}s across ${raceLaps ?? 'race'} laps (${sourceTag}).`
            : `No multi-strategy comparison preview loaded yet for ${season} ${event}.`,
          pitLoss != null
            ? `${event} baseline pit-lane delta is ~${pitLoss}s with circuit degradation multiplier ×${circuit?.deg_multiplier ?? 1.0}.`
            : 'Circuit pit-lane time loss is unavailable for this venue.',
          activeFit
            ? `Current ${activeFit.compound} wear slope k = ${activeFit.k >= 0 ? '+' : ''}${activeFit.k.toFixed(4)}s/lap (${activeFit.k > 0.055 ? 'supports earlier undercut / 2-stop offset' : 'supports longer opening stint'}).`
            : 'Load clean stint laps to calibrate slope-driven undercut thresholds.',
        ],
        actionLabel: 'Open Strategy Simulator',
        actionTo: '/strategy',
      };
    }

    if (
      queryText.includes('pca') ||
      queryText.includes('driver') ||
      queryText.includes('field') ||
      queryText.includes('compare') ||
      queryText.includes('pace')
    ) {
      const fieldVar = pcaDrivers?.explained_variance_ratio?.length
        ? ((pcaDrivers.explained_variance_ratio[0] + (pcaDrivers.explained_variance_ratio[1] || 0)) * 100).toFixed(1)
        : null;
      return {
        prompt: customQuery || 'Field Pace & PCA Driver Positioning',
        headline:
          stats.activeDriverRow && stats.fastestAvgDriver
            ? `${driver} averages ${stats.activeDriverRow.avg_lap_time.toFixed(3)}s (k = ${stats.activeDriverRow.deg_slope_k >= 0 ? '+' : ''}${stats.activeDriverRow.deg_slope_k.toFixed(3)}s/lap)`
            : `PCA driver comparison status for ${season} ${event} (${session})`,
        bullets: [
          stats.fastestAvgDriver
            ? `Field pace benchmark: ${stats.fastestAvgDriver.driver} leads clean average at ${stats.fastestAvgDriver.avg_lap_time.toFixed(3)}s (${pcaDrivers?.driver_summary?.length ?? 0} drivers indexed, ${sourceTag}).`
            : 'Multi-driver benchmark unavailable until session laps finish loading.',
          stats.activeDriverRow && stats.fastestAvgDriver
            ? `Pace delta for ${driver}: ${(stats.activeDriverRow.avg_lap_time - stats.fastestAvgDriver.avg_lap_time) >= 0 ? '+' : ''}${(stats.activeDriverRow.avg_lap_time - stats.fastestAvgDriver.avg_lap_time).toFixed(3)}s/lap across ${stats.activeDriverRow.n_laps} clean laps.`
            : `Selected driver ${driver} has ${stats.cleanCount} clean laps in current filter.`,
          fieldVar
            ? `SVD-based PCA captures ${fieldVar}% of driver variance on PC1–PC2 (${pcaDrivers?.loadings?.length ?? 0} metrics).`
            : 'Eigen / SVD variance breakdown available inside Performance Intelligence.',
        ],
        actionLabel: 'Inspect PCA & Matrix',
        actionTo: '/performance',
      };
    }

    if (
      queryText.includes('r²') ||
      queryText.includes('r2') ||
      queryText.includes('svd') ||
      queryText.includes('collinear') ||
      queryText.includes('outlier') ||
      queryText.includes('residual') ||
      queryText.includes('math') ||
      queryText.includes('diag')
    ) {
      const adv = degradation?.advanced;
      return {
        prompt: customQuery || 'OLS, SVD Pseudoinverse & Collinearity Audit',
        headline:
          degradation && !adv?.insufficient_samples
            ? `Multivariate OLS R² = ${adv?.r2.toFixed(3)} · Residual σ = ${(adv?.sigma ?? 0).toFixed(3)}s (${degradation.n_used}/${degradation.n_laps} clean laps)`
            : `Regression sample audit for ${driver} (${compound})`,
        bullets: [
          degradation
            ? `Outlier gate flagged ${degradation.n_outliers} anomalous lap(s) (pit in/out, SC/VSC, >3 MAD traffic), retaining ${degradation.n_used} clean observations (${sourceTag}).`
            : 'Waiting for regression output from backend degradation service.',
          adv?.warning || 'No severe multicollinearity warning reported on current design matrix.',
          degradation?.overall_linear
            ? `Linear OLS (T0 = ${degradation.overall_linear.T0.toFixed(3)}s ± ${(degradation.overall_linear.T0_se ?? 0).toFixed(3)}s, k = ${degradation.overall_linear.k >= 0 ? '+' : ''}${degradation.overall_linear.k.toFixed(4)} ± ${(degradation.overall_linear.k_se ?? 0).toFixed(4)}) solves XᵀX β = Xᵀy via SVD.`
            : 'Linear OLS fit requires at least 2 clean laps.',
        ],
        actionLabel: 'Inspect Fit & Residuals',
        actionTo: '/degradation',
      };
    }

    if (
      queryText.includes('speed') ||
      queryText.includes('throttle') ||
      queryText.includes('brake') ||
      queryText.includes('track') ||
      queryText.includes('circuit') ||
      queryText.includes('turn') ||
      queryText.includes('drs')
    ) {
      return {
        prompt: customQuery || 'Circuit Geometry & Telemetry Load Profile',
        headline: `${circuit?.circuit || event} — ${circuit ? `${circuit.length_km} km · ${circuit.downforce} Downforce` : 'Circuit Telemetry'}`,
        bullets: [
          circuit
            ? `Verified circuit layout: ${circuit.turns ?? 'Unavailable'} turns, ${circuit.drs_zones ?? 'Unavailable'} DRS zones, ~${circuit.pit_loss_s}s pit-lane delta.`
            : 'Circuit reference metadata is unavailable for this venue.',
          stats.maxSpeed !== null && stats.avgSpeed !== null
            ? `Fastest-lap telemetry trace peaks at ${stats.maxSpeed.toFixed(0)} km/h (lap mean ${stats.avgSpeed.toFixed(0)} km/h, ${sourceTag}).`
            : 'Detailed trace channels (speed, brake, throttle) can be inspected in Telemetry Lab.',
          stats.avgLap !== null
            ? `${driver} clean pace baseline: ${stats.avgLap.toFixed(3)}s across ${stats.cleanCount} valid laps.`
            : 'Clean lap baseline awaiting filter match.',
        ],
        actionLabel: 'Open Telemetry Lab',
        actionTo: '/telemetry',
      };
    }

    // Default: Tyre Cliff & Wear Slope Briefing
    const horizonLaps = activeFit && activeFit.k > 0.005 ? Math.round(1.0 / activeFit.k) : null;
    const quadraticTerm = stats.b2;
    return {
      prompt: customQuery || `Tyre Degradation Briefing · ${driver} (${compound === 'ALL' ? activeFit?.compound || 'ALL' : compound})`,
      headline: activeFit
        ? `${activeFit.compound} loses ${activeFit.k >= 0 ? '+' : ''}${(activeFit.k * 10).toFixed(2)}s per 10 laps (T0 = ${activeFit.T0.toFixed(3)}s, R² = ${activeFit.r2.toFixed(2)})`
        : `Awaiting clean stint regression for ${driver} (${event})`,
      bullets: [
        horizonLaps !== null
          ? `Estimated +1.00s pace-loss horizon: ~${horizonLaps} laps at current linear wear rate (${sourceTag}).`
          : 'Linear wear curve is flat or negative (fuel-burn mass effect dominates tyre wear on this stint).',
        quadraticTerm !== null
          ? `Quadratic curvature b2(L²) = ${quadraticTerm >= 0 ? '+' : ''}${quadraticTerm.toFixed(5)} s/lap² (${quadraticTerm > 0.001 ? 'accelerating late-stint cliff behavior detected' : 'progressive linear thermal wear'}).`
          : 'Quadratic curvature term b2(L²) requires multivariate OLS (n ≥ 6 clean laps).',
        stats.lowestSlope
          ? `Most durable fitted compound in session: ${stats.lowestSlope[0]} (${stats.lowestSlope[1].k >= 0 ? '+' : ''}${stats.lowestSlope[1].k.toFixed(4)}s/lap across ${stats.lowestSlope[1].n ?? '—'} laps).`
          : `Inspect compound curves and 95% Student-t bands in Tyre Degradation Lab.`,
      ],
      actionLabel: 'Open Degradation Lab',
      actionTo: '/degradation',
    };
  }, [customQuery, selectedChip, stats, event, season, session, driver, compound, activeFit, degradation, pcaDrivers, circuit, sourceTag]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = customInput.trim();
    if (!trimmed) return;
    setCustomQuery(trimmed);
  };

  const handleChipClick = (id: PromptKey) => {
    setSelectedChip(id);
    setCustomQuery(null);
  };

  return (
    <section
      aria-label="Interactive AI Pit-Wall Advisor"
      className={`rounded-xl border border-white/10 bg-[#101722] p-4 sm:p-5 flex flex-col justify-between gap-3.5 ${className || ''}`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="h-4 w-[3px] rounded-full bg-[#E10600] shrink-0" aria-hidden="true" />
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E10600]/40 bg-[#E10600]/12 text-[#FF3030] shrink-0">
            <Bot className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-sm font-semibold tracking-tight text-[#F2F4F7] truncate">
                AI Pit-Wall Race Engineer
              </h2>
              <span className="inline-flex items-center gap-1 rounded border border-[#E10600]/35 bg-[#E10600]/12 px-1.5 py-0.5 text-[9.5px] font-mono font-semibold text-[#FF3030]">
                <Sparkles className="h-2.5 w-2.5" />
                INTERACTIVE AI
              </span>
            </div>
            <p className="text-[11px] text-[#9BA5B4] truncate">
              Deterministic engineering Q&amp;A grounded in live OLS, PCA, telemetry &amp; race simulation outputs
            </p>
          </div>
        </div>

        <span
          className={`rounded-md border px-2 py-0.5 text-[10px] font-mono font-semibold shrink-0 ${
            isSimulated
              ? 'border-amber-400/35 bg-amber-500/10 text-amber-200'
              : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
          }`}
        >
          {sourceTag}
        </span>
      </div>

      {/* Quick Interactive Analysis Chips */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="AI Quick Prompts">
        {QUICK_PROMPTS.map((chip) => {
          const isActive = !customQuery && selectedChip === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => handleChipClick(chip.id)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-all ${
                isActive
                  ? 'border-[#E10600]/75 bg-[#E10600]/16 text-[#F2F4F7] shadow-sm'
                  : 'border-white/10 bg-[#151E2A] text-[#9BA5B4] hover:border-white/25 hover:text-[#F2F4F7]'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* AI Briefing Response Box */}
      <div className="flex-1 rounded-xl border border-white/10 bg-[#080B10]/85 p-3.5 space-y-2.5 flex flex-col justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#9BA5B4]">
              Query: {activeResponse.prompt}
            </span>
            <Link
              to={activeResponse.actionTo}
              className="text-[10.5px] font-mono font-semibold text-cyan-300 hover:text-cyan-200 transition-colors"
            >
              {activeResponse.actionLabel} →
            </Link>
          </div>

          <div className="text-xs sm:text-[13px] font-semibold text-[#F2F4F7] leading-snug">
            {activeResponse.headline}
          </div>

          <ul className="space-y-1.5 text-[11.5px] text-[#CBD5E1] leading-relaxed">
            {activeResponse.bullets.map((line, i) => (
              <li key={i} className="flex items-start gap-2 rounded-lg bg-[#151E2A]/75 border border-white/[0.06] px-2.5 py-1.5">
                <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[#E10600] shrink-0" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Live Compact Telemetry Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1.5 border-t border-white/[0.08] text-[10.5px] font-mono">
          <div className="rounded-md bg-[#151E2A] px-2.5 py-1.5 flex items-center justify-between gap-1">
            <span className="text-[#9BA5B4] inline-flex items-center gap-1">
              <TrendingDown className="h-3 w-3 text-[#E10600]" />
              SLOPE k
            </span>
            <span className="text-[#F2F4F7] font-semibold tabular-nums">
              {activeFit ? `${activeFit.k >= 0 ? '+' : ''}${activeFit.k.toFixed(3)}s` : '—'}
            </span>
          </div>
          <div className="rounded-md bg-[#151E2A] px-2.5 py-1.5 flex items-center justify-between gap-1">
            <span className="text-[#9BA5B4] inline-flex items-center gap-1">
              <Cpu className="h-3 w-3 text-cyan-400" />
              FIT R²
            </span>
            <span className="text-[#F2F4F7] font-semibold tabular-nums">
              {activeFit ? activeFit.r2.toFixed(3) : '—'}
            </span>
          </div>
          <div className="rounded-md bg-[#151E2A] px-2.5 py-1.5 flex items-center justify-between gap-1">
            <span className="text-[#9BA5B4] inline-flex items-center gap-1">
              <ShieldAlert className="h-3 w-3 text-amber-400" />
              CLEAN
            </span>
            <span className="text-[#F2F4F7] font-semibold tabular-nums">
              {degradation ? `${degradation.n_used}/${degradation.n_laps}` : '—'}
            </span>
          </div>
          <div className="rounded-md bg-[#151E2A] px-2.5 py-1.5 flex items-center justify-between gap-1">
            <span className="text-[#9BA5B4] inline-flex items-center gap-1">
              <Gauge className="h-3 w-3 text-emerald-400" />
              VMAX
            </span>
            <span className="text-[#F2F4F7] font-semibold tabular-nums">
              {stats.maxSpeed !== null ? `${stats.maxSpeed.toFixed(0)} km/h` : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* Interactive Question Bar */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={customInput}
          onChange={(e) => setCustomInput(e.target.value)}
          placeholder={`Ask AI Engineer about ${driver} pace, cliff, R², PCA, pit stops...`}
          aria-label="Ask AI Pit-Wall Engineer"
          className="pitwall-input flex-1 min-w-0 px-3 py-2 text-xs"
        />
        <button
          type="submit"
          className="pitwall-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs shrink-0"
        >
          <span>Ask AI</span>
          <CornerDownLeft className="h-3.5 w-3.5" />
        </button>
      </form>
    </section>
  );
}
