import { useEffect, useMemo, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Pause, Play, ZoomIn, ZoomOut } from 'lucide-react';
import type { CircuitTrackData } from '../types';

interface CircuitMapSvgProps {
  event: string;
}

interface ProjectedPoint {
  x: number;
  y: number;
  distance: number;
  speed: number;
  sector: 1 | 2 | 3;
}

function projectTrack(track: CircuitTrackData | null): {
  pts: ProjectedPoint[];
  s1: string;
  s2: string;
  s3: string;
  racingLine: string;
} | null {
  if (!track || track.x.length < 6 || track.y.length < 6 || track.distance.length !== track.x.length) {
    return null;
  }

  const scale = 140;
  const offsetX = 40;
  const offsetY = 8;
  const s1End = track.sectors?.[0] ?? 0.33;
  const s2End = track.sectors?.[1] ?? 0.66;

  const pts: ProjectedPoint[] = track.x.map((rawX, idx) => {
    const d = track.distance[idx];
    const sector: 1 | 2 | 3 = d <= s1End ? 1 : d <= s2End ? 2 : 3;
    return {
      x: Number((rawX * scale + offsetX).toFixed(1)),
      y: Number((track.y[idx] * scale + offsetY).toFixed(1)),
      distance: d,
      speed: track.speed_kmh[idx] ?? 210,
      sector,
    };
  });

  const s1Idx: number[] = [];
  const s2Idx: number[] = [];
  const s3Idx: number[] = [];
  pts.forEach((p, i) => {
    if (p.sector === 1) s1Idx.push(i);
    else if (p.sector === 2) s2Idx.push(i);
    else s3Idx.push(i);
  });
  if (s1Idx.length && s2Idx.length) s2Idx.unshift(s1Idx[s1Idx.length - 1]);
  if (s2Idx.length && s3Idx.length) s3Idx.unshift(s2Idx[s2Idx.length - 1]);
  if (s3Idx.length && s1Idx.length) s3Idx.push(s1Idx[0]);

  const toPath = (indices: number[]) =>
    indices.length >= 2 ? `M ${indices.map((i) => `${pts[i].x} ${pts[i].y}`).join(' L ')}` : '';

  // Compute slightly smoothed apex racing line toward track centroid
  const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
  const cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
  const racingPts = pts.map((p) => {
    const pull = p.speed < 190 ? 0.065 : 0.015;
    return `${(p.x + (cx - p.x) * pull).toFixed(1)} ${(p.y + (cy - p.y) * pull).toFixed(1)}`;
  });

  return {
    pts,
    s1: toPath(s1Idx),
    s2: toPath(s2Idx),
    s3: toPath(s3Idx),
    racingLine: `M ${racingPts.join(' L ')} Z`,
  };
}

