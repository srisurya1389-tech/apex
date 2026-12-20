import { Calendar, Clock, Disc, Flag, Layers, Loader2, Menu, Tv, User, X } from 'lucide-react';
import { DataSourceMode, SessionOption, StatusBadgeState, CircuitInfo, StintOption } from '../../types';

interface TopBarProps {
  sourceMode: DataSourceMode;
  onChangeSourceMode: (mode: DataSourceMode) => void;
  season: number;
  onChangeSeason: (season: number) => void;
  seasons: number[];
  event: string;
  onChangeEvent: (event: string) => void;
  events: CircuitInfo[];
  session: string;
  onChangeSession: (session: string) => void;
  sessions: SessionOption[];
  driver: string;
  onChangeDriver: (driver: string) => void;
  drivers: string[];
  compound: string;
  onChangeCompound: (compound: string) => void;
  stint: string | number;
  onChangeStint: (stint: string | number) => void;
  stints: StintOption[];
  statusState: StatusBadgeState;
  statusMessage?: string;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onOpenReplay?: () => void;
}

export function TopBar({
  sourceMode,
  onChangeSourceMode,
  season,
  onChangeSeason,
  seasons,
  event,
  onChangeEvent,
  events,
  session,
  onChangeSession,
  sessions,
  driver,
  onChangeDriver,
  drivers,
  compound,
  onChangeCompound,
  stint,
  onChangeStint,
  stints,
  statusState,
  statusMessage,
  sidebarOpen,
  onToggleSidebar,
  onOpenReplay,
}: TopBarProps) {
  const badgeConfig =
    statusState === 'connected'
      ? {
          dot: 'bg-emerald-400',
          border: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
          text: 'FASTF1 CONNECTED',
        }
      : statusState === 'loading'
        ? {
            dot: 'bg-cyan-400',
            border: 'border-cyan-500/35 bg-cyan-500/10 text-cyan-200',
            text: 'LOADING SESSION...',
          }
        : statusState === 'fallback'
          ? {
              dot: 'bg-amber-400',
              border: 'border-amber-400/40 bg-amber-500/12 text-amber-200',
              text: 'SIMULATED FALLBACK',
            }
          : statusState === 'unavailable'
            ? {
                dot: 'bg-[#ff1e2d]',
                border: 'border-[#ff1e2d]/45 bg-[#ff1e2d]/12 text-rose-200',
                text: 'FASTF1 UNAVAILABLE',
              }
            : {
                dot: 'bg-amber-400',
                border: 'border-amber-400/35 bg-amber-500/10 text-amber-200',
                text: 'SIMULATED MODE',
              };

  const pillClass =
    'group min-w-0 flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#12151e] px-2.5 py-1.5 text-xs transition-colors hover:border-white/[0.16] focus-within:border-[#ff1e2d]/60';

  return (
    <header className="no-print sticky top-0 z-30 border-b border-white/[0.08] bg-[#090b0f]/92 backdrop-blur-md px-3 sm:px-6 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-start lg:hidden">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Toggle navigation"
            className="rounded-lg border border-white/[0.1] bg-[#171b26] p-2 text-slate-200 hover:text-white hover:border-white/20"
          >
            {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
          <span className="font-display text-xs font-bold tracking-wider text-white">
            APEX <span className="text-[#ff1e2d]">TYRE LAB</span>
          </span>
          {onOpenReplay && (
            <button
              type="button"
              onClick={onOpenReplay}
              aria-label="Open Race Replay Monitor"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#171b26] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:border-[#ff1e2d]/60"
            >
              <Tv className="h-3.5 w-3.5 text-[#ff1e2d]" />
              <span>Replay</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 xl:flex xl:flex-wrap items-center gap-2 w-full xl:flex-1 min-w-0">
          <label className={pillClass}>
            <Calendar className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-200 shrink-0 transition-colors" />
            <div className="flex flex-col leading-tight min-w-0 flex-1">
              <span className="text-[9.5px] font-mono uppercase tracking-wider text-slate-400">Season</span>
              <select
                aria-label="Season"
                value={season}
                onChange={(e) => onChangeSeason(Number(e.target.value))}
                className="w-full min-w-0 bg-transparent text-xs font-semibold text-slate-100 focus:outline-none cursor-pointer pr-1"
              >
                {seasons.map((yr) => (
                  <option key={yr} value={yr} className="bg-[#12151e] text-slate-100">
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          </label>

          <label className={pillClass}>
            <Flag className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-200 shrink-0 transition-colors" />
            <div className="flex flex-col leading-tight min-w-0 flex-1">
              <span className="text-[9.5px] font-mono uppercase tracking-wider text-slate-400">Grand Prix</span>
              <select
                aria-label="Race"
                value={event}
                onChange={(e) => onChangeEvent(e.target.value)}
                className="w-full min-w-0 bg-transparent text-xs font-semibold text-slate-100 focus:outline-none cursor-pointer truncate sm:max-w-[148px]"
              >
                {events.map((ev) => (
                  <option key={ev.event} value={ev.event} className="bg-[#12151e] text-slate-100">
                    {ev.event}
                  </option>
                ))}
              </select>
            </div>
          </label>

          <label className={pillClass}>
            <Clock className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-200 shrink-0 transition-colors" />
            <div className="flex flex-col leading-tight">
              <span className="text-[9.5px] font-mono uppercase tracking-wider text-slate-400">Session</span>
              <select
                aria-label="Session"
                value={session}
                onChange={(e) => onChangeSession(e.target.value)}
                className="bg-transparent text-xs font-semibold text-slate-100 focus:outline-none cursor-pointer pr-1"
              >
                {sessions.map((s) => (
                  <option key={s.code} value={s.code} className="bg-[#12151e] text-slate-100">
                    {s.code}
                  </option>
                ))}
              </select>
            </div>
          </label>

          <label className={pillClass}>
            <User className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-200 shrink-0 transition-colors" />
            <div className="flex flex-col leading-tight">
              <span className="text-[9.5px] font-mono uppercase tracking-wider text-slate-400">Driver</span>
              <select
                aria-label="Driver"
                value={driver}
                onChange={(e) => onChangeDriver(e.target.value)}
                className="bg-transparent text-xs font-semibold font-mono text-slate-100 focus:outline-none cursor-pointer pr-1"
              >
                {drivers.map((d) => (
                  <option key={d} value={d} className="bg-[#12151e] text-slate-100">
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </label>

          <label className={pillClass}>
            <Disc className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-200 shrink-0 transition-colors" />
            <div className="flex flex-col leading-tight">
              <span className="text-[9.5px] font-mono uppercase tracking-wider text-slate-400">Compound</span>
              <select
                aria-label="Compound"
                value={compound}
                onChange={(e) => onChangeCompound(e.target.value)}
                className="bg-transparent text-xs font-semibold text-slate-100 focus:outline-none cursor-pointer pr-1"
              >
                <option value="ALL" className="bg-[#12151e] text-slate-100">All</option>
                <option value="SOFT" className="bg-[#12151e] text-slate-100">Soft</option>
                <option value="MEDIUM" className="bg-[#12151e] text-slate-100">Medium</option>
                <option value="HARD" className="bg-[#12151e] text-slate-100">Hard</option>
                {Array.from(new Set(stints.map((s) => s.compound)))
                  .filter((c) => !['SOFT', 'MEDIUM', 'HARD'].includes(c))
                  .map((c) => (
                    <option key={c} value={c} className="bg-[#12151e] text-slate-100">
                      {c}
                    </option>
                  ))}
              </select>
            </div>
          </label>

          <label className={pillClass}>
            <Layers className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-200 shrink-0 transition-colors" />
            <div className="flex flex-col leading-tight">
              <span className="text-[9.5px] font-mono uppercase tracking-wider text-slate-400">Stint</span>
              <select
                aria-label="Stint"
                value={stint === 'ALL' ? 'ALL' : String(stint)}
                onChange={(e) => onChangeStint(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
                className="bg-transparent text-xs font-semibold text-slate-100 focus:outline-none cursor-pointer pr-1"
              >
                <option value="ALL" className="bg-[#12151e] text-slate-100">All</option>
                {stints.map((st) => (
                  <option key={st.stint} value={st.stint} className="bg-[#12151e] text-slate-100">
                    S{st.stint} ({st.compound})
                  </option>
                ))}
              </select>
            </div>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 w-full xl:w-auto shrink-0">
          <div
            className="inline-flex items-center rounded-lg border border-white/[0.08] bg-[#12151e] p-0.5 text-[11px]"
            role="group"
            aria-label="Data Source Mode"
          >
            <button
              type="button"
              onClick={() => onChangeSourceMode('simulated')}
              className={`rounded-md px-2.5 py-1 font-medium transition-all ${
                sourceMode === 'simulated'
                  ? 'bg-[#ff1e2d]/18 text-white border border-[#ff1e2d]/45 shadow-sm'
                  : 'text-slate-400 border border-transparent hover:text-slate-100'
              }`}
            >
              Simulated
            </button>
            <button
              type="button"
              onClick={() => onChangeSourceMode('fastf1')}
              className={`rounded-md px-2.5 py-1 font-medium transition-all ${
                sourceMode === 'fastf1'
                  ? 'bg-[#ff1e2d]/18 text-white border border-[#ff1e2d]/45 shadow-sm'
                  : 'text-slate-400 border border-transparent hover:text-slate-100'
              }`}
            >
              FastF1
            </button>
          </div>

          <div
            title={statusMessage || badgeConfig.text}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10.5px] font-mono font-semibold tracking-wider ${badgeConfig.border}`}
            aria-live="polite"
          >
            {statusState === 'loading' ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <span className={`h-2 w-2 rounded-full ${badgeConfig.dot}`} />
            )}
            <span>{badgeConfig.text}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
