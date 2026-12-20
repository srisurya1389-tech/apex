import { Component, ErrorInfo, lazy, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Film,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Tv,
  UserCheck,
  Video,
  X,
} from 'lucide-react';
import { CircuitMapSvg } from '../CircuitMapSvg';
import { RaceLibraryList } from './RaceLibraryList';
import { ReplayVideoPlayer } from './ReplayVideoPlayer';
import type {
  DataSourceMode,
  FootageRecording,
  ReplayCameraMode,
  ReplayFrame,
  ReplayLibraryItem,
  ReplayMode,
  ReplaySessionData,
} from '../../types';

const LazyReplay3DCanvas = lazy(() => import('./Replay3DCanvas'));

class ReplayWebGLErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  componentDidCatch(_e: Error, _info: ErrorInfo) {
    // Gracefully downgrade to lightweight 2D track outline
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function detectWebGL(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

export interface ReplayPanelProps {
  sourceMode: DataSourceMode;
  season: number;
  event: string;
  session: string;
  driver: string;
  compound: string;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onSelectLibraryRace: (season: number, event: string, session: string) => void;
}

const SPEED_OPTIONS = [0.5, 1, 1.5, 2];

export function ReplayPanel({
  sourceMode,
  season,
  event,
  session,
  driver,
  compound,
  isOpenMobile,
  onCloseMobile,
  onSelectLibraryRace,
}: ReplayPanelProps) {
  // Primary broadcast experience defaults cleanly to Recorded Footage Mode
  const [replayMode, setReplayMode] = useState<ReplayMode>('footage');
  const [cameraMode, setCameraMode] = useState<ReplayCameraMode>('chase');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [selectedLap, setSelectedLap] = useState<number>(1);
  const [sessionData, setSessionData] = useState<ReplaySessionData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [attachedRecordings, setAttachedRecordings] = useState<FootageRecording[]>([]);
  const [webglOk] = useState<boolean>(() => detectWebGL());

  const timeRef = useRef<number>(0);
  const [uiTimeS, setUiTimeS] = useState<number>(0);
  const [activeFrame, setActiveFrame] = useState<ReplayFrame | null>(null);

  // Load preprocessed replay metadata & recordings only when race/driver/source/lap changes (persists across routes)
  useEffect(() => {
    if (!event) return;
    let cancelled = false;
    setLoading(true);
    setError('');

    const q = new URLSearchParams({
      source: sourceMode,
      season: String(season),
      event,
      session,
      driver,
      lap: String(selectedLap),
    });

    fetch(`/api/replay/session?${q.toString()}`)
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.detail || 'Replay session unavailable');
        return body as ReplaySessionData;
      })
      .then((data) => {
        if (!cancelled) {
          setSessionData(data);
          timeRef.current = 0;
          setUiTimeS(0);
          setActiveFrame(data.frames?.[0] ?? null);
          setLoading(false);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setSessionData(null);
          setError(err.message);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [sourceMode, season, event, session, driver, selectedLap, timeRef]);

  const handleTimelineTick = useCallback((tS: number, frame: ReplayFrame | null) => {
    setUiTimeS(tS);
    if (frame) setActiveFrame(frame);
  }, []);

  const handleSeek = (tS: number) => {
    timeRef.current = tS;
    setUiTimeS(tS);
    if (sessionData?.frames?.length && sessionData.duration_s > 0) {
      const u = Math.max(0, Math.min(0.9999, tS / sessionData.duration_s));
      const idx = Math.min(sessionData.frames.length - 1, Math.floor(u * sessionData.frames.length));
      setActiveFrame(sessionData.frames[idx]);
    }
  };

  const handleReset = () => {
    handleSeek(0);
    setIsPlaying(true);
  };

  const handleLibrarySelect = (item: ReplayLibraryItem) => {
    onSelectLibraryRace(item.season, item.event, item.session);
  };

  const hasMatchingAttached = attachedRecordings.some(
    (r) =>
      r.available &&
      Boolean(r.video_source) &&
      r.season === season &&
      r.event.toLowerCase() === event.toLowerCase() &&
      r.session.toUpperCase() === session.toUpperCase() &&
      (r.driver.toUpperCase() === driver.toUpperCase() || r.driver.toUpperCase() === 'ALL')
  );
  const footageAvailable = Boolean(sessionData?.footage?.available || hasMatchingAttached);

  const activeCompound = compound === 'ALL' ? sessionData?.compound || 'MEDIUM' : compound;
  const durationS = sessionData?.duration_s && sessionData.duration_s > 0 ? sessionData.duration_s : 88;
  const fmtClock = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  const panelInner = (
    <div className="flex h-full flex-col bg-[#0c0e14] text-slate-100 p-3 gap-2.5">
      {/* Header & Fullscreen Toggle */}
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#ff1e2d] shadow-[0_0_8px_rgba(255,30,45,0.7)] shrink-0" />
            <span className="font-display text-[11px] font-bold tracking-wider text-white uppercase truncate">
              Race Replay Monitor
            </span>
          </div>
          <div className="mt-0.5 text-[10px] font-mono text-slate-400 truncate">
            {season} {event} · {session} · {driver}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            aria-label={isFullscreen ? 'Exit expanded monitor' : 'Expand monitor'}
            className="rounded-md border border-white/[0.1] bg-[#171b26] p-1.5 text-slate-300 hover:text-white hover:border-[#ff1e2d]/60 transition-colors"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close replay drawer"
            className="lg:hidden rounded-md border border-white/[0.1] bg-[#171b26] p-1.5 text-slate-300 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Mode Switcher: MODE A Recorded Footage (Primary) vs MODE B 3D Telemetry Replay */}
      <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/[0.08] bg-[#12151e] p-0.5 text-[10.5px]">
        <button
          type="button"
          onClick={() => setReplayMode('footage')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1 font-semibold transition-all ${
            replayMode === 'footage'
              ? 'bg-[#ff1e2d]/18 text-white border border-[#ff1e2d]/50'
              : 'text-slate-400 border border-transparent hover:text-white'
          }`}
        >
          <Film className="h-3 w-3" />
          <span>Footage</span>
        </button>
        <button
          type="button"
          onClick={() => setReplayMode('telemetry')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1 font-semibold transition-all ${
            replayMode === 'telemetry'
              ? 'bg-[#ff1e2d]/18 text-white border border-[#ff1e2d]/50'
              : 'text-slate-400 border border-transparent hover:text-white'
          }`}
        >
          <Tv className="h-3 w-3" />
          <span>3D Replay</span>
        </button>
      </div>

      {/* Honest Distinct Mode & Data Provenance Line */}
      <div className="flex items-center justify-between gap-2 rounded-md border border-white/[0.06] bg-[#12151e] px-2.5 py-1 text-[9.5px] font-mono">
        <span
          className={
            replayMode === 'footage'
              ? footageAvailable
                ? 'text-emerald-300 font-semibold'
                : 'text-amber-300 font-semibold'
              : sessionData?.source === 'fastf1' && !sessionData.fallback
                ? 'text-emerald-300 font-semibold'
                : 'text-amber-300 font-semibold'
          }
        >
          {replayMode === 'footage'
            ? footageAvailable
              ? 'RECORDED RACE FOOTAGE'
              : 'FOOTAGE NOT SUPPLIED'
            : sessionData?.source === 'fastf1' && !sessionData.fallback
              ? 'FASTF1 RECONSTRUCTED 3D'
              : 'SIMULATED TELEMETRY 3D'}
        </span>
        {replayMode === 'telemetry' && sessionData?.cached_replay && (
          <span className="text-[#7c8496]">CACHED</span>
        )}
      </div>

      {/* MODE A: Professional 16:9 Broadcast Video Player (zero 3D car rendered in Footage mode) */}
      {replayMode === 'footage' ? (
        <ReplayVideoPlayer
          season={season}
          event={event}
          session={session}
          driver={driver}
          footage={sessionData?.footage}
          attachedRecordings={attachedRecordings}
          playbackSpeed={playbackSpeed}
          onChangePlaybackSpeed={setPlaybackSpeed}
          onSwitchTo3D={() => setReplayMode('telemetry')}
        />
      ) : (
        /* MODE B: Reconstructed 3D Telemetry Replay */
        <div className="space-y-2">
          <div className="aspect-video w-full relative rounded-lg overflow-hidden border border-[#242938] bg-[#07090d]">
            {error ? (
              <div className="flex h-full flex-col items-center justify-center p-3 text-center text-[11px] text-red-300">
                <span>{error}</span>
              </div>
            ) : loading ? (
              <div className="flex h-full items-center justify-center text-[11px] font-mono text-[#8b909c]">
                Loading telemetry frames...
              </div>
            ) : webglOk ? (
              <ReplayWebGLErrorBoundary fallback={<CircuitMapSvg event={event} />}>
                <LazyReplay3DCanvas
                  sessionData={sessionData}
                  cameraMode={cameraMode}
                  compound={activeCompound}
                  isPlaying={isPlaying}
                  playbackSpeed={playbackSpeed}
                  timeRef={timeRef}
                  onTimelineTick={handleTimelineTick}
                />
              </ReplayWebGLErrorBoundary>
            ) : (
              <div className="h-full p-2">
                <CircuitMapSvg event={event} />
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1" role="group" aria-label="3D Camera View">
            {[
              { id: 'driver' as const, label: 'Driver', icon: UserCheck },
              { id: 'front' as const, label: 'Front', icon: Video },
              { id: 'chase' as const, label: 'Chase', icon: Camera },
            ].map((cam) => {
              const Icon = cam.icon;
              const active = cameraMode === cam.id;
              return (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => setCameraMode(cam.id)}
                  className={`inline-flex items-center justify-center gap-1 rounded-md border py-1 text-[10px] font-medium transition-colors ${
                    active
                      ? 'border-[#ff1e2d] bg-[#ff1e2d]/16 text-white'
                      : 'border-white/[0.08] bg-[#12151e] text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span>{cam.label}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-4 gap-1 rounded-lg border border-white/[0.08] bg-[#12151e] px-2 py-1.5 text-center font-mono">
            <div>
              <div className="text-[8.5px] text-slate-400">LAP</div>
              <div className="text-[11px] font-bold text-white tabular-nums">
                {activeFrame?.lap ?? selectedLap}/{sessionData?.total_laps ?? 52}
              </div>
            </div>
            <div>
              <div className="text-[8.5px] text-slate-400">SPEED</div>
              <div className="text-[11px] font-bold text-cyan-300 tabular-nums">
                {activeFrame?.speed_kmh != null ? `${Math.round(activeFrame.speed_kmh)}` : '—'}
              </div>
            </div>
            <div>
              <div className="text-[8.5px] text-slate-400">SECTOR</div>
              <div className="text-[11px] font-bold text-white">S{activeFrame?.sector ?? 1}</div>
            </div>
            <div>
              <div className="text-[8.5px] text-slate-400">THROT</div>
              <div className="text-[11px] font-bold text-emerald-400 tabular-nums">
                {activeFrame?.throttle_pct != null ? `${Math.round(activeFrame.throttle_pct)}%` : '—'}
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-white/[0.08] bg-[#12151e] px-2.5 py-2 space-y-1.5">
            <input
              type="range"
              min={0}
              max={durationS}
              step={0.1}
              value={uiTimeS}
              onChange={(e) => handleSeek(Number(e.target.value))}
              aria-label="Seek 3D replay timeline"
              className="w-full accent-[#ff1e2d] h-1 cursor-pointer block"
            />
            <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  aria-label={isPlaying ? 'Pause telemetry replay' : 'Play telemetry replay'}
                  className="rounded border border-white/[0.1] bg-[#171b26] p-1 text-white hover:border-[#ff1e2d]/60"
                >
                  {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  aria-label="Restart lap replay"
                  className="rounded border border-white/[0.1] bg-[#171b26] p-1 text-slate-300 hover:text-white"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
                <span className="text-slate-300 tabular-nums ml-0.5">
                  {fmtClock(uiTimeS)} / {fmtClock(durationS)}
                </span>
              </div>

              <div className="flex items-center gap-1">
                <select
                  aria-label="Replay lap number"
                  value={selectedLap}
                  onChange={(e) => setSelectedLap(Number(e.target.value))}
                  className="rounded border border-white/[0.1] bg-[#171b26] px-1 py-0.5 text-[10px] text-slate-200 focus:outline-none"
                >
                  {[1, 2, 5, 10, 15, 20].map((l) => (
                    <option key={l} value={l}>
                      L{l}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const idx = SPEED_OPTIONS.indexOf(playbackSpeed);
                    setPlaybackSpeed(SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length]);
                  }}
                  className="rounded border border-white/[0.1] bg-[#171b26] px-1.5 py-0.5 text-white hover:border-[#ff1e2d]/60"
                >
                  {playbackSpeed}x
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Historical Race Library */}
      {!isFullscreen && (
        <RaceLibraryList
          activeSeason={season}
          activeEvent={event}
          activeSession={session}
          activeDriver={driver}
          attachedRecordings={attachedRecordings}
          onSelectRace={handleLibrarySelect}
          onAttachRecording={(rec) => setAttachedRecordings((prev) => [...prev, rec])}
        />
      )}
    </div>
  );

  return (
    <>
      {isFullscreen && (
        <div className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-sm p-3 sm:p-6 flex items-center justify-center">
          <div className="w-full max-w-3xl max-h-[92vh] rounded-xl border border-[#2a3044] overflow-y-auto shadow-2xl">
            {panelInner}
          </div>
        </div>
      )}

      {isOpenMobile && !isFullscreen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Race Replay Monitor"
        className={`no-print fixed inset-y-0 right-0 z-50 w-[292px] xl:w-[312px] border-l border-white/[0.08] bg-[#0c0e14] transition-transform duration-200 lg:translate-x-0 ${
          isOpenMobile ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {panelInner}
      </aside>
    </>
  );
}
