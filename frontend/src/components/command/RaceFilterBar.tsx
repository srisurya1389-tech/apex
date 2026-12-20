import { Calendar, Clock, Disc, Flag, Layers, RefreshCw, User } from 'lucide-react';
import type { CircuitInfo, DataSourceMode, SessionOption, StintOption } from '../../types';

export interface RaceFilterBarProps {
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
  loading: boolean;
  onRefresh: () => void;
}

export function RaceFilterBar({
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
  loading,
  onRefresh,
}: RaceFilterBarProps) {
  const pillCls =
    'group min-w-0 flex items-center gap-2 rounded-lg border border-white/10 bg-[#151E2A] px-2.5 py-1.5 text-xs transition-colors hover:border-white/20 focus-within:border-[#E10600]/75';

  return (
    <section
      aria-label="Session Filter Toolbar"
      className="rounded-xl border border-white/10 bg-[#101722] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
    >
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:flex xl:flex-wrap items-center gap-2 w-full xl:flex-1 min-w-0">
        <label className={pillCls}>
          <Calendar className="h-3.5 w-3.5 text-[#9BA5B4] group-hover:text-[#FF3030] shrink-0 transition-colors" />
          <div className="flex flex-col leading-tight">
            <span className="text-[9px] font-mono uppercase tracking-wider text-[#9BA5B4]">Season</span>
            <select
              aria-label="Season"
              value={season}
              onChange={(e) => onChangeSeason(Number(e.target.value))}
              className="bg-transparent text-xs font-semibold text-[#F2F4F7] focus:outline-none cursor-pointer pr-1"
            >
              {seasons.map((yr) => (
                <option key={yr} value={yr} className="bg-[#101722] text-[#F2F4F7]">
                  {yr}
                </option>
              ))}
            </select>
          </div>
        </label>

        <label className={pillCls}>
          <Flag className="h-3.5 w-3.5 text-[#9BA5B4] group-hover:text-[#FF3030] shrink-0 transition-colors" />
          <div className="flex flex-col leading-tight min-w-0 flex-1">
            <span className="text-[9px] font-mono uppercase tracking-wider text-[#9BA5B4]">Race</span>
            <select
              aria-label="Race"
              value={event}
              onChange={(e) => onChangeEvent(e.target.value)}
              className="w-full min-w-0 bg-transparent text-xs font-semibold text-[#F2F4F7] focus:outline-none cursor-pointer sm:max-w-[160px] truncate"
            >
              {events.map((ev) => (
                <option key={ev.event} value={ev.event} className="bg-[#101722] text-[#F2F4F7]">
                  {ev.event}
                </option>
              ))}
            </select>
          </div>
        </label>

        <label className={pillCls}>
          <Clock className="h-3.5 w-3.5 text-[#9BA5B4] group-hover:text-[#FF3030] shrink-0 transition-colors" />
          <div className="flex flex-col leading-tight min-w-0 flex-1">
            <span className="text-[9px] font-mono uppercase tracking-wider text-[#9BA5B4]">Session</span>
            <select
              aria-label="Session"
              value={session}
              onChange={(e) => onChangeSession(e.target.value)}
              className="w-full min-w-0 bg-transparent text-xs font-semibold text-[#F2F4F7] focus:outline-none cursor-pointer pr-1"
            >
              {sessions.map((s) => (
                <option key={s.code} value={s.code} className="bg-[#101722] text-[#F2F4F7]">
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          </div>
        </label>

        <label className={pillCls}>
          <User className="h-3.5 w-3.5 text-[#9BA5B4] group-hover:text-[#FF3030] shrink-0 transition-colors" />
          <div className="flex flex-col leading-tight min-w-0 flex-1">
            <span className="text-[9px] font-mono uppercase tracking-wider text-[#9BA5B4]">Driver</span>
            <select
              aria-label="Driver"
              value={driver}
              onChange={(e) => onChangeDriver(e.target.value)}
              className="w-full min-w-0 bg-transparent text-xs font-mono font-semibold text-[#F2F4F7] focus:outline-none cursor-pointer pr-1"
            >
              {drivers.map((d) => (
                <option key={d} value={d} className="bg-[#101722] text-[#F2F4F7]">
                  {d}
                </option>
              ))}
            </select>
          </div>
        </label>

        <label className={pillCls}>
          <Disc className="h-3.5 w-3.5 text-[#9BA5B4] group-hover:text-[#FF3030] shrink-0 transition-colors" />
          <div className="flex flex-col leading-tight min-w-0 flex-1">
            <span className="text-[9px] font-mono uppercase tracking-wider text-[#9BA5B4]">Tyre Compound</span>
            <select
              aria-label="Tyre Compound"
              value={compound}
              onChange={(e) => onChangeCompound(e.target.value)}
              className="w-full min-w-0 bg-transparent text-xs font-semibold text-[#F2F4F7] focus:outline-none cursor-pointer pr-1"
            >
              <option value="ALL" className="bg-[#101722] text-[#F2F4F7]">All Compounds</option>
              <option value="SOFT" className="bg-[#101722] text-[#F2F4F7]">SOFT</option>
              <option value="MEDIUM" className="bg-[#101722] text-[#F2F4F7]">MEDIUM</option>
              <option value="HARD" className="bg-[#101722] text-[#F2F4F7]">HARD</option>
            </select>
          </div>
        </label>

        <label className={pillCls}>
          <Layers className="h-3.5 w-3.5 text-[#9BA5B4] group-hover:text-[#FF3030] shrink-0 transition-colors" />
          <div className="flex flex-col leading-tight min-w-0 flex-1">
            <span className="text-[9px] font-mono uppercase tracking-wider text-[#9BA5B4]">Stint</span>
            <select
              aria-label="Stint"
              value={String(stint)}
              onChange={(e) => onChangeStint(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
              className="w-full min-w-0 bg-transparent text-xs font-semibold text-[#F2F4F7] focus:outline-none cursor-pointer pr-1"
            >
              <option value="ALL" className="bg-[#101722] text-[#F2F4F7]">All Stints</option>
              {stints.map((st) => (
                <option key={st.stint} value={String(st.stint)} className="bg-[#101722] text-[#F2F4F7]">
                  S{st.stint} ({st.compound})
                </option>
              ))}
            </select>
          </div>
        </label>
      </div>

      <div className="flex items-center gap-2 shrink-0 ml-auto">
        <div
          className="inline-flex items-center rounded-lg border border-white/10 bg-[#151E2A] p-0.5 text-[11px]"
          role="group"
          aria-label="Data Source Mode"
        >
          <button
            type="button"
            onClick={() => onChangeSourceMode('simulated')}
            className={`rounded-md px-2.5 py-1 font-medium transition-all ${
              sourceMode === 'simulated'
                ? 'bg-[#E10600] text-white'
                : 'text-[#9BA5B4] hover:text-[#F2F4F7]'
            }`}
          >
            Simulated
          </button>
          <button
            type="button"
            onClick={() => onChangeSourceMode('fastf1')}
            className={`rounded-md px-2.5 py-1 font-medium transition-all ${
              sourceMode === 'fastf1'
                ? 'bg-[#E10600] text-white'
                : 'text-[#9BA5B4] hover:text-[#F2F4F7]'
            }`}
          >
            FastF1
          </button>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#151E2A] px-3 py-1.5 text-xs font-medium text-[#F2F4F7] hover:border-[#E10600]/65 hover:bg-[#1b2636] disabled:opacity-50 transition-colors"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#E10600] ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>
    </section>
  );
}
