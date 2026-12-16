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
            dot: 'bg-sky-400',
            border: 'border-sky-500/35 bg-sky-500/10 text-sky-200',
            text: 'LOADING SESSION...',
          }
        : statusState === 'fallback'
          ? {
              dot: 'bg-amber-400',
              border: 'border-amber-400/45 bg-amber-500/15 text-amber-200',
              text: 'SIMULATED FALLBACK',
            }
          : statusState === 'unavailable'
            ? {
                dot: 'bg-[#e10600]',
                border: 'border-[#e10600]/45 bg-[#e10600]/15 text-red-300',
                text: 'FASTF1 UNAVAILABLE',
              }
            : {
                dot: 'bg-amber-400',
                border: 'border-amber-400/35 bg-amber-500/10 text-amber-200',
                text: 'SIMULATED MODE',
              };

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[#1c2130] bg-[#08090e]/95 backdrop-blur px-3 sm:px-6 py-2.5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-start lg:hidden">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Toggle navigation"
            className="rounded-lg border border-[#242938] bg-[#141720] p-2 text-gray-200 hover:text-white"
          >
            {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
          <span className="text-xs font-extrabold tracking-wider text-white">
            APEX <span className="text-[#e10600]">TYRE LAB</span>
          </span>
          {onOpenReplay && (
            <button
              type="button"
              onClick={onOpenReplay}
              aria-label="Open Race Replay Monitor"
              className="inline-flex items-center gap-1 rounded-lg border border-[#242938] bg-[#141720] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:border-[#e10600]/60"
            >
              <Tv className="h-3.5 w-3.5 text-[#e10600]" />
              <span>Replay</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 xl:flex xl:flex-wrap items-center gap-2 w-full xl:flex-1 min-w-0">
          <label className="min-w-0 flex items-center gap-2 rounded-lg border border-[#1f2330] bg-[#11131a] px-2.5 py-1.5 text-xs">
            <Calendar className="h-3.5 w-3.5 text-[#8b909c] shrink-0" />
            <div className="flex flex-col leading-tight min-w-0 flex-1">
              <span className="text-[10px] text-[#8b909c]">Season</span>
              <select
                aria-label="Season"
                value={season}
                onChange={(e) => onChangeSeason(Number(e.target.value))}
                className="w-full min-w-0 bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer pr-1"
              >
                {seasons.map((yr) => (
                  <option key={yr} value={yr} className="bg-[#11131a]">
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          </label>

          <label className="min-w-0 flex items-center gap-2 rounded-lg border border-[#1f2330] bg-[#11131a] px-2.5 py-1.5 text-xs">
            <Flag className="h-3.5 w-3.5 text-[#8b909c] shrink-0" />
            <div className="flex flex-col leading-tight min-w-0 flex-1">
              <span className="text-[10px] text-[#8b909c]">Race</span>
              <select
                aria-label="Race"
                value={event}
                onChange={(e) => onChangeEvent(e.target.value)}
                className="w-full min-w-0 bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer truncate sm:max-w-[140px]"
              >
                {events.map((ev) => (
                  <option key={ev.event} value={ev.event} className="bg-[#11131a]">
                    {ev.event}
                  </option>
                ))}
              </select>
            </div>
          </label>

          <label className="flex items-center gap-2 rounded-lg border border-[#1f2330] bg-[#11131a] px-2.5 py-1.5 text-xs">
            <Clock className="h-3.5 w-3.5 text-[#8b909c] shrink-0" />
            <div className="flex flex-col leading-tight">
              <span className="text-[10px] text-[#8b909c]">Session</span>
              <select
                aria-label="Session"
                value={session}
                onChange={(e) => onChangeSession(e.target.value)}
                className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer pr-1"
              >
                {sessions.map((s) => (
                  <option key={s.code} value={s.code} className="bg-[#11131a]">
                    {s.code}
                  </option>
                ))}
              </select>
            </div>
          </label>

          <label className="flex items-center gap-2 rounded-lg border border-[#1f2330] bg-[#11131a] px-2.5 py-1.5 text-xs">
            <User className="h-3.5 w-3.5 text-[#8b909c] shrink-0" />
            <div className="flex flex-col leading-tight">
              <span className="text-[10px] text-[#8b909c]">Driver</span>
              <select
                aria-label="Driver"
                value={driver}
                onChange={(e) => onChangeDriver(e.target.value)}
                className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer pr-1"
              >
                {drivers.map((d) => (
                  <option key={d} value={d} className="bg-[#11131a]">
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </label>

          <label className="flex items-center gap-2 rounded-lg border border-[#1f2330] bg-[#11131a] px-2.5 py-1.5 text-xs">
            <Disc className="h-3.5 w-3.5 text-[#8b909c] shrink-0" />
            <div className="flex flex-col leading-tight">
              <span className="text-[10px] text-[#8b909c]">Compound</span>
              <select
                aria-label="Compound"
                value={compound}
                onChange={(e) => onChangeCompound(e.target.value)}
                className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer pr-1"
              >
                <option value="ALL" className="bg-[#11131a]">All</option>
                <option value="SOFT" className="bg-[#11131a]">Soft</option>
                <option value="MEDIUM" className="bg-[#11131a]">Medium</option>
                <option value="HARD" className="bg-[#11131a]">Hard</option>
                {Array.from(new Set(stints.map((s) => s.compound)))
                  .filter((c) => !['SOFT', 'MEDIUM', 'HARD'].includes(c))
                  .map((c) => (
                    <option key={c} value={c} className="bg-[#11131a]">
                      {c}
                    </option>
                  ))}
              </select>
            </div>
          </label>

          <label className="flex items-center gap-2 rounded-lg border border-[#1f2330] bg-[#11131a] px-2.5 py-1.5 text-xs">
            <Layers className="h-3.5 w-3.5 text-[#8b909c] shrink-0" />
            <div className="flex flex-col leading-tight">
              <span className="text-[10px] text-[#8b909c]">Stint</span>
              <select
                aria-label="Stint"
                value={stint === 'ALL' ? 'ALL' : String(stint)}
                onChange={(e) => onChangeStint(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
                className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer pr-1"
              >
                <option value="ALL" className="bg-[#11131a]">All</option>
                {stints.map((st) => (
                  <option key={st.stint} value={st.stint} className="bg-[#11131a]">
                    S{st.stint} ({st.compound})
                  </option>
                ))}
              </select>
            </div>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 w-full xl:w-auto shrink-0">
          <div
            className="inline-flex items-center rounded-lg border border-[#1f2330] bg-[#11131a] p-0.5 text-[11px]"
            role="group"
            aria-label="Data Source Mode"
          >
            <button
              type="button"
              onClick={() => onChangeSourceMode('simulated')}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                sourceMode === 'simulated'
                  ? 'bg-[#2a0d10] text-white border border-[#e10600]/45'
                  : 'text-[#8b909c] hover:text-white'
              }`}
            >
              Simulated
            </button>
            <button
              type="button"
              onClick={() => onChangeSourceMode('fastf1')}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                sourceMode === 'fastf1'
                  ? 'bg-[#2a0d10] text-white border border-[#e10600]/45'
                  : 'text-[#8b909c] hover:text-white'
              }`}
            >
              FastF1
            </button>
          </div>

          <div
            title={statusMessage || badgeConfig.text}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold tracking-wide ${badgeConfig.border}`}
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