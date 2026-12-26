import { useCallback, useEffect, useMemo, useState } from 'react';
import { FolderPlus, Layers, RefreshCw } from 'lucide-react';
import type {
  FootageRecording,
  ReplayAvailabilityStatus,
  ReplayCameraMode,
  ReplayLibraryItem,
} from '../../types';

interface RaceLibraryListProps {
  activeSeason: number;
  activeEvent: string;
  activeSession: string;
  activeDriver: string;
  attachedRecordings: FootageRecording[];
  onSelectRace: (item: ReplayLibraryItem) => void;
  onAttachRecording: (rec: FootageRecording) => void;
  expanded?: boolean;
}

const STATUS_BADGE: Record<ReplayAvailabilityStatus, { label: string; cls: string }> = {
  both: { label: 'Footage + 3D', cls: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300' },
  footage_only: { label: 'Footage Only', cls: 'border-sky-500/35 bg-sky-500/10 text-sky-300' },
  telemetry_only: { label: '3D Replay Only', cls: 'border-amber-400/30 bg-amber-500/10 text-amber-200' },
  unavailable: { label: 'Unavailable', cls: 'border-white/10 bg-white/5 text-[#6e7b8f]' },
};

const CAM_TAG: Record<ReplayCameraMode, string> = {
  driver: 'Onboard',
  front: 'Front',
  chase: 'Chase',
};

export function RaceLibraryList({
  activeSeason,
  activeEvent,
  activeSession,
  activeDriver,
  attachedRecordings,
  onSelectRace,
  onAttachRecording,
  expanded = false,
}: RaceLibraryListProps) {
  const [items, setItems] = useState<ReplayLibraryItem[]>([]);
  const [seasons, setSeasons] = useState<number[]>([2025, 2024, 2023, 2022]);
  const [seasonFilter, setSeasonFilter] = useState<number | 'ALL'>(activeSeason);
  const [loading, setLoading] = useState<boolean>(true);
  const [attachOpen, setAttachOpen] = useState<boolean>(false);

  const [formCam, setFormCam] = useState<ReplayCameraMode>('driver');
  const [formUrl, setFormUrl] = useState<string>('');
  const [formThumb, setFormThumb] = useState<string>('');
  const [formRes, setFormRes] = useState<string>('1920x1080');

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

  const mergedItems = useMemo(() => {
    return items
      .filter((item) => seasonFilter === 'ALL' || item.season === seasonFilter)
      .map((item) => {
        const localRecs = attachedRecordings.filter(
          (r) =>
            r.available &&
            Boolean(r.video_source) &&
            r.season === item.season &&
            r.event.toLowerCase() === item.event.toLowerCase() &&
            r.session.toUpperCase() === item.session.toUpperCase()
        );
        const allAvailableRecs = [...item.recordings.filter((r) => r.available && Boolean(r.video_source)), ...localRecs];
        const cams = (['driver', 'front', 'chase'] as ReplayCameraMode[]).filter((c) =>
          allAvailableRecs.some((r) => r.camera_angle === c)
        );
        const footageOk = allAvailableRecs.length > 0;
        const telOk = item.telemetry_replay_available;
        const status: ReplayAvailabilityStatus =
          footageOk && telOk ? 'both' : footageOk ? 'footage_only' : telOk ? 'telemetry_only' : 'unavailable';

        return {
          ...item,
          footage_available: footageOk,
          available_cameras: cams,
          availability_status: status,
        };
      });
  }, [items, seasonFilter, attachedRecordings]);

  return (
    <div
      className={`flex flex-col flex-1 min-h-0 border-t border-white/10 pt-2.5 ${
        expanded ? '' : 'max-h-[465px]'
      }`}
    >
      <div className="flex items-center justify-between gap-2 px-0.5 mb-2">
        <div className="flex items-center gap-1.5 text-[10.5px] font-mono uppercase tracking-wider text-[#F2F4F7] font-semibold">
          <Layers className="h-3 w-3 text-[#E10600]" />
          <span>Race Library ({mergedItems.length})</span>
        </div>

        <div className="flex items-center gap-1">
          <select
            aria-label="Filter race library by season"
            value={seasonFilter}
            onChange={(e) => setSeasonFilter(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
            className="rounded-md border border-white/10 bg-[#151E2A] px-1.5 py-0.5 text-[10px] font-mono text-[#F2F4F7] focus:outline-none"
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
            className="rounded-md border border-white/10 bg-[#151E2A] p-1 text-[#9BA5B4] hover:text-[#F2F4F7] hover:border-[#E10600]/60 transition-colors"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin text-[#E10600]' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => setAttachOpen((v) => !v)}
            title="Attach authorized footage source for active race"
            aria-label="Attach authorized footage source"
            className="rounded-md border border-white/10 bg-[#151E2A] p-1 text-[#9BA5B4] hover:text-[#F2F4F7] hover:border-[#E10600]/60 transition-colors"
          >
            <FolderPlus className="h-3 w-3" />
          </button>
        </div>
      </div>

      {attachOpen && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!formUrl.trim()) return;
            onAttachRecording({
              id: `${activeSeason}-${activeEvent}-${activeDriver}-${formCam}-${Date.now()}`,
              season: activeSeason,
              event: activeEvent,
              session: activeSession,
              driver: activeDriver,
              camera_angle: formCam,
              video_source: formUrl.trim(),
              thumbnail: formThumb.trim() || null,
              resolution: formRes.trim() || null,
              available: true,
            });
            setFormUrl('');
            setFormThumb('');
            setAttachOpen(false);
          }}
          className="mb-2 rounded-lg border border-white/10 bg-[#080B10] p-2 space-y-1.5 text-[10px]"
        >
          <div className="font-mono text-[#9BA5B4] truncate">
            Register Footage · {activeSeason} {activeEvent} ({activeDriver})
          </div>
          <div className="grid grid-cols-2 gap-1">
            <select
              value={formCam}
              onChange={(e) => setFormCam(e.target.value as ReplayCameraMode)}
              className="rounded border border-white/10 bg-[#151E2A] px-1.5 py-1 text-[#F2F4F7]"
            >
              <option value="driver">Driver / Onboard</option>
              <option value="front">Front-facing</option>
              <option value="chase">Chase Camera</option>
            </select>
            <input
              type="text"
              value={formRes}
              onChange={(e) => setFormRes(e.target.value)}
              placeholder="1920x1080"
              className="rounded border border-white/10 bg-[#151E2A] px-1.5 py-1 text-[#F2F4F7]"
            />
          </div>
          <input
            type="text"
            value={formUrl}
            onChange={(e) => setFormUrl(e.target.value)}
            placeholder="Video path or URL (.mp4 / .webm)"
            className="w-full rounded border border-white/10 bg-[#151E2A] px-2 py-1 text-[#F2F4F7]"
          />
          <div className="flex gap-1">
            <input
              type="text"
              value={formThumb}
              onChange={(e) => setFormThumb(e.target.value)}
              placeholder="Thumbnail URL (optional)"
              className="flex-1 min-w-0 rounded border border-white/10 bg-[#151E2A] px-2 py-1 text-[#F2F4F7]"
            />
            <button
              type="submit"
              className="rounded bg-[#E10600] px-2.5 py-1 font-semibold text-white hover:bg-[#FF3030] transition-colors"
            >
              Add
            </button>
          </div>
        </form>
      )}

      <div
        className={`flex-1 overflow-y-auto space-y-1.5 pr-1 ${
          expanded ? 'min-h-[200px]' : 'min-h-[180px] max-h-[420px]'
        }`}
      >
        {loading ? (
          <div className="space-y-1.5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-11 animate-pulse rounded-lg bg-[#151E2A] border border-white/10" />
            ))}
          </div>
        ) : mergedItems.length === 0 ? (
          <div className="rounded-lg border border-white/10 bg-[#151E2A] p-2.5 text-[10.5px] text-[#9BA5B4]">
            No library recordings match this filter.
          </div>
        ) : (
          mergedItems.map((item, idx) => {
            const isSelected = item.season === activeSeason && item.event === activeEvent;
            const badge = STATUS_BADGE[item.availability_status];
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

                <div className="mt-1 flex flex-wrap items-center justify-between gap-1">
                  <span className={`rounded border px-1.5 py-0.5 text-[9px] font-mono font-semibold ${badge.cls}`}>
                    {badge.label}
                  </span>

                  <div className="flex items-center gap-1 text-[9px] font-mono">
                    {item.available_cameras.length > 0 ? (
                      item.available_cameras.map((cam) => (
                        <span
                          key={cam}
                          className="rounded border border-white/10 bg-white/[0.04] px-1 py-0.5 text-[#F2F4F7]"
                        >
                          {CAM_TAG[cam]}
                        </span>
                      ))
                    ) : (
                      <span className="text-[#6e7b8f]">No footage</span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
