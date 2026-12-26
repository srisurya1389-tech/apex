import { useEffect, useState, useMemo, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import { Pause, Play } from 'lucide-react';
import { LoadingSkeleton, EmptyState, EngineeringInsights, SectionHeader } from '../components/ui';
import type { EngineeringInsightItem } from '../components/ui';
import { ErrorState } from '../components/StateCards';
import { useToast } from '../components/Toast';
import type { CircuitInfo, CircuitTrackData, DataSourceMode } from '../types';

interface CircuitOutletContext {
  sourceMode: DataSourceMode;
  season: number;
  session: string;
  driver: string;
  activeEvent: string;
  onSelectEvent?: (event: string) => void;
  onFallbackToSimulated?: () => void;
}

// 3x3 transformation matrix for 2D affine transforms
type TransformMatrix = [
  number, number, number,
  number, number, number,
  number, number, number
];

const IDENTITY_MATRIX: TransformMatrix = [1, 0, 0, 0, 1, 0, 0, 0, 1];

function multiplyMatrix(a: TransformMatrix, b: TransformMatrix): TransformMatrix {
  return [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
    a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
    a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
    a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
    a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
    a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
    a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
    a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
    a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
  ];
}

function translateMatrix(tx: number, ty: number): TransformMatrix {
  return [1, 0, tx, 0, 1, ty, 0, 0, 1];
}

function scaleMatrix(sx: number, sy: number): TransformMatrix {
  return [sx, 0, 0, 0, sy, 0, 0, 0, 1];
}

function rotateMatrix(angleRad: number): TransformMatrix {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}

function applyTransform(matrix: TransformMatrix, x: number, y: number): [number, number] {
  const x2 = matrix[0] * x + matrix[1] * y + matrix[2];
  const y2 = matrix[3] * x + matrix[4] * y + matrix[5];
  return [x2, y2];
}

function matrixToString(matrix: TransformMatrix): string {
  // SVG matrix(a, b, c, d, e, f) maps column vector [x, y, 1] via x'=a*x+c*y+e, y'=b*x+d*y+f
  return `matrix(${matrix[0].toFixed(4)}, ${matrix[3].toFixed(4)}, ${matrix[1].toFixed(4)}, ${matrix[4].toFixed(4)}, ${matrix[2].toFixed(2)}, ${matrix[5].toFixed(2)})`;
}

// Speed to color interpolation (blue -> green -> yellow -> red)
function speedToColor(speed: number, minSpeed: number, maxSpeed: number): string {
  const t = Math.max(0, Math.min(1, (speed - minSpeed) / (maxSpeed - minSpeed)));
  if (t < 0.33) {
    // Blue to cyan
    const r = 0;
    const g = Math.round(255 * (t / 0.33));
    const b = 255;
    return `rgb(${r}, ${g}, ${b})`;
  } else if (t < 0.66) {
    // Cyan to green
    const r = 0;
    const g = 255;
    const b = Math.round(255 * (1 - (t - 0.33) / 0.33));
    return `rgb(${r}, ${g}, ${b})`;
  } else if (t < 0.85) {
    // Green to yellow
    const r = Math.round(255 * ((t - 0.66) / 0.19));
    const g = 255;
    const b = 0;
    return `rgb(${r}, ${g}, ${b})`;
  } else {
    // Yellow to red
    const r = 255;
    const g = Math.round(255 * (1 - (t - 0.85) / 0.15));
    const b = 0;
    return `rgb(${r}, ${g}, ${b})`;
  }
}

const SECTOR_COLORS = ['#22c55e', '#3b82f6', '#e10600'];

export function CircuitIntelligence() {
  const {
    sourceMode = 'simulated',
    season = 2024,
    session = 'R',
    driver = 'VER',
    activeEvent,
    onSelectEvent,
    onFallbackToSimulated,
  } = useOutletContext<CircuitOutletContext>();
  const { notify } = useToast();
  const [circuits, setCircuits] = useState<CircuitInfo[]>([]);
  const [trackData, setTrackData] = useState<CircuitTrackData | null>(null);
  const [loading, setLoading] = useState(true);
  const [trackLoading, setTrackLoading] = useState(false);
  const [error, setError] = useState('');
  const [trackError, setTrackError] = useState('');

  // Transform state
  const [transform, setTransform] = useState<TransformMatrix>(IDENTITY_MATRIX);
  const [translateX, setTranslateX] = useState(0);
  const [translateY, setTranslateY] = useState(0);
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0); // degrees

  // Hover & car replay state
  const prefersReduced = useReducedMotion();
  const [hoverPoint, setHoverPoint] = useState<{ index: number; distance: number; speed: number; sector: number } | null>(null);
  const [animateCar, setAnimateCar] = useState<boolean>(true);
  const [carIndex, setCarIndex] = useState<number>(0);

  useEffect(() => {
    if (!trackData || trackData.x.length < 2 || !animateCar || prefersReduced) return;
    const id = window.setInterval(() => {
      setCarIndex((i) => (i + 1) % trackData.x.length);
    }, 75);
    return () => window.clearInterval(id);
  }, [trackData, animateCar, prefersReduced]);

  // Fetch circuits list
  useEffect(() => {
    fetch('/api/circuits')
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.detail || 'Failed to load circuits');
        return j as { circuits: CircuitInfo[] };
      })
      .then((res) => {
        setCircuits(res.circuits);
        setLoading(false);
      })
      .catch((err: Error) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  // Fetch track data when activeEvent or global filters change
  const fetchTrackData = useCallback(async (ev: string) => {
    setTrackLoading(true);
    setTrackError('');
    setHoverPoint(null);
    try {
      const q = new URLSearchParams({
        source: sourceMode,
        season: String(season),
        event: ev,
        session,
        driver,
      });
      const res = await fetch(`/api/circuit/track?${q.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Failed to load circuit track');
      setTrackData(data as CircuitTrackData);
    } catch (err: unknown) {
      setTrackData(null);
      setTrackError(err instanceof Error ? err.message : 'Failed to load track');
    } finally {
      setTrackLoading(false);
    }
  }, [sourceMode, season, session, driver]);

  useEffect(() => {
    if (activeEvent) {
      void fetchTrackData(activeEvent);
    }
  }, [activeEvent, fetchTrackData]);

  // Center-pivoted affine transform around SVG center (0.5, 0.5):
  // M = T(tx, ty) * T(0.5, 0.5) * R(theta) * S(scale, scale) * T(-0.5, -0.5)
  useEffect(() => {
    let matrix = IDENTITY_MATRIX;
    matrix = multiplyMatrix(translateMatrix(-0.5, -0.5), matrix);
    matrix = multiplyMatrix(scaleMatrix(scale, scale), matrix);
    matrix = multiplyMatrix(rotateMatrix((rotation * Math.PI) / 180), matrix);
    matrix = multiplyMatrix(translateMatrix(0.5 + translateX, 0.5 + translateY), matrix);
    setTransform(matrix);
  }, [translateX, translateY, scale, rotation]);

  const resetTransform = () => {
    setTranslateX(0);
    setTranslateY(0);
    setScale(1);
    setRotation(0);
  };

  const handleCircuitSelect = (event: string) => {
    onSelectEvent?.(event);
    notify(`Loaded ${event}`, 'info');
  };

  const circuitInfo = circuits.find((c) => c.event === activeEvent);
  const speeds = trackData?.speed_kmh || [];
  const minSpeed = speeds.length ? Math.min(...speeds) : 0;
  const maxSpeed = speeds.length ? Math.max(...speeds) : 350;

  const sectorBreakdown = useMemo(() => {
    if (!trackData || !trackData.distance?.length || !trackData.sectors?.length) return [];
    const totalKm = trackData.physical_length_m ? trackData.physical_length_m / 1000 : circuitInfo?.length_km ?? null;
    const totalPts = trackData.distance.length;
    return [1, 2, 3].map((secNum) => {
      const idxs = trackData.sectors
        .map((s, i) => (s === secNum ? i : -1))
        .filter((i) => i >= 0);
      const frac = totalPts ? idxs.length / totalPts : 0;
      const sp = idxs.map((i) => trackData.speed_kmh[i]).filter((v) => Number.isFinite(v));
      return {
        sector: `Sector ${secNum}`,
        sharePct: frac * 100,
        lengthKm: totalKm !== null ? totalKm * frac : null,
        avgSpeed: sp.length ? sp.reduce((a, b) => a + b, 0) / sp.length : null,
        minSpeed: sp.length ? Math.min(...sp) : null,
        maxSpeed: sp.length ? Math.max(...sp) : null,
      };
    });
  }, [trackData, circuitInfo?.length_km]);

  const circuitInsights = useMemo<EngineeringInsightItem[]>(() => {
    if (!trackData && !circuitInfo) return [];
    const arcKm = trackData?.physical_length_m ? (trackData.physical_length_m / 1000).toFixed(2) : circuitInfo?.length_km ? circuitInfo.length_km.toFixed(2) : null;
    const fastestSector = sectorBreakdown.length
      ? sectorBreakdown.slice().sort((a, b) => (b.avgSpeed ?? 0) - (a.avgSpeed ?? 0))[0]
      : null;
    const tightestSector = sectorBreakdown.length
      ? sectorBreakdown.slice().sort((a, b) => (a.minSpeed ?? 999) - (b.minSpeed ?? 999))[0]
      : null;

    return [
      {
        id: 'cir-arc-curvature',
        title: 'Track Arc Length & Peak Curvature',
        result:
          trackData?.max_curvature_inv_m != null
            ? `κ_max ${trackData.max_curvature_inv_m.toFixed(4)} m⁻¹`
            : arcKm
              ? `${arcKm} km`
              : 'Unavailable',
        meaning: `${activeEvent} spans ${arcKm ?? 'Unavailable'} km with ${circuitInfo?.turns ?? 'Unavailable'} verified turns and ${circuitInfo?.drs_zones ?? 'Unavailable'} DRS zones.`,
        interpretation:
          tightestSector && tightestSector.minSpeed != null
            ? `${tightestSector.sector} hits the lowest minimum apex speed (${tightestSector.minSpeed.toFixed(0)} km/h), concentrating front/rear traction stress.`
            : 'Verified GeoJSON coordinates preserve metric distance and corner geometry independently of zoom/rotation.',
        model: 'Equirectangular metric projection (R⊕ = 6,371 km) + discrete curvature κ = |x′y″ − y′x″| / (x′² + y′²)^(3/2).',
        assumptions: `Map source: ${trackData?.geometry_source || circuitInfo?.geometry_source || 'Circuit polyline'}; missing turn/DRS counts never fabricated.`,
        tone: 'cyan',
      },
      {
        id: 'cir-sector-comparison',
        title: 'Sector Speed & Racing-Line Demand',
        result: fastestSector?.avgSpeed != null ? `${fastestSector.sector} ${fastestSector.avgSpeed.toFixed(0)} km/h` : 'Unavailable',
        meaning:
          fastestSector && fastestSector.avgSpeed != null
            ? `${fastestSector.sector} is the fastest track third (mean ${fastestSector.avgSpeed.toFixed(0)} km/h, span ${fastestSector.lengthKm?.toFixed(2) ?? '—'} km).`
            : 'Sector breakdown awaits coordinate and speed profile samples.',
        interpretation:
          circuitInfo
            ? `${circuitInfo.downforce} downforce requirement (deg multiplier ×${circuitInfo.deg_multiplier}, pit loss ~${circuitInfo.pit_loss_s}s).`
            : 'Sector speed gradients guide aero wing-level and braking balance selection.',
        model: 'Normalized arc-length sector partitioning weighted across track vertices.',
        assumptions: 'Visual 2D affine transforms (Translate/Scale/Rotate) act solely on SVG matrix [0,1] without altering physical lengths.',
        tone: 'emerald',
      },
      {
        id: 'cir-affine-matrix',
        title: '2D Homogeneous Coordinate Matrix',
        result: `${scale.toFixed(1)}x · ${rotation}°`,
        meaning: `Interactive orientation applies centered 3×3 affine transform T(0.5,0.5)·R(${rotation}°)·S(${scale.toFixed(1)})·T(−0.5,−0.5).`,
        interpretation:
          'Allows aligning any circuit orientation consistently with wind-direction or pit-straight conventions.',
        model: 'Homogeneous 3×3 matrix composition in 2D Euclidean space.',
        assumptions: 'Rotation angle θ ∈ [−180°, 180°] pivots around geometric track centroid (0.5, 0.5).',
        tone: 'red',
      },
    ];
  }, [trackData, circuitInfo, activeEvent, sectorBreakdown, scale, rotation]);

  if (error) return <ErrorState message={error} />;
  if (loading) return <LoadingSkeleton variant="kpi" count={6} />;

  return (
    <div className="space-y-4">
      <SectionHeader
        eyebrow="PIT WALL · GEOJSON GEOMETRY & 2D AFFINE TRANSFORMS"
        title="Circuit Intelligence"
        badge={
          trackData && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-mono font-semibold border ${
                trackData.fallback
                  ? 'border-amber-400/45 bg-amber-500/12 text-amber-200'
                  : trackData.source === 'fastf1'
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                    : 'border-amber-400/35 bg-amber-500/10 text-amber-200'
              }`}
            >
              {trackData.fallback
                ? 'SIMULATED FALLBACK'
                : trackData.source === 'fastf1'
                  ? 'FASTF1 POSITION'
                  : 'SIMULATED PROFILE'}
            </span>
          )
        }
        subtitle="GeoJSON / FastF1 track geometry with physical metric curvature & interactive 2D affine transforms"
        actions={
          <select
            value={activeEvent}
            onChange={(e) => handleCircuitSelect(e.target.value)}
            className="pitwall-input px-3 py-1.5 text-xs font-medium"
          >
            {!circuitInfo && activeEvent && (
              <option value={activeEvent} className="bg-[#101722]">{activeEvent}</option>
            )}
            {circuits.map((c) => (
              <option key={c.event} value={c.event} className="bg-[#101722]">
                {c.event}
              </option>
            ))}
          </select>
        }
        meta={
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#CBD5E1]">
            <span className="font-medium text-white">
              {circuitInfo ? `${circuitInfo.circuit} · ${circuitInfo.country}` : activeEvent}
            </span>
            {circuitInfo ? (
              <>
                <span className="pitwall-subcard rounded px-2 py-0.5 font-mono text-[11px]">{circuitInfo.length_km} km · {circuitInfo.race_laps} laps</span>
                <span className="pitwall-subcard rounded px-2 py-0.5 font-mono text-[11px]">
                  Turns: {circuitInfo.turns != null ? circuitInfo.turns : 'Unavailable'} · DRS: {circuitInfo.drs_zones != null ? circuitInfo.drs_zones : 'Unavailable'}
                </span>
                <span className="pitwall-subcard rounded px-2 py-0.5 font-mono text-[11px]">Pit loss ~{circuitInfo.pit_loss_s}s</span>
                <span className="pitwall-subcard rounded px-2 py-0.5 font-mono text-[11px]">Deg ×{circuitInfo.deg_multiplier}</span>
              </>
            ) : (
              <span className="text-[#9BA5B4]">Offline reference parameters unavailable for this race</span>
            )}
            {trackData?.physical_length_m !== undefined && (
              <span className="pitwall-subcard rounded px-2 py-0.5 font-mono text-[11px]">
                GeoJSON arc: {(trackData.physical_length_m / 1000).toFixed(2)} km
              </span>
            )}
            {trackData?.max_curvature_inv_m !== undefined && (
              <span className="pitwall-subcard rounded px-2 py-0.5 font-mono text-[11px]">
                Peak κ: {trackData.max_curvature_inv_m.toFixed(4)} m⁻¹
              </span>
            )}
            {(trackData?.geometry_source || circuitInfo?.geometry_source) && (
              <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10.5px] font-mono font-medium text-cyan-300">
                Map: {trackData?.geometry_source || circuitInfo?.geometry_source}
                {(trackData?.geojson_id || circuitInfo?.geojson_id) ? ` (${trackData?.geojson_id || circuitInfo?.geojson_id})` : ''}
              </span>
            )}
          </div>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1 border-t border-white/10">
          <TransformControl label="Translate X" value={translateX} step={0.02} min={-1} max={1} onChange={setTranslateX} unit="" />
          <TransformControl label="Translate Y" value={translateY} step={0.02} min={-1} max={1} onChange={setTranslateY} unit="" />
          <TransformControl label="Scale" value={scale} step={0.1} min={0.2} max={3} onChange={setScale} unit="x" />
          <TransformControl label="Rotation" value={rotation} step={5} min={-180} max={180} onChange={setRotation} unit="°" />
          <button
            onClick={resetTransform}
            className="pitwall-btn-ghost px-3 py-2 text-xs font-medium"
          >
            Reset View
          </button>
        </div>
      </SectionHeader>

      {/* Main track visualization */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8 flex flex-col">
          <div className="telemetry-panel rounded-xl p-4 h-full flex flex-col justify-between">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-white">{activeEvent} Track Layout</h2>
              <div className="flex items-center gap-2">
                {trackData && (
                  <button
                    type="button"
                    onClick={() => setAnimateCar((p) => !p)}
                    className="pitwall-btn-ghost inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium"
                  >
                    {animateCar ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                    <span>{animateCar ? 'Pause Marker' : 'Animate Lap'}</span>
                  </button>
                )}
                <span className="text-[11px] text-[#9BA5B4]">
                  {trackData?.label || (trackLoading ? 'Loading track data...' : 'No track data')}
                </span>
              </div>
            </div>

            {trackError ? (
              <ErrorState
                message={trackError}
                onFallbackToSimulated={sourceMode === 'fastf1' ? onFallbackToSimulated : undefined}
              />
            ) : trackLoading ? (
              <LoadingSkeleton variant="chart" />
            ) : !trackData ? (
              <EmptyState title="Track Layout Unavailable" description={`No track coordinates available for ${activeEvent}.`} />
            ) : (
            <div className="relative" style={{ width: '100%', aspectRatio: '1 / 0.85' }}>
              <svg
                viewBox="0 0 1 1"
                preserveAspectRatio="xMidYMid meet"
                className="w-full h-full"
                style={{ transformOrigin: 'center center' }}
              >
                <defs>
                  <linearGradient id="speedGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#3b82f6" />
                    <stop offset="33%" stopColor="#22c55e" />
                    <stop offset="66%" stopColor="#eab308" />
                    <stop offset="100%" stopColor="#ef4444" />
                  </linearGradient>
                </defs>

                {/* Background grid */}
                <g stroke="#1e222f" strokeWidth="0.002" strokeDasharray="0.005 0.005">
                  {[0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map((v) => (
                    <line key={`v${v}`} x1={v} y1={0} x2={v} y2={1} />
                  ))}
                  {[0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map((v) => (
                    <line key={`h${v}`} x1={0} y1={v} x2={1} y2={v} />
                  ))}
                </g>

                {trackData && (
                  <g transform={matrixToString(transform)}>
                    {/* Track segments colored by speed */}
                    <TrackSegments
                      x={trackData.x}
                      y={trackData.y}
                      speed={trackData.speed_kmh}
                      distance={trackData.distance}
                      sectors={trackData.sectors}
                      minSpeed={minSpeed}
                      maxSpeed={maxSpeed}
                      hoverPoint={hoverPoint}
                      onHover={setHoverPoint}
                    />

                    {/* Sector markers */}
                    <SectorMarkers
                      x={trackData.x}
                      y={trackData.y}
                      distance={trackData.distance}
                      sectors={trackData.sectors}
                    />

                    {/* Animated lap car marker synced to track speed profile */}
                    {trackData.x.length > 0 && (
                      <g pointerEvents="none">
                        <circle
                          cx={trackData.x[carIndex % trackData.x.length]}
                          cy={trackData.y[carIndex % trackData.x.length]}
                          r="0.024"
                          fill="#E10600"
                          fillOpacity="0.28"
                        />
                        <circle
                          cx={trackData.x[carIndex % trackData.x.length]}
                          cy={trackData.y[carIndex % trackData.x.length]}
                          r="0.012"
                          fill="#ffffff"
                          stroke="#E10600"
                          strokeWidth="0.005"
                        />
                      </g>
                    )}
                  </g>
                )}

                {/* Hover tooltip overlay */}
                {hoverPoint && trackData && (
                  <TrackTooltip
                    point={hoverPoint}
                    x={trackData.x[hoverPoint.index]}
                    y={trackData.y[hoverPoint.index]}
                    transform={transform}
                  />
                )}
              </svg>
            </div>
            )}
            {trackData && (
              <div className="mt-3 pt-3 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
                <div className="pitwall-subcard rounded-lg px-2.5 py-2 flex items-center justify-between gap-1">
                  <span className="text-[#9BA5B4]">MIN SPEED</span>
                  <span className="text-cyan-300 font-semibold tabular-nums">{minSpeed.toFixed(0)} km/h</span>
                </div>
                <div className="pitwall-subcard rounded-lg px-2.5 py-2 flex items-center justify-between gap-1">
                  <span className="text-[#9BA5B4]">MAX SPEED</span>
                  <span className="text-[#E10600] font-semibold tabular-nums">{maxSpeed.toFixed(0)} km/h</span>
                </div>
                <div className="pitwall-subcard rounded-lg px-2.5 py-2 flex items-center justify-between gap-1">
                  <span className="text-[#9BA5B4]">SAMPLES</span>
                  <span className="text-white font-semibold tabular-nums">{trackData.x.length} pts</span>
                </div>
                <div className="pitwall-subcard rounded-lg px-2.5 py-2 flex items-center justify-between gap-1">
                  <span className="text-[#9BA5B4]">SCALE / ROT</span>
                  <span className="text-white font-semibold tabular-nums">
                    {scale.toFixed(1)}x · {rotation}°
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar with info */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          {/* Hover info panel */}
          <div className="telemetry-panel rounded-xl p-4">
            <h3 className="font-display text-sm font-semibold text-white mb-3">Track Point Details</h3>
            {hoverPoint && trackData ? (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#9BA5B4]">Distance</span>
                  <span className="text-white font-mono tabular-nums">
                    {(hoverPoint.distance * 100).toFixed(1)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9BA5B4]">Speed</span>
                  <span className="text-cyan-300 font-mono tabular-nums">
                    {hoverPoint.speed.toFixed(1)} km/h
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9BA5B4]">Sector</span>
                  <span className="text-white font-mono">
                    Sector {hoverPoint.sector}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9BA5B4]">Coordinates</span>
                  <span className="text-white font-mono">
                    ({trackData.x[hoverPoint.index].toFixed(3)}, {trackData.y[hoverPoint.index].toFixed(3)})
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#9BA5B4]">Hover over the track to see point details</p>
            )}
          </div>

          {/* Sector legend */}
          <div className="telemetry-panel rounded-xl p-4">
            <h3 className="font-display text-sm font-semibold text-white mb-3">Sectors</h3>
            <div className="space-y-2 text-xs">
              {trackData?.sectors.map((sectorEnd, i) => {
                const start = i === 0 ? 0 : trackData.sectors[i - 1];
                const color = SECTOR_COLORS[i % 3];
                return (
                  <div key={i} className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                    <span className="text-[#E2E8F0] font-mono text-[11.5px]">
                      Sector {i + 1}: {(start * 100).toFixed(0)}% – {(sectorEnd * 100).toFixed(0)}%
                    </span>
                  </div>
                );
              })}
            </div>
            {trackData && (
              <div className="mt-3 pt-3 border-t border-white/10 text-xs font-mono text-[#9BA5B4] space-y-1">
                <div>Lap Time: {trackData.lap_time?.toFixed(3)}s</div>
                <div>Compound: {trackData.compound || '—'}</div>
              </div>
            )}
          </div>

          {/* Speed histogram */}
          {trackData && (
            <div className="telemetry-panel rounded-xl p-4">
              <h3 className="font-display text-sm font-semibold text-white mb-3">Speed Distribution</h3>
              <SpeedHistogram speeds={trackData.speed_kmh} minSpeed={minSpeed} maxSpeed={maxSpeed} />
            </div>
          )}

          {/* Circuit notes */}
          <div className="telemetry-panel rounded-xl p-4 flex-1 flex flex-col justify-between">
            <h3 className="font-display text-sm font-semibold text-white mb-2">Circuit Notes</h3>
            <p className="text-xs text-[#9BA5B4] leading-relaxed">
              {circuitInfo?.notes || 'No offline circuit degradation notes available for this venue.'}
            </p>
          </div>
        </div>
      </div>

      {/* Multi-Circuit Comparison Matrix */}
      {circuits.length > 0 && (
        <section className="telemetry-panel rounded-xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#F2F4F7]">
                Supported Grand Prix Circuit Comparison Matrix
              </h2>
              <p className="text-xs text-[#9BA5B4]">
                Click any Grand Prix row to load its GeoJSON geometry, turns, DRS zones, and degradation baseline
              </p>
            </div>
            <span className="pitwall-subcard rounded-md px-2.5 py-1 text-[11px] font-mono text-[#9BA5B4]">
              {circuits.length} circuits
            </span>
          </div>
          <div className="overflow-x-auto max-h-80 overflow-y-auto rounded-lg border border-white/10">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#151E2A] border-b border-white/10 text-[#9BA5B4]">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Grand Prix</th>
                  <th className="py-2.5 pr-3 font-semibold">Circuit</th>
                  <th className="py-2.5 pr-3 font-semibold">Length</th>
                  <th className="py-2.5 pr-3 font-semibold">Laps</th>
                  <th className="py-2.5 pr-3 font-semibold">Turns</th>
                  <th className="py-2.5 pr-3 font-semibold">DRS</th>
                  <th className="py-2.5 pr-3 font-semibold">Pit Loss</th>
                  <th className="py-2.5 pr-3 font-semibold">Downforce</th>
                  <th className="py-2.5 pr-3 font-semibold">Deg ×</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {circuits.map((c) => {
                  const isActive = c.event === activeEvent;
                  return (
                    <tr
                      key={c.event}
                      onClick={() => handleCircuitSelect(c.event)}
                      className={`cursor-pointer transition-colors ${
                        isActive ? 'bg-[#E10600]/15' : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <td className={`py-2 px-3 font-semibold whitespace-nowrap ${isActive ? 'text-[#FF3030]' : 'text-[#F2F4F7]'}`}>
                        {c.event}
                      </td>
                      <td className="py-2 pr-3 text-[#9BA5B4] whitespace-nowrap">{c.circuit}</td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-[#F2F4F7]">{c.length_km} km</td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-[#9BA5B4]">{c.race_laps}</td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-[#F2F4F7]">{c.turns ?? 'Unavailable'}</td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-[#F2F4F7]">{c.drs_zones ?? 'Unavailable'}</td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-[#9BA5B4]">~{c.pit_loss_s}s</td>
                      <td className="py-2 pr-3 text-[#9BA5B4] whitespace-nowrap">{c.downforce}</td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-cyan-300">×{c.deg_multiplier}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {sectorBreakdown.length > 0 && (
        <section className="telemetry-panel rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-semibold text-white">Sector Distance &amp; Speed Profile</h2>
              <p className="text-xs text-[#9BA5B4]">
                Track distance share, physical sector span, and minimum/mean/peak corner speed per sector
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {sectorBreakdown.map((sec) => (
              <div key={sec.sector} className="pitwall-subcard rounded-lg p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-display font-semibold text-white">{sec.sector}</span>
                  <span className="font-mono text-[11px] text-cyan-300">
                    {sec.lengthKm !== null ? `${sec.lengthKm.toFixed(2)} km` : `${sec.sharePct.toFixed(0)}%`} ({sec.sharePct.toFixed(1)}%)
                  </span>
                </div>
                <div className="flex justify-between text-[#9BA5B4]">
                  <span>Mean Speed:</span>
                  <span className="font-mono text-white">{sec.avgSpeed != null ? `${sec.avgSpeed.toFixed(1)} km/h` : 'Unavailable'}</span>
                </div>
                <div className="flex justify-between text-[#9BA5B4]">
                  <span>Min / Peak:</span>
                  <span className="font-mono text-white">
                    {sec.minSpeed != null && sec.maxSpeed != null
                      ? `${sec.minSpeed.toFixed(0)}–${sec.maxSpeed.toFixed(0)} km/h`
                      : 'Unavailable'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {circuitInsights.length > 0 && (
        <EngineeringInsights
          title="Circuit Geometry & Spatial Insights"
          subtitle="Metric projection arc lengths, curvature loading, and verified track metadata"
          sourceLabel={trackData?.fallback ? 'SIMULATED FALLBACK' : trackData?.geometry_source || circuitInfo?.geometry_source || 'CIRCUIT GEOJSON'}
          insights={circuitInsights}
        />
      )}
    </div>
  );
}

function TransformControl({
  label,
  value,
  step,
  min,
  max,
  onChange,
  unit,
}: {
  label: string;
  value: number;
  step: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  unit: string;
}) {
  return (
    <div className="pitwall-subcard rounded-lg p-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10.5px] font-mono uppercase tracking-wider text-[#9BA5B4]">{label}</span>
        <span className="text-xs text-white font-mono tabular-nums">{value.toFixed(unit === '°' ? 0 : 2)}{unit}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 appearance-none rounded-full bg-white/[0.08] accent-[#E10600]"
      />
    </div>
  );
}

function TrackSegments({
  x,
  y,
  speed,
  distance,
  sectors,
  minSpeed,
  maxSpeed,
  hoverPoint,
  onHover,
}: {
  x: number[];
  y: number[];
  speed: number[];
  distance: number[];
  sectors: number[];
  minSpeed: number;
  maxSpeed: number;
  hoverPoint: { index: number; distance: number; speed: number; sector: number } | null;
  onHover: (point: { index: number; distance: number; speed: number; sector: number } | null) => void;
}) {
  const n = x.length;
  const points: Array<{ x: number; y: number; speed: number; distance: number; sector: number }> = [];

  for (let i = 0; i < n; i++) {
    let sector = sectors.length || 3;
    for (let s = 0; s < sectors.length; s++) {
      if (distance[i] <= sectors[s]) {
        sector = s + 1;
        break;
      }
    }
    points.push({ x: x[i], y: y[i], speed: speed[i], distance: distance[i], sector });
  }

  return (
    <g>
      {points.map((p, i) => {
        if (i === n - 1) return null;
        const next = points[i + 1];
        const midSpeed = (p.speed + next.speed) / 2;
        const color = speedToColor(midSpeed, minSpeed, maxSpeed);
        const isHovered = hoverPoint?.index === i;

        return (
          <line
            key={i}
            x1={p.x}
            y1={p.y}
            x2={next.x}
            y2={next.y}
            stroke={color}
            strokeWidth={isHovered ? 0.012 : 0.006}
            strokeLinecap="round"
            onMouseEnter={() => onHover({ index: i, distance: p.distance, speed: p.speed, sector: p.sector })}
            onMouseLeave={() => onHover(null)}
            style={{ cursor: 'crosshair', filter: isHovered ? 'drop-shadow(0 0 0.004px currentColor)' : 'none' }}
          />
        );
      })}
    </g>
  );
}

function SectorMarkers({
  x,
  y,
  distance,
  sectors,
}: {
  x: number[];
  y: number[];
  distance: number[];
  sectors: number[];
}) {
  return (
    <g>
      {sectors.map((sectorEnd, i) => {
        // Find the point closest to the sector boundary
        let closestIdx = 0;
        let minDiff = Infinity;
        for (let j = 0; j < distance.length; j++) {
          const diff = Math.abs(distance[j] - sectorEnd);
          if (diff < minDiff) {
            minDiff = diff;
            closestIdx = j;
          }
        }
        const color = SECTOR_COLORS[i % 3];
        return (
          <g key={`sector${i}`}>
            <circle
              cx={x[closestIdx]}
              cy={y[closestIdx]}
              r={0.012}
              fill={color}
              stroke="#151E2A"
              strokeWidth={0.002}
            />
            <text
              x={x[closestIdx] + 0.015}
              y={y[closestIdx] - 0.005}
              fill={color}
              fontSize="0.022"
              fontWeight="bold"
              fontFamily="monospace"
            >
              S{i + 1}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function TrackTooltip({
  point,
  x,
  y,
  transform,
}: {
  point: { index: number; distance: number; speed: number; sector: number };
  x: number;
  y: number;
  transform: TransformMatrix;
}) {
  const [tx, ty] = applyTransform(transform, x, y);
  // Convert to SVG coordinates (0-1 to pixels)
  // We'll use a fixed offset since we can't easily get SVG pixel coordinates
  return (
    <g pointerEvents="none">
      <foreignObject
        x={Math.max(0.02, Math.min(0.7, tx))}
        y={Math.max(0.02, Math.min(0.7, ty))}
        width={0.28}
        height={0.18}
      >
        <div
          className="rounded-xl border border-white/[0.12] bg-[#101722]/95 px-3 py-2 text-[11px] shadow-2xl"
          style={{ fontFamily: 'inherit', lineHeight: 1.5 }}
        >
          <div className="font-semibold text-white mb-1">Track Point</div>
          <div className="font-mono text-[#CBD5E1]">Distance: {(point.distance * 100).toFixed(1)}%</div>
          <div className="font-mono text-cyan-300">Speed: {point.speed.toFixed(1)} km/h</div>
          <div className="font-mono text-[#9BA5B4]">Sector: {point.sector}</div>
        </div>
      </foreignObject>
    </g>
  );
}

function SpeedHistogram({
  speeds,
  minSpeed,
  maxSpeed,
}: {
  speeds: number[];
  minSpeed: number;
  maxSpeed: number;
}) {
  if (!speeds.length) {
    return <p className="text-xs text-[#9BA5B4]">No speed samples available.</p>;
  }
  const bins = 20;
  const binWidth = Math.max(1e-6, (maxSpeed - minSpeed) / bins);
  const histogram = new Array(bins).fill(0);

  speeds.forEach((s) => {
    const idx = Math.max(0, Math.min(bins - 1, Math.floor((s - minSpeed) / binWidth)));
    histogram[idx]++;
  });

  const maxCount = Math.max(...histogram);

  return (
    <div className="h-32 flex items-end justify-between gap-0.5">
      {histogram.map((count, i) => {
        const binCenter = minSpeed + (i + 0.5) * binWidth;
        const color = speedToColor(binCenter, minSpeed, maxSpeed);
        const height = maxCount > 0 ? (count / maxCount) * 100 : 0;
        return (
          <div
            key={i}
            className="flex-1 flex items-end"
            title={`${binCenter.toFixed(0)} km/h: ${count} samples`}
          >
            <div
              className="w-full rounded-t"
              style={{
                height: `${height}%`,
                backgroundColor: color,
                minHeight: count > 0 ? '2px' : '0',
              }}
            />
          </div>
        );
      })}
    </div>
  );
}