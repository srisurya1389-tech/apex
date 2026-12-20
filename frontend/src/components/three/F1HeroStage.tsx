import { Component, ErrorInfo, lazy, ReactNode, Suspense, useEffect, useState } from 'react';
import { Camera, Eye, Pause, Play, RotateCcw } from 'lucide-react';
import { CircuitMapSvg } from '../CircuitMapSvg';
import type { CircuitInfo, CircuitTrackData, DataSourceMode } from '../../types';
import type { TelemetryHudSample } from './F1HeroCanvas';

const LazyF1HeroCanvas = lazy(() => import('./F1HeroCanvas'));

class WebGLErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  componentDidCatch(_err: Error, _info: ErrorInfo) {
    // Gracefully downgrade to 2D GeoJSON track visualization
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function detectWebGL(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

export interface F1HeroStageProps {
  event: string;
  driver: string;
  session: string;
  compound: string;
  sourceMode: DataSourceMode;
  fallback?: boolean;
  circuit?: CircuitInfo;
}

export function F1HeroStage({
  event,
  driver,
  session,
  compound,
  sourceMode,
  fallback,
  circuit,
}: F1HeroStageProps) {
  const [track, setTrack] = useState<CircuitTrackData | null>(null);
  const [webglSupported] = useState<boolean>(() => detectWebGL());
  const [preferLightweight, setPreferLightweight] = useState<boolean>(true);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(1);
  const [cameraMode, setCameraMode] = useState<'chase' | 'orbit'>('chase');
  const [resetNonce, setResetNonce] = useState<number>(0);
  const [hud, setHud] = useState<TelemetryHudSample>({ progressPct: 0, speedKmh: 224, sector: 1 });

  useEffect(() => {
    if (!event) return;
    let cancelled = false;
    fetch(`/api/circuit/track?source=simulated&event=${encodeURIComponent(event)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: CircuitTrackData | null) => {
        if (!cancelled) setTrack(d);
      })
      .catch(() => {
        if (!cancelled) setTrack(null);
      });
    return () => {
      cancelled = true;
    };
  }, [event]);

  const activeCompound = compound === 'ALL' ? 'MEDIUM' : compound;
  const use3D = webglSupported && !preferLightweight;

  const twoDFallback = (
    <div className="h-full w-full p-3 flex flex-col justify-between gap-2">
      <div className="flex items-center justify-between text-[10px] font-mono text-[#94a3b8] px-0.5">
        <span>DRV <strong className="text-white">{driver}</strong> · {session} · <strong className="text-amber-300">{activeCompound}</strong></span>
        {circuit && <span>{circuit.length_km} km</span>}
      </div>
      <div className="flex-1 min-h-0">
        <CircuitMapSvg event={event} />
      </div>
    </div>
  );

  return (
    <div className="telemetry-panel relative overflow-hidden rounded-xl min-h-[270px] sm:h-[310px] flex flex-col">
      {/* Top HUD Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-[#0d1017]/90 px-3.5 py-2 text-[11px]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-2 w-2 rounded-full bg-[#ff1e2d] shadow-[0_0_8px_rgba(255,30,45,0.65)] shrink-0" />
          <span className="font-display font-semibold text-white truncate">
            3D Telemetry Stage · {event}
          </span>
          <span className="hidden sm:inline-flex items-center rounded border border-amber-400/35 bg-amber-500/10 px-1.5 py-0.5 text-[9.5px] font-mono font-semibold text-amber-200">
            {fallback || sourceMode === 'simulated' ? 'SIMULATED DEMO' : 'TRACK PATH DEMO'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {use3D && (
            <>
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] bg-[#171b26] px-2 py-1 text-[10.5px] font-medium text-slate-200 hover:border-[#ff1e2d]/60 hover:text-white transition-colors"
                title={isPlaying ? 'Pause in pit/idle state' : 'Resume circuit lap'}
              >
                {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                <span>{isPlaying ? 'Idle' : 'Drive'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSpeedMultiplier((s) => (s === 1 ? 2 : s === 2 ? 0.5 : 1))}
                className="rounded-md border border-white/[0.1] bg-[#171b26] px-2 py-1 text-[10.5px] font-mono text-slate-200 hover:border-[#ff1e2d]/60 transition-colors"
                title="Cycle animation playback speed"
              >
                {speedMultiplier}x
              </button>

              <button
                type="button"
                onClick={() => setCameraMode((m) => (m === 'chase' ? 'orbit' : 'chase'))}
                className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] bg-[#171b26] px-2 py-1 text-[10.5px] font-medium text-slate-200 hover:border-[#ff1e2d]/60 transition-colors"
                title="Switch between Chase and Overview Orbit camera"
              >
                <Camera className="h-3 w-3 text-cyan-400" />
                <span>{cameraMode === 'chase' ? 'Chase' : 'Orbit'}</span>
              </button>

              <button
                type="button"
                onClick={() => setResetNonce((n) => n + 1)}
                className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] bg-[#171b26] px-2 py-1 text-[10.5px] font-medium text-slate-200 hover:border-[#ff1e2d]/60 transition-colors"
                title="Reset camera view"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setPreferLightweight((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] bg-[#171b26] px-2 py-1 text-[10.5px] font-medium text-slate-300 hover:text-white transition-colors"
            title="Toggle lightweight 2D track view"
          >
            <Eye className="h-3 w-3" />
            <span>{use3D ? '2D' : '3D'}</span>
          </button>
        </div>
      </div>

      {/* Main 3D Stage or Non-WebGL / Lightweight Fallback */}
      <div className="relative flex-1 min-h-0 bg-[#090b0f]">
        {use3D ? (
          <WebGLErrorBoundary fallback={twoDFallback}>
            <Suspense
              fallback={
                <div className="flex h-full w-full items-center justify-center text-xs font-mono text-[#8b909c]">
                  Initializing 3D Track &amp; Race Car Geometry...
                </div>
              }
            >
              <LazyF1HeroCanvas
                track={track}
                compound={activeCompound}
                isPlaying={isPlaying}
                speedMultiplier={speedMultiplier}
                cameraMode={cameraMode}
                resetNonce={resetNonce}
                onHudUpdate={setHud}
              />
            </Suspense>

            {/* Bottom Left Telemetry Overlay (3D mode only) */}
            <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex flex-wrap items-end justify-between gap-2 text-[10.5px] font-mono">
              <div className="rounded-lg border border-white/10 bg-[#090b10]/85 px-2.5 py-1.5 backdrop-blur-sm flex items-center gap-3 text-gray-200">
                <span>
                  DRV <strong className="text-white">{driver}</strong>
                </span>
                <span>
                  SES <strong className="text-white">{session}</strong>
                </span>
                <span>
                  CMP <strong className="text-amber-300">{activeCompound}</strong>
                </span>
                {circuit && (
                  <span className="hidden sm:inline text-[#94a3b8]">
                    {circuit.length_km} km · {circuit.race_laps} laps
                  </span>
                )}
              </div>

              <div className="rounded-lg border border-white/10 bg-[#090b0f]/85 px-2.5 py-1.5 backdrop-blur-sm flex items-center gap-3 text-slate-200">
                <span>S{hud.sector}</span>
                <span className="text-cyan-300 tabular-nums">{hud.speedKmh} km/h</span>
                <span className="text-slate-400 tabular-nums">{hud.progressPct}% lap</span>
              </div>
            </div>
          </WebGLErrorBoundary>
        ) : (
          twoDFallback
        )}
      </div>
    </div>
  );
}
