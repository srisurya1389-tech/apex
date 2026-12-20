import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Film,
  Loader2,
  Maximize2,
  Pause,
  Play,
  UserCheck,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { FootageRecording, ReplayCameraMode, ReplayFootageMeta } from '../../types';

interface ReplayVideoPlayerProps {
  season: number;
  event: string;
  session: string;
  driver: string;
  footage?: ReplayFootageMeta | null;
  attachedRecordings?: FootageRecording[];
  playbackSpeed: number;
  onChangePlaybackSpeed: (speed: number) => void;
  onSwitchTo3D: () => void;
}

const CAMERA_LABELS: Record<ReplayCameraMode, { label: string; short: string; icon: typeof Camera }> = {
  driver: { label: 'Driver / Onboard', short: 'Onboard', icon: UserCheck },
  front: { label: 'Front-facing', short: 'Front', icon: Video },
  chase: { label: 'Chase Camera', short: 'Chase', icon: Camera },
};

const SPEED_OPTIONS = [0.5, 1, 1.5, 2];

export function ReplayVideoPlayer({
  season,
  event,
  session,
  driver,
  footage,
  attachedRecordings = [],
  playbackSpeed,
  onChangePlaybackSpeed,
  onSwitchTo3D,
}: ReplayVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [selectedCamera, setSelectedCamera] = useState<ReplayCameraMode>('driver');
  const [isPlaying, setIsPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [videoError, setVideoError] = useState('');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);

  // Combine backend manifest recordings and user-attached session recordings for this GP/driver
  const availableRecordings = useMemo(() => {
    const merged = [...(footage?.recordings ?? []), ...attachedRecordings].filter(
      (r) =>
        r.available &&
        Boolean(r.video_source) &&
        r.season === season &&
        r.event.toLowerCase() === event.toLowerCase() &&
        r.session.toUpperCase() === session.toUpperCase() &&
        (r.driver.toUpperCase() === driver.toUpperCase() || r.driver.toUpperCase() === 'ALL')
    );
    const byCam = new Map<ReplayCameraMode, FootageRecording>();
    merged.forEach((r) => byCam.set(r.camera_angle, r));
    return byCam;
  }, [footage?.recordings, attachedRecordings, season, event, session, driver]);

  const availableAngles = useMemo(
    () => (['driver', 'front', 'chase'] as ReplayCameraMode[]).filter((ang) => availableRecordings.has(ang)),
    [availableRecordings]
  );

  // Ensure selectedCamera points only to an actually supplied recording angle
  useEffect(() => {
    if (availableAngles.length > 0 && !availableAngles.includes(selectedCamera)) {
      setSelectedCamera(availableAngles[0]);
    }
  }, [availableAngles, selectedCamera]);

  const activeRecording: FootageRecording | null = availableRecordings.get(selectedCamera) ?? null;

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(activeRecording?.duration_s ?? 0);
    setVideoError('');
  }, [season, event, session, driver, activeRecording?.video_source, activeRecording?.duration_s]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.playbackRate = playbackSpeed;
    v.volume = volume;
    v.muted = muted;
  }, [playbackSpeed, volume, muted, activeRecording?.video_source]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      void v.play().then(() => setIsPlaying(true)).catch(() => setVideoError('Playback blocked or unsupported video stream.'));
    } else {
      v.pause();
      setIsPlaying(false);
    }
  };

  const handleSeek = (val: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = val;
    }
    setCurrentTime(val);
  };

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else if (el.requestFullscreen) {
      void el.requestFullscreen();
    }
  };

  const fmtSec = (s: number) => {
    if (!Number.isFinite(s) || s < 0) return '00:00';
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  const totalDur = duration || activeRecording?.duration_s || 0;

  return (
    <div ref={containerRef} className="flex flex-col gap-2">
      {/* Strict 16:9 Motorsport Broadcast Monitor Frame */}
      <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-white/[0.08] bg-[#07090d]">
        {!activeRecording || !activeRecording.video_source || videoError ? (
          <div className="flex h-full w-full flex-col justify-between p-3">
            <div className="flex items-center justify-between gap-2 text-[9.5px] font-mono text-slate-400">
              <span className="inline-flex items-center gap-1 text-slate-300 shrink-0">
                <Film className="h-3 w-3 text-[#ff1e2d]" />
                <span>MONITOR STANDBY</span>
              </span>
              <span className="truncate">{season} · {event} · {driver}</span>
            </div>

            <div className="my-auto flex flex-col items-center text-center gap-1.5 px-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.1] bg-[#171b26] text-amber-300">
                <VideoOff className="h-4 w-4" />
              </div>
              <div className="font-display text-[11.5px] font-semibold text-white">
                {videoError ? 'Video File Missing or Unreadable' : 'Recorded Footage Unavailable'}
              </div>
              <p className="text-[10px] leading-relaxed text-slate-400 max-w-[235px]">
                {videoError ||
                  footage?.reason ||
                  'Attach an authorized local or stream recording below, or inspect reconstructed track motion in 3D Replay mode.'}
              </p>
            </div>

            <div className="flex items-center justify-between border-t border-white/[0.06] pt-1.5 text-[9.5px] font-mono">
              <span className="text-slate-500">16:9 BROADCAST READY</span>
              <button
                type="button"
                onClick={onSwitchTo3D}
                className="text-[#ff1e2d] hover:text-rose-400 font-semibold transition-colors"
              >
                Open 3D Replay →
              </button>
            </div>
          </div>
        ) : (
          <>
            {loading && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/70 text-[10.5px] font-mono text-slate-200 gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#ff1e2d]" />
                <span>Buffering footage...</span>
              </div>
            )}

            <video
              ref={videoRef}
              key={activeRecording.video_source}
              src={activeRecording.video_source}
              poster={activeRecording.thumbnail || undefined}
              className="h-full w-full object-contain bg-black cursor-pointer"
              onClick={togglePlay}
              onLoadStart={() => setLoading(true)}
              onWaiting={() => setLoading(true)}
              onCanPlay={() => setLoading(false)}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => {
                setDuration(e.currentTarget.duration || activeRecording.duration_s || 0);
                setLoading(false);
              }}
              onEnded={() => setIsPlaying(false)}
              onError={() => {
                setLoading(false);
                setVideoError(`Unable to load video file: ${activeRecording.video_source}`);
              }}
              playsInline
            />

            {/* Minimal Top Telemetry Overlay */}
            <div className="pointer-events-none absolute top-2 left-2 right-2 flex items-center justify-between text-[9.5px] font-mono">
              <span className="rounded bg-black/75 border border-white/10 px-1.5 py-0.5 text-white">
                {driver} · {CAMERA_LABELS[activeRecording.camera_angle].short.toUpperCase()}
              </span>
              {activeRecording.resolution && (
                <span className="rounded bg-black/75 border border-white/10 px-1.5 py-0.5 text-gray-300">
                  {activeRecording.resolution}
                </span>
              )}
            </div>

            {!isPlaying && !loading && (
              <button
                type="button"
                onClick={togglePlay}
                aria-label="Play recorded race footage"
                className="absolute inset-0 m-auto flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/65 text-white hover:border-[#e10600] hover:bg-[#e10600]/80 transition-colors"
              >
                <Play className="h-4 w-4 ml-0.5" />
              </button>
            )}
          </>
        )}
      </div>

      {/* Physical Camera Angle Selector (Strict: ONLY displays available camera streams) */}
      <div className="rounded-lg border border-white/[0.08] bg-[#12151e] px-2.5 py-1.5">
        {availableAngles.length === 0 ? (
          <div className="flex items-center justify-between text-[9.5px] font-mono text-slate-400">
            <span>CAMERA FEEDS</span>
            <span>None supplied for {driver}</span>
          </div>
        ) : (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[9.5px] font-mono text-slate-400">
              <span>CAMERA FEED</span>
              <span>
                {availableAngles.length === 1
                  ? `Only ${CAMERA_LABELS[availableAngles[0]].short} supplied`
                  : `${availableAngles.length} angles available`}
              </span>
            </div>
            <div className="flex flex-wrap gap-1" role="group" aria-label="Available recorded camera feeds">
              {availableAngles.map((ang) => {
                const cfg = CAMERA_LABELS[ang];
                const Icon = cfg.icon;
                const active = selectedCamera === ang;
                return (
                  <button
                    key={ang}
                    type="button"
                    onClick={() => setSelectedCamera(ang)}
                    className={`flex-1 min-w-[74px] inline-flex items-center justify-center gap-1 rounded border py-1 px-2 text-[10px] font-medium transition-colors ${
                      active
                        ? 'border-[#ff1e2d] bg-[#ff1e2d]/16 text-white'
                        : 'border-white/[0.08] bg-[#171b26] text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    <span>{cfg.short}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Video Player Transport Controls (Play/Pause, Seek, Volume, Speed, Fullscreen) */}
      <div className="rounded-lg border border-white/[0.08] bg-[#12151e] px-2.5 py-2 space-y-1.5">
        <input
          type="range"
          min={0}
          max={totalDur > 0 ? totalDur : 100}
          step={0.1}
          value={currentTime}
          disabled={!activeRecording?.video_source}
          onChange={(e) => handleSeek(Number(e.target.value))}
          aria-label="Seek recorded footage timeline"
          className="w-full accent-[#ff1e2d] h-1 cursor-pointer disabled:opacity-40 block"
        />
        <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!activeRecording?.video_source}
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pause footage' : 'Play footage'}
              className="rounded border border-white/[0.1] bg-[#171b26] p-1 text-white hover:border-[#ff1e2d]/60 disabled:opacity-40"
            >
              {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            </button>

            <span className="text-slate-300 tabular-nums">
              {fmtSec(currentTime)} / {fmtSec(totalDur)}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Unmute video' : 'Mute video'}
              className="rounded border border-white/[0.1] bg-[#171b26] p-1 text-slate-300 hover:text-white"
            >
              {muted || volume === 0 ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => {
                const v = Number(e.target.value);
                setVolume(v);
                setMuted(v === 0);
              }}
              aria-label="Video volume"
              className="w-10 accent-[#ff1e2d] h-1 cursor-pointer hidden sm:block"
            />
            <button
              type="button"
              onClick={() => {
                const idx = SPEED_OPTIONS.indexOf(playbackSpeed);
                onChangePlaybackSpeed(SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length]);
              }}
              title="Cycle video playback speed"
              className="rounded border border-white/[0.1] bg-[#171b26] px-1.5 py-0.5 text-white hover:border-[#ff1e2d]/60"
            >
              {playbackSpeed}x
            </button>
            <button
              type="button"
              disabled={!activeRecording?.video_source}
              onClick={toggleFullscreen}
              aria-label="Toggle video fullscreen"
              className="rounded border border-white/[0.1] bg-[#171b26] p-1 text-white hover:border-[#ff1e2d]/60 disabled:opacity-40"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
