import { Component, ErrorInfo, lazy, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Film,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Tv,
  UserCheck,
  Video,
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
  onSelectLibraryRace: (season: number, event: string, session: string) => void;
  className?: string;
}

const SPEED_OPTIONS = [0.5, 1, 1.5, 2];

export function ReplayPanel({
  sourceMode,
  season,
  event,
  session,
  driver,
  compound,
  onSelectLibraryRace,
  className,
}: ReplayPanelProps) {
  const [replayMode, setReplayMode] = useState<ReplayMode>('telemetry');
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
  }, [sourceMode, season, event, session, driver, selectedLap]);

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

  const totalLaps = sessionData?.total_laps ?? 52;
  const stepLap = (delta: number) => {
    setSelectedLap((prev) => Math.max(1, Math.min(totalLaps, prev + delta)));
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
    <div className="flex h-full flex-col text-[#F2F4F7] p-4 gap-3">
      {/* Header & Fullscreen Toggle */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#E10600] shrink-0" />
            <span className="font-display text-xs font-bold tracking-wider text-[#F2F4F7] uppercase truncate">
              Live Race View
            </span>
          </div>
          <div className="mt-0.5 text-[10.5px] font-mono text-[#9BA5B4] truncate">
            {season} {event} · {session} · {driver}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsFullscreen((f) => !f)}
          aria-label={isFullscreen ? 'Exit expanded monitor' : 'Expand monitor'}
          className="rounded-lg border border-white/10 bg-[#151E2A] p-1.5 text-[#9BA5B4] hover:text-[#F2F4F7] hover:border-[#E10600]/60 transition-colors shrink-0"
        >
          {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Mode Switcher: MODE A Recorded Footage vs MODE B 3D Telemetry Replay */}
      <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/10 bg-[#151E2A] p-0.5 text-[11px]">
        <button
          type="button"
          onClick={() => setReplayMode('footage')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 font-semibold transition-all ${
            replayMode === 'footage'
              ? 'bg-[#E10600] text-white shadow-sm'
              : 'text-[#9BA5B4] hover:text-[#F2F4F7]'
          }`}
        >
          <Film className="h-3.5 w-3.5" />
          <span>Footage</span>
        </button>
        <button
          type="button"
          onClick={() => setReplayMode('telemetry')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 font-semibold transition-all ${
            replayMode === 'telemetry'
              ? 'bg-[#E10600] text-white shadow-sm'
              : 'text-[#9BA5B4] hover:text-[#F2F4F7]'
          }`}
        >
          <Tv className="h-3.5 w-3.5" />
          <span>3D Replay</span>
        </button>
      </div>

      {/* Honest Provenance Status Line */}
      <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#080B10]/75 px-3 py-1.5 text-[10px] font-mono">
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
        <span className="text-[#9BA5B4] tabular-nums">
          Lap {activeFrame?.lap ?? selectedLap}/{totalLaps}
        </span>
      </div>

      {/* MODE A: Recorded Footage Player vs MODE B: Reconstructed 3D Replay */}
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
        <div className="space-y-2.5">
          <div className="aspect-video w-full relative rounded-xl overflow-hidden border border-white/10 bg-[#080B10]">
            {error ? (
              <div className="flex h-full flex-col items-center justify-center p-3 text-center text-xs text-rose-300">
                <span>{error}</span>
              </div>
            ) : loading ? (
              <div className="flex h-full items-center justify-center text-xs font-mono text-[#9BA5B4]">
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

          {/* 3 Camera Views: Driver View / Car View / Front View */}
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="3D Camera View">
            {[
              { id: 'driver' as const, label: 'Driver View', icon: UserCheck },
              { id: 'chase' as const, label: 'Car View', icon: Camera },
              { id: 'front' as const, label: 'Front View', icon: Video },
            ].map((cam) => {
              const Icon = cam.icon;
              const active = cameraMode === cam.id;
              return (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => setCameraMode(cam.id)}
                  className={`inline-flex items-center justify-center gap-1 rounded-lg border py-1.5 px-1.5 text-[10.5px] font-medium transition-colors ${
                    active
                      ? 'border-[#E10600] bg-[#E10600]/20 text-white'
                      : 'border-white/10 bg-[#151E2A] text-[#9BA5B4] hover:text-[#F2F4F7]'
                  }`}
                >
                  <Icon className="h-3 w-3 shrink-0" />
                  <span className="truncate">{cam.label}</span>
                </button>
              );
            })}
          </div>

          {/* Synchronized Telemetry Readout */}
          <div className="grid grid-cols-4 gap-1.5 rounded-lg border border-white/10 bg-[#151E2A] px-2.5 py-2 text-center font-mono">
            <div>
              <div className="text-[8.5px] text-[#9BA5B4]">LAP</div>
              <div className="text-[11px] font-bold text-[#F2F4F7] tabular-nums">
                {activeFrame?.lap ?? selectedLap}/{totalLaps}
              </div>
            </div>
            <div>
              <div className="text-[8.5px] text-[#9BA5B4]">SPEED</div>
              <div className="text-[11px] font-bold text-cyan-300 tabular-nums">
                {activeFrame?.speed_kmh != null ? `${Math.round(activeFrame.speed_kmh)}` : '—'}
              </div>
            </div>
            <div>
              <div className="text-[8.5px] text-[#9BA5B4]">SECTOR</div>
              <div className="text-[11px] font-bold text-[#F2F4F7]">S{activeFrame?.sector ?? 1}</div>
            </div>
            <div>
              <div className="text-[8.5px] text-[#9BA5B4]">THROT</div>
              <div className="text-[11px] font-bold text-emerald-400 tabular-nums">
                {activeFrame?.throttle_pct != null ? `${Math.round(activeFrame.throttle_pct)}%` : '—'}
              </div>
            </div>
          </div>

          {/* Timeline Progress Slider & Play/Pause/Prev/Next Controls */}
          <div className="rounded-lg border border-white/10 bg-[#151E2A] px-3 py-2.5 space-y-2">
            <input
              type="range"
              min={0}
              max={durationS}
              step={0.1}
              value={uiTimeS}
              onChange={(e) => handleSeek(Number(e.target.value))}
              aria-label="Seek 3D replay timeline"
              className="w-full accent-[#E10600] h-1 cursor-pointer block"
            />
            <div className="flex items-center justify-between gap-1 text-[10.5px] font-mono">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => stepLap(-1)}
                  disabled={selectedLap <= 1}
                  aria-label="Previous lap"
                  className="rounded-md border border-white/10 bg-[#101722] p-1 text-[#9BA5B4] hover:text-white disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  aria-label={isPlaying ? 'Pause telemetry replay' : 'Play telemetry replay'}
                  className="rounded-md border border-white/10 bg-[#E10600] p-1 text-white hover:bg-[#FF3030]"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => stepLap(1)}
                  disabled={selectedLap >= totalLaps}
                  aria-label="Next lap"
                  className="rounded-md border border-white/10 bg-[#101722] p-1 text-[#9BA5B4] hover:text-white disabled:opacity-40"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  aria-label="Restart lap replay"
                  className="rounded-md border border-white/10 bg-[#101722] p-1 text-[#9BA5B4] hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <span className="text-[#9BA5B4] tabular-nums ml-1">
                  {fmtClock(uiTimeS)} / {fmtClock(durationS)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  const idx = SPEED_OPTIONS.indexOf(playbackSpeed);
                  setPlaybackSpeed(SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length]);
                }}
                className="rounded-md border border-white/10 bg-[#101722] px-2 py-0.5 text-[#F2F4F7] hover:border-[#E10600]/60"
              >
                {playbackSpeed}x
              </button>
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
          <div className="w-full max-w-3xl max-h-[92vh] rounded-2xl border border-white/15 bg-[#101722] overflow-y-auto shadow-2xl">
            {panelInner}
          </div>
        </div>
      )}

      <section
        aria-label="Race Replay Monitor"
        className={`rounded-xl border border-white/10 bg-[#101722] overflow-hidden ${className || ''}`}
      >
        {panelInner}
      </section>
    </>
  );
}
