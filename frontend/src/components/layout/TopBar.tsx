import { Calendar, Clock, Disc, Flag, Layers, Loader2, Menu, User, X } from 'lucide-react';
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
                dot: 'bg-[#E10600]',
                border: 'border-[#E10600]/45 bg-[#E10600]/12 text-rose-200',
                text: 'FASTF1 UNAVAILABLE',
              }
            : {
                dot: 'bg-amber-400',
                border: 'border-amber-400/35 bg-amber-500/10 text-amber-200',
                text: 'SIMULATED MODE',
              };

  const pillClass =
    'glass-standard group min-w-0 min-h-[44px] flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs focus-within:border-[#E10600]/70';

  return (
    <header className="no-print glass-strong sticky top-0 z-30 border-b border-white/10 px-3 sm:px-6 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-start lg:hidden">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Toggle navigation"
            className="pitwall-btn-ghost pitwall-btn-icon"
          >
            {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
          <span className="font-display text-xs font-bold tracking-wider text-[#F2F4F7]">
            APEX <span className="text-[#E10600]">TYRE LAB</span>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 xl:flex xl:flex-wrap items-center gap-2 w-full xl:flex-1 min-w-0">
          <label className={pillClass}>
            <Calendar className="h-3.5 w-3.5 text-[#9BA5B4] group-hover:text-[#F2F4F7] shrink-0 transition-colors" />
            <div className="flex flex-col leading-tight min-w-0 flex-1">
              <span className="text-[9.5px] font-mono uppercase tracking-wider text-[#9BA5B4]">Season</span>
              <select
                aria-label="Season"
                value={season}
                onChange={(e) => onChangeSeason(Number(e.target.value))}
                className="min-h-[24px] w-full min-w-0 bg-transparent text-xs font-semibold text-[#F2F4F7] focus:outline-none cursor-pointer pr-1"
              >
                {seasons.map((yr) => (
                  <option key={yr} value={yr} className="bg-[#101722] text-[#F2F4F7]">
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          </label>

          <label className={pillClass}>
            <Flag className="h-3.5 w-3.5 text-[#9BA5B4] group-hover:text-[#F2F4F7] shrink-0 transition-colors" />
            <div className="flex flex-col leading-tight min-w-0 flex-1">
              <span className="text-[9.5px] font-mono uppercase tracking-wider text-[#9BA5B4]">Grand Prix</span>
              <select
                aria-label="Race"
                value={event}
                onChange={(e) => onChangeEvent(e.target.value)}
                className="min-h-[24px] w-full min-w-0 bg-transparent text-xs font-semibold text-[#F2F4F7] focus:outline-none cursor-pointer truncate sm:max-w-[148px]"
              >
                {events.map((ev) => (
                  <option key={ev.event} value={ev.event} className="bg-[#101722] text-[#F2F4F7]">
                    {ev.event}
                  </option>
                ))}
              </select>
            </div>
          </label>

          <label className={pillClass}>
            <Clock className="h-3.5 w-3.5 text-[#9BA5B4] group-hover:text-[#F2F4F7] shrink-0 transition-colors" />
            <div className="flex flex-col leading-tight">
              <span className="text-[9.5px] font-mono uppercase tracking-wider text-[#9BA5B4]">Session</span>
              <select
                aria-label="Session"
                value={session}
                onChange={(e) => onChangeSession(e.target.value)}
                className="min-h-[24px] bg-transparent text-xs font-semibold text-[#F2F4F7] focus:outline-none cursor-pointer pr-1"
              >
                {sessions.map((s) => (
                  <option key={s.code} value={s.code} className="bg-[#101722] text-[#F2F4F7]">
                    {s.code}
                  </option>
                ))}
              </select>
            </div>
          </label>

          <label className={pillClass}>
            <User className="h-3.5 w-3.5 text-[#9BA5B4] group-hover:text-[#F2F4F7] shrink-0 transition-colors" />
            <div className="flex flex-col leading-tight">
              <span className="text-[9.5px] font-mono uppercase tracking-wider text-[#9BA5B4]">Driver</span>
              <select
                aria-label="Driver"
                value={driver}
                onChange={(e) => onChangeDriver(e.target.value)}
                className="min-h-[24px] bg-transparent text-xs font-semibold font-mono text-[#F2F4F7] focus:outline-none cursor-pointer pr-1"
              >
                {drivers.map((d) => (
                  <option key={d} value={d} className="bg-[#101722] text-[#F2F4F7]">
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </label>

          <label className={pillClass}>
            <Disc className="h-3.5 w-3.5 text-[#9BA5B4] group-hover:text-[#F2F4F7] shrink-0 transition-colors" />
            <div className="flex flex-col leading-tight">
              <span className="text-[9.5px] font-mono uppercase tracking-wider text-[#9BA5B4]">Compound</span>
              <select
                aria-label="Compound"
                value={compound}
                onChange={(e) => onChangeCompound(e.target.value)}
                className="min-h-[24px] bg-transparent text-xs font-semibold text-[#F2F4F7] focus:outline-none cursor-pointer pr-1"
              >
                <option value="ALL" className="bg-[#101722] text-[#F2F4F7]">All</option>
                <option value="SOFT" className="bg-[#101722] text-[#F2F4F7]">Soft</option>
                <option value="MEDIUM" className="bg-[#101722] text-[#F2F4F7]">Medium</option>
                <option value="HARD" className="bg-[#101722] text-[#F2F4F7]">Hard</option>
                {Array.from(new Set(stints.map((s) => s.compound)))
                  .filter((c) => !['SOFT', 'MEDIUM', 'HARD'].includes(c))
                  .map((c) => (
                    <option key={c} value={c} className="bg-[#101722] text-[#F2F4F7]">
                      {c}
                    </option>
                  ))}
              </select>
            </div>
          </label>

          <label className={pillClass}>
            <Layers className="h-3.5 w-3.5 text-[#9BA5B4] group-hover:text-[#F2F4F7] shrink-0 transition-colors" />
            <div className="flex flex-col leading-tight">
              <span className="text-[9.5px] font-mono uppercase tracking-wider text-[#9BA5B4]">Stint</span>
              <select
                aria-label="Stint"
                value={stint === 'ALL' ? 'ALL' : String(stint)}
                onChange={(e) => onChangeStint(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
                className="min-h-[24px] bg-transparent text-xs font-semibold text-[#F2F4F7] focus:outline-none cursor-pointer pr-1"
              >
                <option value="ALL" className="bg-[#101722] text-[#F2F4F7]">All</option>
                {stints.map((st) => (
                  <option key={st.stint} value={st.stint} className="bg-[#101722] text-[#F2F4F7]">
                    S{st.stint} ({st.compound})
                  </option>
                ))}
              </select>
            </div>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 w-full xl:w-auto shrink-0">
          <div
            className="glass-standard inline-flex items-center rounded-lg p-1 gap-1 text-[11px]"
            role="group"
            aria-label="Data Source Mode"
          >
            <button
              type="button"
              onClick={() => onChangeSourceMode('simulated')}
              className={`pitwall-btn-sm rounded-md font-medium transition-all ${
                sourceMode === 'simulated'
                  ? 'pitwall-btn-primary'
                  : 'pitwall-btn-ghost !border-transparent !bg-transparent'
              }`}
            >
              Simulated
            </button>
            <button
              type="button"
              onClick={() => onChangeSourceMode('fastf1')}
              className={`pitwall-btn-sm rounded-md font-medium transition-all ${
                sourceMode === 'fastf1'
                  ? 'pitwall-btn-primary'
                  : 'pitwall-btn-ghost !border-transparent !bg-transparent'
              }`}
            >
              FastF1
            </button>
          </div>

          <div
            title={statusMessage || badgeConfig.text}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 text-[10.5px] font-mono font-semibold tracking-wider ${badgeConfig.border}`}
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
