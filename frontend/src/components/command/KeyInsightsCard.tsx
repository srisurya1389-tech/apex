import { AlertTriangle, CheckCircle2, Flag, Lightbulb } from 'lucide-react';
import type { CompoundFit, DataSourceMode, DegradationAnalysis } from '../../types';

export interface SimPreviewSummary {
  fastest: string;
  results: { name: string; pit_stops: number; total_time: number }[];
  gaps: Record<string, number>;
}

export interface KeyInsightsCardProps {
  sourceMode: DataSourceMode;
  fallback?: boolean;
  degradation: DegradationAnalysis | null;
  activeFit: (CompoundFit & { compound: string }) | null;
  simPreview: SimPreviewSummary | null;
}

function fmtRaceTime(sec: number) {
  const hrs = Math.floor(sec / 3600);
  const rem = sec % 3600;
  const mins = Math.floor(rem / 60);
  const s = (rem % 60).toFixed(1).padStart(4, '0');
  return hrs > 0 ? `${hrs}:${String(mins).padStart(2, '0')}:${s}` : `${mins}:${s}`;
}

export function KeyInsightsCard({
  sourceMode,
  fallback,
  degradation,
  activeFit,
  simPreview,
}: KeyInsightsCardProps) {
  const isSimulated = fallback || sourceMode === 'simulated';
  const hasAdv = Boolean(degradation && !degradation.advanced.insufficient_samples);
  const advWarning = degradation?.advanced?.warning;

  return (
    <section className="h-full rounded-xl border border-white/10 bg-[#101722] p-4 sm:p-5 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span className="h-4 w-[3px] rounded-full bg-[#E10600] shrink-0" aria-hidden="true" />
            <Lightbulb className="h-4 w-4 text-amber-400 shrink-0" />
            <h2 className="font-display text-sm font-semibold text-[#F2F4F7]">Key Insights</h2>
          </div>
          <span className="rounded-md border border-white/10 bg-[#151E2A] px-2 py-0.5 text-[10px] font-mono text-[#9BA5B4]">
            {isSimulated ? 'SIMULATED' : 'FASTF1'}
          </span>
        </div>

        <ul className="space-y-2.5 text-xs text-[#F2F4F7]">
          <li className="rounded-lg border border-white/10 bg-[#151E2A] p-2.5 flex items-start gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
            <span className="leading-relaxed">
              {activeFit
                ? `${activeFit.compound} degradation slope is ${activeFit.k >= 0 ? '+' : ''}${activeFit.k.toFixed(3)}s/lap (R² ${activeFit.r2.toFixed(2)}, ${activeFit.n ?? degradation?.n_used ?? 0} laps).`
                : 'Degradation slope unavailable — select a compound or load more clean laps.'}
            </span>
          </li>

          <li className="rounded-lg border border-white/10 bg-[#151E2A] p-2.5 flex items-start gap-2">
            <Flag className="h-3.5 w-3.5 text-cyan-400 shrink-0 mt-0.5" />
            <span className="leading-relaxed">
              {simPreview
                ? `SIMULATION: ${simPreview.fastest} leads theoretical race time at ${fmtRaceTime(
                    Math.min(...simPreview.results.map((r) => r.total_time))
                  )}.`
                : 'Strategy comparison unavailable for current circuit parameters.'}
            </span>
          </li>

          <li className="rounded-lg border border-white/10 bg-[#151E2A] p-2.5 flex items-start gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#9BA5B4] shrink-0 mt-0.5" />
            <span className="leading-relaxed">
              {hasAdv && degradation
                ? `Multivariate OLS explains ${(degradation.advanced.r2 * 100).toFixed(1)}% of clean lap-time variance (${degradation.n_used}/${degradation.n_laps} non-outlier laps).`
                : 'Multivariate OLS unavailable — requires at least 6 clean observations.'}
            </span>
          </li>
        </ul>
      </div>

      {advWarning && (
        <div className="mt-3 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200 flex items-start gap-2">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
          <span className="line-clamp-2">{advWarning}</span>
        </div>
      )}
    </section>
  );
}
