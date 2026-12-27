import { useCallback, useEffect, useMemo, useState } from 'react';
import { Layers, RefreshCw } from 'lucide-react';
import type { ReplayLibraryItem } from '../../types';

interface RaceLibraryListProps {
  activeSeason: number;
  activeEvent: string;
  activeSession: string;
  activeDriver: string;
  onSelectRace: (item: ReplayLibraryItem) => void;
  expanded?: boolean;
}

export function RaceLibraryList({
  activeSeason,
  activeEvent,
  activeSession,
  activeDriver,
  onSelectRace,
  expanded = false,
}: RaceLibraryListProps) {
  const [items, setItems] = useState<ReplayLibraryItem[]>([]);
  const [seasons, setSeasons] = useState<number[]>([2025, 2024, 2023, 2022]);
  const [seasonFilter, setSeasonFilter] = useState<number | 'ALL'>(activeSeason);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    setSeasonFilter(activeSeason);
  }, [activeSeason]);

  const fetchLibrary = useCallback(
    (signal?: { cancelled: boolean }) => {
      setLoading(true);
      fetch(`/api/replay/library?driver=${encodeURIComponent(activeDriver)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { seasons?: number[]; items?: ReplayLibraryItem[] } | null) => {
          if (signal?.cancelled) return;
          if (d) {
            if (d.seasons?.length) setSeasons(d.seasons);
            if (d.items) setItems(d.items);
          }
          setLoading(false);
        })
        .catch(() => {
          if (!signal?.cancelled) setLoading(false);
        });
    },
    [activeDriver]
  );

  useEffect(() => {
    const token = { cancelled: false };
    fetchLibrary(token);
    return () => {
      token.cancelled = true;
    };
  }, [fetchLibrary]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => seasonFilter === 'ALL' || item.season === seasonFilter);
  }, [items, seasonFilter]);

  return (
    <div
      className={`flex flex-col flex-1 min-h-0 border-t border-white/10 pt-2.5 ${
        expanded ? '' : 'max-h-[465px] xl:max-h-none'
      }`}
    >
      <div className="flex items-center justify-between gap-2 px-0.5 mb-2 shrink-0">
        <div className="flex items-center gap-1.5 text-[10.5px] font-mono uppercase tracking-wider text-[#F2F4F7] font-semibold">
          <Layers className="h-3 w-3 text-[#E10600]" />
          <span>Race Library ({filteredItems.length})</span>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            aria-label="Filter race library by season"
            value={seasonFilter}
            onChange={(e) => setSeasonFilter(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
            className="min-h-[28px] rounded-md border border-white/10 bg-[#151E2A] px-2 py-0.5 text-[10.5px] font-mono text-[#F2F4F7] focus:outline-none focus:border-[#E10600]/70"
          >
            <option value="ALL">All yrs</option>
            {seasons.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => fetchLibrary()}
            title="Refresh race library"
            aria-label="Refresh race library"
            className="pitwall-btn-ghost pitwall-btn-sm pitwall-btn-icon"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin text-[#E10600]' : ''}`} />
          </button>
        </div>
      </div>

      <div
        className={`flex-1 min-h-[180px] overflow-y-auto space-y-1.5 pr-1 ${
          expanded ? '' : 'max-h-[420px] xl:max-h-none'
        }`}
      >
        {loading ? (
          <div className="space-y-1.5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-11 animate-pulse rounded-lg bg-[#151E2A] border border-white/10" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="glass-standard rounded-lg p-2.5 text-[10.5px] text-[#9BA5B4]">
            No races match this season filter.
          </div>
        ) : (
          filteredItems.map((item, idx) => {
            const isSelected =
              item.season === activeSeason &&
              item.event === activeEvent &&
              item.session === activeSession;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectRace(item)}
                className={`w-full text-left rounded-lg border px-2.5 py-2 transition-colors ${
                  isSelected
                    ? 'border-[#E10600]/80 border-l-[3px] border-l-[#E10600] bg-[#E10600]/12'
                    : 'border-white/10 bg-[#151E2A]/85 hover:border-white/20 hover:bg-[#1b2636]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[11px] font-semibold text-[#F2F4F7] truncate">{item.event}</span>
                  <span className="shrink-0 font-mono text-[9.5px] text-[#9BA5B4]">
                    {item.season} · R{idx + 1} · {item.session} · {activeDriver}
                  </span>
                </div>

                <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[9px] font-mono">
                  <span
                    className={`rounded border px-1.5 py-0.5 font-semibold ${
                      item.telemetry_replay_available
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                        : 'border-white/10 bg-white/5 text-[#6e7b8f]'
                    }`}
                  >
                    {item.telemetry_replay_available ? '3D Simulator Ready' : 'Replay Unavailable'}
                  </span>

                  <span className="text-[#9BA5B4] truncate">
                    {item.length_km} km · {item.race_laps}L{item.fastf1_cached ? ' · Cached' : ''}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
