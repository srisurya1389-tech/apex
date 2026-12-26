import { ChevronDown, ChevronUp, Cpu, Lightbulb } from 'lucide-react';
import { useState } from 'react';

export interface EngineeringInsightItem {
  id: string;
  title: string;
  result: string;
  meaning: string;
  interpretation: string;
  model: string;
  assumptions: string;
  uncertainty?: string;
  tone?: 'red' | 'cyan' | 'emerald' | 'amber';
}

export interface EngineeringInsightsProps {
  title?: string;
  subtitle?: string;
  sourceLabel?: string;
  insights: EngineeringInsightItem[];
  defaultExpandDetails?: boolean;
  className?: string;
}

const TONE_BADGE: Record<NonNullable<EngineeringInsightItem['tone']>, string> = {
  red: 'border-[#E10600]/40 bg-[#E10600]/12 text-[#FF6B6B]',
  cyan: 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300',
  emerald: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
  amber: 'border-amber-400/35 bg-amber-500/10 text-amber-200',
};

export function EngineeringInsights({
  title = 'Engineering Insights & Model Basis',
  subtitle = 'Computed outcomes presented first; expand technical methodology and assumptions per metric',
  sourceLabel,
  insights,
  defaultExpandDetails = false,
  className,
}: EngineeringInsightsProps) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  if (!insights.length) return null;

  const toggleItem = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !(prev[id] ?? defaultExpandDetails) }));
  };

  return (
    <section
      aria-label={title}
      className={`telemetry-panel rounded-xl p-4 sm:p-5 space-y-3.5 ${className || ''}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="h-4 w-[3px] rounded-full bg-[#E10600] shrink-0" aria-hidden="true" />
          <Lightbulb className="h-4 w-4 text-amber-400 shrink-0" />
          <div className="min-w-0">
            <h2 className="font-display text-sm font-semibold tracking-tight text-[#F2F4F7] truncate">
              {title}
            </h2>
            {subtitle && <p className="text-[11px] text-[#9BA5B4] truncate">{subtitle}</p>}
          </div>
        </div>
        {sourceLabel && (
          <span className="rounded-md border border-white/10 bg-[#151E2A] px-2 py-0.5 text-[10px] font-mono text-[#9BA5B4] shrink-0">
            {sourceLabel}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {insights.map((item) => {
          const isOpen = expandedIds[item.id] ?? defaultExpandDetails;
          const badgeCls = TONE_BADGE[item.tone || 'cyan'];
          return (
            <div
              key={item.id}
              className="pitwall-subcard rounded-xl p-3.5 flex flex-col justify-between gap-2.5"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <h3 className="text-xs font-semibold text-[#F2F4F7]">{item.title}</h3>
                  <span className={`rounded border px-2 py-0.5 text-[10.5px] font-mono font-semibold tabular-nums ${badgeCls}`}>
                    {item.result}
                  </span>
                </div>

                <p className="text-xs text-[#CBD5E1] leading-relaxed">{item.meaning}</p>

                <div className="rounded-lg border border-white/[0.06] bg-[#080B10]/70 px-2.5 py-2 text-[11px] text-[#9BA5B4] leading-relaxed">
                  <span className="font-semibold text-[#F2F4F7]">Trackside Call: </span>
                  {item.interpretation}
                </div>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => toggleItem(item.id)}
                  aria-expanded={isOpen}
                  className="inline-flex w-full items-center justify-between gap-1.5 rounded-lg border border-white/10 bg-[#101722] px-2.5 py-1.5 text-[10.5px] font-mono text-[#9BA5B4] hover:border-white/20 hover:text-[#F2F4F7] transition-colors"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Cpu className="h-3 w-3 text-[#E10600]" />
                    <span>Technical Basis &amp; Assumptions</span>
                  </span>
                  {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>

                {isOpen && (
                  <div className="mt-2 rounded-lg border border-white/10 bg-[#080B10]/85 p-2.5 space-y-1.5 text-[11px] text-[#CBD5E1] leading-relaxed">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">Model: </span>
                      <span>{item.model}</span>
                    </div>
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-amber-300">Assumptions: </span>
                      <span>{item.assumptions}</span>
                    </div>
                    {item.uncertainty && (
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#9BA5B4]">Uncertainty: </span>
                        <span>{item.uncertainty}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
