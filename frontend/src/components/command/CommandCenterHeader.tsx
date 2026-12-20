import { Menu, ShieldCheck, User, X } from 'lucide-react';
import type { StatusBadgeState } from '../../types';

export interface CommandCenterHeaderProps {
  season: number;
  seasons: number[];
  onChangeSeason: (season: number) => void;
  statusState: StatusBadgeState;
  statusMessage?: string;
  driver: string;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}

export function CommandCenterHeader({
  season,
  seasons,
  onChangeSeason,
  statusState,
  statusMessage,
  driver,
  sidebarOpen,
  onToggleSidebar,
}: CommandCenterHeaderProps) {
  const statusPill =
    statusState === 'connected'
      ? {
          dot: 'bg-emerald-400',
          cls: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
          label: 'FASTF1 LIVE',
        }
      : statusState === 'loading'
        ? {
            dot: 'bg-cyan-400 animate-pulse',
            cls: 'border-cyan-500/35 bg-cyan-500/10 text-cyan-200',
            label: 'SYNCING SESSION',
          }
        : statusState === 'fallback'
          ? {
              dot: 'bg-amber-400',
              cls: 'border-amber-400/40 bg-amber-500/12 text-amber-200',
              label: 'SIMULATED FALLBACK',
            }
          : statusState === 'unavailable'
            ? {
                dot: 'bg-[#FF3030]',
                cls: 'border-[#E10600]/45 bg-[#E10600]/15 text-rose-200',
                label: 'SOURCE UNAVAILABLE',
              }
            : {
                dot: 'bg-amber-400',
                cls: 'border-amber-400/35 bg-amber-500/10 text-amber-200',
                label: 'SIMULATED TELEMETRY',
              };

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#101722]/90 backdrop-blur-md px-4 py-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Toggle navigation"
          className="lg:hidden rounded-lg border border-white/10 bg-[#151E2A] p-2 text-[#F2F4F7] hover:border-white/20"
        >
          {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="h-4 w-[3px] rounded-full bg-[#E10600]" aria-hidden="true" />
            <h1 className="font-display text-sm sm:text-base font-bold tracking-[0.12em] uppercase text-[#F2F4F7] truncate">
              COMMAND CENTER
            </h1>
          </div>
          <p className="mt-0.5 pl-3 text-[11.5px] text-[#9BA5B4] truncate">
            Real-Time Insights. Maximum Performance.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
        <div
          title={statusMessage || statusPill.label}
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-mono font-semibold tracking-wider ${statusPill.cls}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${statusPill.dot}`} />
          <span>{statusPill.label}</span>
        </div>

        <div className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#151E2A] px-2.5 py-1 text-[10.5px] font-mono text-[#F2F4F7]">
          <svg viewBox="0 0 36 12" className="h-3 w-6" aria-hidden="true">
            <path d="M1 11 L9 1 L26 1 L22 5 L12 5 L7 11 Z" fill="#E10600" />
            <path d="M21 11 L29 1 L35 1 L27 11 Z" fill="#FF3030" />
          </svg>
          <span className="tracking-wider text-[#9BA5B4]">FIA PIT WALL</span>
        </div>

        <label className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#151E2A] px-2.5 py-1 text-xs">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#9BA5B4]">Season</span>
          <select
            aria-label="Header Season"
            value={season}
            onChange={(e) => onChangeSeason(Number(e.target.value))}
            className="bg-transparent font-mono text-xs font-semibold text-[#F2F4F7] focus:outline-none cursor-pointer"
          >
            {seasons.map((yr) => (
              <option key={yr} value={yr} className="bg-[#101722] text-[#F2F4F7]">
                {yr}
              </option>
            ))}
          </select>
        </label>

        <div
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#151E2A] px-2.5 py-1 text-xs"
          title="Active Engineer Session"
        >
          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#E10600]/20 border border-[#E10600]/45 text-[#FF3030]">
            <User className="h-3 w-3" />
          </div>
          <span className="font-mono text-[11px] font-semibold text-[#F2F4F7]">{driver}</span>
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 hidden sm:inline" />
        </div>
      </div>
    </header>
  );
}
