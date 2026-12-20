import { Component, ErrorInfo, lazy, ReactNode, Suspense, useEffect, useMemo, useState } from 'react';
import { Box, ChevronDown, ChevronUp, Pause, Play, RotateCcw } from 'lucide-react';
import type { TelemetryLapData } from '../../types';

const LazyTelemetryCarCanvas = lazy(() => import('../three/TelemetryCarCanvas'));

class CanvasErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  componentDidCatch(_err: Error, _info: ErrorInfo) {
    // Graceful non-WebGL fallback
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

export interface TelemetryCarVisualizerProps {
  telemetry: TelemetryLapData | null;
  driver: string;
  lap: number;
  selectedIndex: number;
  onChangeIndex: (idx: number) => void;
}

export function TelemetryCarVisualizer({
  telemetry,
  driver,
  lap,
  selectedIndex,
  onChangeIndex,
}: TelemetryCarVisualizerProps) {
  const [expanded, setExpanded] = useState<boolean>(true);
  const [playing, setPlaying] = useState<boolean>(false);
  const [webglOk] = useState<boolean>(() => detectWebGL());

  const nSamples = telemetry?.distance?.length ?? 0;
  const clampedIdx = nSamples > 0 ? Math.max(0, Math.min(nSamples - 1, selectedIndex)) : 0;

  useEffect(() => {
    if (!playing || nSamples <= 1) return;
    const id = window.setInterval(() => {
      onChangeIndex((clampedIdx + 1) % nSamples);
    }, 90);
    return () => window.clearInterval(id);
  }, [playing, nSamples, clampedIdx, onChangeIndex]);

  const sample = useMemo(() => {
    if (!telemetry || nSamples === 0) return null;
    return {
      distPct: (telemetry.distance[clampedIdx] ?? 0) * 100,
      speed: telemetry.speed_kmh?.[clampedIdx] ?? null,
      throttle: telemetry.throttle_pct?.[clampedIdx] ?? null,
      brake: telemetry.brake_pct?.[clampedIdx] ?? null,
      rpm: telemetry.rpm?.[clampedIdx] ?? null,
      gear: telemetry.gear?.[clampedIdx] ?? null,
    };
  }, [telemetry, nSamples, clampedIdx]);

  if (!telemetry || nSamples === 0) return null;

  const compound = telemetry.compound || 'MEDIUM';

  const nonWebGLCard = (
    <div className="flex h-full flex-col items-center justify-center p-4 text-center text-xs text-[#9BA5B4]">
      <Box className="h-6 w-6 text-[#E10600] mb-1.5" />
      <p>3D WebGL viewport unavailable in this browser context. Telemetry sample bars remain active.</p>
    </div>
  );

  return (
    <section className="telemetry-panel rounded-xl overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <span className="h-4 w-[3px] rounded-full bg-[#E10600]" aria-hidden="true" />
          <Box className="h-4 w-4 text-[#E10600]" />
          <div>
            <h2 className="font-display text-sm font-semibold text-[#F2F4F7]">
              Interactive 3D Car Telemetry Inspector
            </h2>
            <p className="text-[11px] text-[#9BA5B4]">
              Drag to orbit · Scrub lap distance to inspect synchronized {driver} Lap {lap} channels ({compound})
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="pitwall-btn-ghost inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium"
        >
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          <span>{expanded ? 'Collapse 3D View' : 'Open 3D View'}</span>
        </button>
      </div>

      {expanded && (
        <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-6 h-[240px] rounded-xl border border-white/10 bg-[#080B10] overflow-hidden">
            {webglOk ? (
              <CanvasErrorBoundary fallback={nonWebGLCard}>
                <Suspense
                  fallback={
                    <div className="flex h-full items-center justify-center text-xs font-mono text-[#9BA5B4]">
                      Loading 3D open-wheel model...
                    </div>
                  }
                >
                  <LazyTelemetryCarCanvas
                    compound={compound}
                    speedKmh={sample?.speed ?? 0}
                    brakePct={sample?.brake ?? 0}
                    isPlaying={playing || (sample?.speed ?? 0) > 1}
                  />
                </Suspense>
              </CanvasErrorBoundary>
            ) : (
              nonWebGLCard
            )}
          </div>

          <div className="lg:col-span-6 flex flex-col justify-between gap-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="pitwall-subcard rounded-lg p-3">
                <div className="text-[10px] font-mono uppercase text-[#9BA5B4]">Lap Position</div>
                <div className="mt-1 font-mono text-base font-bold text-[#F2F4F7] tabular-nums">
                  {sample ? `${sample.distPct.toFixed(1)}%` : 'Unavailable'}
                </div>
              </div>
              <div className="pitwall-subcard rounded-lg p-3">
                <div className="text-[10px] font-mono uppercase text-[#9BA5B4]">Speed</div>
                <div className="mt-1 font-mono text-base font-bold text-cyan-300 tabular-nums">
                  {sample?.speed != null ? `${Math.round(sample.speed)} km/h` : 'Unavailable'}
                </div>
              </div>
              <div className="pitwall-subcard rounded-lg p-3">
                <div className="text-[10px] font-mono uppercase text-[#9BA5B4]">Throttle</div>
                <div className="mt-1 font-mono text-base font-bold text-emerald-400 tabular-nums">
                  {sample?.throttle != null ? `${Math.round(sample.throttle)}%` : 'Unavailable'}
                </div>
              </div>
              <div className="pitwall-subcard rounded-lg p-3">
                <div className="text-[10px] font-mono uppercase text-[#9BA5B4]">Brake</div>
                <div className="mt-1 font-mono text-base font-bold text-[#FF3030] tabular-nums">
                  {sample?.brake != null ? `${Math.round(sample.brake)}%` : 'Unavailable'}
                </div>
              </div>
              <div className="pitwall-subcard rounded-lg p-3">
                <div className="text-[10px] font-mono uppercase text-[#9BA5B4]">RPM</div>
                <div className="mt-1 font-mono text-base font-bold text-amber-300 tabular-nums">
                  {sample?.rpm != null ? Math.round(sample.rpm).toLocaleString() : 'Unavailable'}
                </div>
              </div>
              <div className="pitwall-subcard rounded-lg p-3">
                <div className="text-[10px] font-mono uppercase text-[#9BA5B4]">Gear</div>
                <div className="mt-1 font-mono text-base font-bold text-[#F2F4F7] tabular-nums">
                  {sample?.gear != null ? `G${Math.round(sample.gear)}` : 'Unavailable'}
                </div>
              </div>
            </div>

            <div className="pitwall-subcard rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#9BA5B4]">
                <span>Synchronized Lap Scrubber</span>
                <span className="text-[#F2F4F7] tabular-nums">
                  Sample {clampedIdx + 1} / {nSamples}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0, nSamples - 1)}
                step={1}
                value={clampedIdx}
                onChange={(e) => {
                  setPlaying(false);
                  onChangeIndex(Number(e.target.value));
                }}
                aria-label="Scrub telemetry lap distance"
                className="w-full accent-[#E10600] h-1.5 cursor-pointer block"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="pitwall-btn-primary inline-flex items-center gap-1.5 px-3 py-1 text-[11px]"
                >
                  {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  <span>{playing ? 'Pause Sweep' : 'Sweep Lap'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    onChangeIndex(0);
                  }}
                  className="pitwall-btn-ghost inline-flex items-center gap-1 px-2.5 py-1 text-[11px]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