export function CircuitMapSvg({ event }: CircuitMapSvgProps) {
  const prefersReduced = useReducedMotion();
  const [track, setTrack] = useState<CircuitTrackData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<boolean>(false);
  const [activeSector, setActiveSector] = useState<'ALL' | 1 | 2 | 3>('ALL');
  const [playing, setPlaying] = useState<boolean>(true);
  const [zoom, setZoom] = useState<number>(1);
  const [cursorIdx, setCursorIdx] = useState<number>(0);

  useEffect(() => {
    if (!event) return;
    let cancelled = false;
    setLoading(true);
    setError(false);

    fetch(`/api/circuit/track?source=simulated&event=${encodeURIComponent(event)}`)
      .then(async (r) => {
        if (!r.ok) throw new Error('Track outline unavailable');
        return (await r.json()) as CircuitTrackData;
      })
      .then((data) => {
        if (!cancelled) {
          setTrack(data);
          setCursorIdx(0);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTrack(null);
          setError(true);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [event]);

  const geometry = useMemo(() => projectTrack(track), [track]);

  useEffect(() => {
    if (!geometry || !playing || prefersReduced) return;
    const id = window.setInterval(() => {
      setCursorIdx((i) => (i + 1) % geometry.pts.length);
    }, 85);
    return () => window.clearInterval(id);
  }, [geometry, playing, prefersReduced]);

  const carPt = geometry ? geometry.pts[cursorIdx % geometry.pts.length] : null;
  const lapPct = geometry ? Math.round(((cursorIdx % geometry.pts.length) / geometry.pts.length) * 100) : 0;

  return (
    <div className="flex flex-col justify-between h-full gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
        <div className="flex items-center gap-1">
          {(['ALL', 1, 2, 3] as const).map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => setActiveSector(sec)}
              className={`rounded px-1.5 py-0.5 font-mono transition-colors ${
                activeSector === sec
                  ? 'bg-[#E10600]/20 text-white border border-[#E10600]/70'
                  : 'text-[#9BA5B4] hover:text-[#F2F4F7] border border-transparent'
              }`}
            >
              {sec === 'ALL' ? 'ALL' : `S${sec}`}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? 'Pause track car animation' : 'Play track car animation'}
            className="rounded border border-white/10 bg-[#151E2A] p-1 text-[#9BA5B4] hover:text-[#F2F4F7] hover:border-white/20"
          >
            {playing ? <Pause className="h-2.5 w-2.5" /> : <Play className="h-2.5 w-2.5" />}
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.2).toFixed(1))))}
            aria-label="Zoom in circuit"
            className="rounded border border-white/10 bg-[#151E2A] p-1 text-[#9BA5B4] hover:text-[#F2F4F7] hover:border-white/20"
          >
            <ZoomIn className="h-2.5 w-2.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.2).toFixed(1))))}
            aria-label="Zoom out circuit"
            className="rounded border border-white/10 bg-[#151E2A] p-1 text-[#9BA5B4] hover:text-[#F2F4F7] hover:border-white/20"
          >
            <ZoomOut className="h-2.5 w-2.5" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-[145px] w-full animate-pulse rounded-md bg-[#151E2A]" aria-label="Loading circuit map" />
      ) : error || !geometry ? (
        <div className="h-[145px] w-full flex items-center justify-center text-center text-[11px] text-[#9BA5B4] px-2">
          GeoJSON track layout unavailable for {event}.
        </div>
      ) : (
        <div className="overflow-hidden rounded-md bg-[#080B10] border border-white/10 p-1">
          <svg
            viewBox="0 0 220 156"
            className="w-full max-h-[148px] transition-transform duration-150"
            style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
            role="img"
            aria-label={`${event} GeoJSON animated sector layout`}
          >
            {geometry.s1 && <path d={geometry.s1} fill="none" stroke="#1e2433" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />}
            {geometry.s2 && <path d={geometry.s2} fill="none" stroke="#1e2433" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />}
            {geometry.s3 && <path d={geometry.s3} fill="none" stroke="#1e2433" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />}

            <path d={geometry.racingLine} fill="none" stroke="#e2e8f0" strokeOpacity="0.28" strokeWidth="1" strokeDasharray="3 3" />

            {geometry.s1 && (
              <path
                d={geometry.s1}
                fill="none"
                stroke="#22c55e"
                strokeWidth={activeSector === 1 ? '4.2' : '3'}
                strokeOpacity={activeSector === 'ALL' || activeSector === 1 ? 1 : 0.22}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {geometry.s2 && (
              <path
                d={geometry.s2}
                fill="none"
                stroke="#3b82f6"
                strokeWidth={activeSector === 2 ? '4.2' : '3'}
                strokeOpacity={activeSector === 'ALL' || activeSector === 2 ? 1 : 0.22}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {geometry.s3 && (
              <path
                d={geometry.s3}
                fill="none"
                stroke="#e10600"
                strokeWidth={activeSector === 3 ? '4.2' : '3'}
                strokeOpacity={activeSector === 'ALL' || activeSector === 3 ? 1 : 0.22}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {carPt && (
              <g>
                <circle cx={carPt.x} cy={carPt.y} r="6.2" fill="#e10600" fillOpacity="0.26" />
                <circle cx={carPt.x} cy={carPt.y} r="3.4" fill="#ffffff" stroke="#e10600" strokeWidth="1.6" />
              </g>
            )}
          </svg>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#CBD5E1] px-0.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" />S1</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-500" />S2</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#e10600]" />S3</span>
        </div>
        {carPt && (
          <span className="font-mono text-[10px] text-sky-300 tabular-nums">
            S{carPt.sector} · {Math.round(carPt.speed)} km/h · {lapPct}%
          </span>
        )}
      </div>
      {track?.geojson_id && (
        <div className="text-[9.5px] font-mono text-[#6e7b8f] truncate px-0.5">
          {track.geometry_source || 'GeoJSON'} ({track.geojson_id}) · {track.physical_length_m ? `${track.physical_length_m} m` : 'simulated'}
        </div>
      )}
    </div>
  );
}
