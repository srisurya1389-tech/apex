import { Component, ErrorInfo, lazy, ReactNode, Suspense, useEffect, useMemo, useState } from 'react';
import { Box, ChevronDown, ChevronUp, Compass, Pause, Play, RotateCcw, Wind, Wrench } from 'lucide-react';
import type { TelemetryLapData } from '../../types';
import { CAR_PART_ORDER, CAR_PART_SPECS, type CarPartId } from '../three/F1CarModel';
import type { GarageAnglePreset } from '../three/TelemetryCarCanvas';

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

type InspectorMode = 'telemetry' | 'garage' | 'wind_tunnel';

export interface TelemetryCarVisualizerProps {
  telemetry: TelemetryLapData | null;
  driver: string;
  lap: number;
  selectedIndex: number;
  onChangeIndex: (idx: number) => void;
}

const ANGLE_OPTIONS: Array<{ id: GarageAnglePreset; label: string }> = [
  { id: 'hero', label: '3/4 Hero' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'rear', label: 'Rear' },
  { id: 'top', label: 'Top' },
];

export function TelemetryCarVisualizer({
  telemetry,
  driver,
  lap,
  selectedIndex,
  onChangeIndex,
}: TelemetryCarVisualizerProps) {
  const [expanded, setExpanded] = useState<boolean>(true);
  const [playing, setPlaying] = useState<boolean>(false);
  const [inspectorMode, setInspectorMode] = useState<InspectorMode>('telemetry');
  const [selectedPart, setSelectedPart] = useState<CarPartId | null>('front_wing');
  const [anglePreset, setAnglePreset] = useState<GarageAnglePreset>('hero');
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
  const activeSpeedKmh = sample?.speed ?? 220;
  // Illustrative aero balance estimation based on active car speed (for Wind Tunnel display)
  const qScale = Math.pow(Math.max(60, activeSpeedKmh) / 250, 2);
  const estDownforceKn = (14.5 * qScale).toFixed(1);
  const estDragKn = (4.1 * qScale).toFixed(1);
  const frontBalancePct = activeSpeedKmh > 260 ? 44 : 46;

  const activePartSpec = selectedPart ? CAR_PART_SPECS[selectedPart] : CAR_PART_SPECS.front_wing;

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
              Interactive 3D Car Inspector · Telemetry, Garage &amp; Wind Tunnel
            </h2>
            <p className="text-[11px] text-[#9BA5B4]">
              Drag to orbit · Scroll to zoom · Inspect {driver} Lap {lap} ({compound}) across modes
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {expanded && (
            <div className="inline-flex items-center rounded-lg border border-white/10 bg-[#151E2A] p-0.5 text-[11px]" role="group" aria-label="3D Inspector Mode">
              {[
                { id: 'telemetry' as const, label: 'Telemetry', icon: Play },
                { id: 'garage' as const, label: 'Garage', icon: Wrench },
                { id: 'wind_tunnel' as const, label: 'Wind Tunnel', icon: Wind },
              ].map((m) => {
                const Icon = m.icon;
                const active = inspectorMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setInspectorMode(m.id)}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors ${
                      active ? 'bg-[#E10600] text-white' : 'text-[#9BA5B4] hover:text-[#F2F4F7]'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="pitwall-btn-ghost inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium"
          >
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            <span>{expanded ? 'Collapse 3D View' : 'Open 3D View'}</span>
          </button>
        </div>
      </div>

      {expanded && (
        <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-6 flex flex-col gap-2">
            <div className="h-[260px] sm:h-[280px] rounded-xl border border-white/10 bg-[#080B10] overflow-hidden">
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
                      speedKmh={activeSpeedKmh}
                      brakePct={sample?.brake ?? 0}
                      isPlaying={playing || inspectorMode === 'wind_tunnel' || (sample?.speed ?? 0) > 1}
                      selectedPart={inspectorMode === 'garage' ? selectedPart : null}
                      onSelectPart={(part) => {
                        setInspectorMode('garage');
                        setSelectedPart(part);
                      }}
                      showWindTunnel={inspectorMode === 'wind_tunnel'}
                      anglePreset={anglePreset}
                    />
                  </Suspense>
                </CanvasErrorBoundary>
              ) : (
                nonWebGLCard
              )}
            </div>

            {/* Camera Angle Presets */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-white/10 bg-[#151E2A] px-2.5 py-1.5 text-[10.5px] font-mono">
              <span className="inline-flex items-center gap-1 text-[#9BA5B4]">
                <Compass className="h-3 w-3 text-[#E10600]" />
                <span>Angle</span>
              </span>
              <div className="flex flex-wrap gap-1">
                {ANGLE_OPTIONS.map((ang) => (
                  <button
                    key={ang.id}
                    type="button"
                    onClick={() => setAnglePreset(ang.id)}
                    className={`rounded px-2 py-0.5 transition-colors ${
                      anglePreset === ang.id
                        ? 'bg-[#E10600] text-white font-semibold'
                        : 'text-[#9BA5B4] hover:text-[#F2F4F7] bg-[#101722]'
                    }`}
                  >
                    {ang.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col justify-between gap-3">
            {inspectorMode === 'garage' ? (
              <div className="flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#9BA5B4] mb-2">
                    Click a 3D car component or select below to inspect
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {CAR_PART_ORDER.map((partId) => {
                      const spec = CAR_PART_SPECS[partId];
                      const active = selectedPart === partId;
                      return (
                        <button
                          key={partId}
                          type="button"
                          onClick={() => setSelectedPart(partId)}
                          className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? 'border-[#E10600] bg-[#E10600]/20 text-white'
                              : 'border-white/10 bg-[#151E2A] text-[#9BA5B4] hover:text-[#F2F4F7]'
                          }`}
                        >
                          {spec.name.split(' ')[0] === 'Front'
                            ? 'Front Wing'
                            : spec.name.split(' ')[0] === 'Rear'
                              ? 'Rear Wing'
                              : spec.name.split(' ')[0] === 'Venturi'
                                ? 'Floor'
                                : spec.name.split(' ')[0] === '18-Inch'
                                  ? 'Tires'
                                  : spec.name.split(' ')[0] === 'Carbon'
                                    ? 'Brakes'
                                    : spec.name.split(' ')[0] === 'Double-Wishbone'
                                      ? 'Suspension'
                                      : spec.name.split(' ')[0] === 'Undercut'
                                        ? 'Sidepods'
                                        : spec.name.split(' ')[0]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pitwall-subcard rounded-xl p-4 space-y-2 border-l-[3px] border-l-[#E10600]">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-[#F2F4F7]">{activePartSpec.name}</h3>
                    <span className="rounded border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
                      {activePartSpec.aeroShare}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[#FF3030] uppercase tracking-wider">
                    {activePartSpec.role}
                  </div>
                  <p className="text-xs leading-relaxed text-[#9BA5B4]">{activePartSpec.detail}</p>
                </div>
              </div>
            ) : inspectorMode === 'wind_tunnel' ? (
              <div className="flex-1 flex flex-col justify-between gap-3">
                <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                  Illustrative CFD streamlines &amp; force vectors driven by Lap {lap} speed ({Math.round(activeSpeedKmh)} km/h).
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-xs">
                  <div className="pitwall-subcard rounded-lg p-3">
                    <div className="text-[10px] font-mono uppercase text-[#9BA5B4]">Est. Downforce</div>
                    <div className="mt-1 font-mono text-base font-bold text-cyan-300 tabular-nums">
                      {estDownforceKn} kN
                    </div>
                  </div>
                  <div className="pitwall-subcard rounded-lg p-3">
                    <div className="text-[10px] font-mono uppercase text-[#9BA5B4]">Est. Drag</div>
                    <div className="mt-1 font-mono text-base font-bold text-[#FF3030] tabular-nums">
                      {estDragKn} kN
                    </div>
                  </div>
                  <div className="pitwall-subcard rounded-lg p-3">
                    <div className="text-[10px] font-mono uppercase text-[#9BA5B4]">Aero Balance</div>
                    <div className="mt-1 font-mono text-base font-bold text-[#F2F4F7] tabular-nums">
                      {frontBalancePct}% F / {100 - frontBalancePct}% R
                    </div>
                  </div>
                </div>

                <div className="pitwall-subcard rounded-lg p-3 text-xs text-[#9BA5B4] space-y-1.5">
                  <div className="flex items-center gap-4 font-mono text-[10.5px]">
                    <span className="inline-flex items-center gap-1.5 text-cyan-300">
                      <span className="h-2 w-2 rounded-full bg-cyan-400" /> Upper Wing &amp; Canopy Flow
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[#FF3030]">
                      <span className="h-2 w-2 rounded-full bg-[#E10600]" /> Venturi Underfloor / Drag
                    </span>
                  </div>
                  <p className="leading-relaxed">
                    Airflow wraps over the multi-element front wing, accelerates beneath the Venturi floor tunnels, and expands through the 5-strake rear diffuser.
                  </p>
                </div>
              </div>
            ) : (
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
            )}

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
