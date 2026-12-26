import { Activity } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import type { LapRecord, TelemetryLapData } from '../../types';

export interface PerformanceMetricsCardProps {
  telemetryLap: TelemetryLapData | null;
  laps: LapRecord[];
  loading: boolean;
}

interface GaugeItem {
  label: string;
  valueText: string;
  unit: string;
  pct: number | null;
  color: string;
  sublabel: string;
}

function CircularGauge({ item }: { item: GaugeItem }) {
  const prefersReduced = useReducedMotion();
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const normalized = item.pct !== null ? Math.max(0, Math.min(100, item.pct)) : 0;
  const dashOffset = circumference * (1 - normalized / 100);

  return (
    <div className="rounded-xl border border-white/10 bg-[#151E2A] p-3 flex flex-col items-center text-center">
      <div className="relative h-20 w-20 flex items-center justify-center">
        <svg viewBox="0 0 72 72" className="h-20 w-20 -rotate-90" aria-hidden="true">
          <circle
            cx="36"
            cy="36"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="6"
          />
          {item.pct !== null && (
            <motion.circle
              cx="36"
              cy="36"
              r={radius}
              fill="none"
              stroke={item.color}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              initial={prefersReduced ? { strokeDashoffset: dashOffset } : { strokeDashoffset: circumference }}
              animate={{ strokeDashoffset: dashOffset }}
              transition={{ duration: prefersReduced ? 0 : 0.65, ease: 'easeOut' }}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-sm font-bold text-[#F2F4F7] tabular-nums">
            {item.valueText}
          </span>
          {item.unit && item.valueText !== 'N/A' && (
            <span className="font-mono text-[9px] text-[#9BA5B4]">{item.unit}</span>
          )}
        </div>
      </div>

      <div className="mt-1.5 text-[11px] font-semibold text-[#F2F4F7]">{item.label}</div>
      <div className="text-[9.5px] font-mono text-[#9BA5B4] truncate max-w-full">{item.sublabel}</div>
    </div>
  );
}

function validAvg(arr?: Array<number | null> | null): number | null {
  if (!arr || !arr.length) return null;
  const nums = arr.filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));
  if (!nums.length) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function validMax(arr?: Array<number | null> | null): number | null {
  if (!arr || !arr.length) return null;
  const nums = arr.filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));
  if (!nums.length) return null;
  return Math.max(...nums);
}

export function PerformanceMetricsCard({ telemetryLap, laps, loading }: PerformanceMetricsCardProps) {
  const telThrottle = validAvg(telemetryLap?.throttle_pct);
  const lapThrottleVals = laps
    .map((l) => l.full_throttle_pct)
    .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));
  const avgThrottle =
    telThrottle !== null
      ? telThrottle
      : lapThrottleVals.length
        ? lapThrottleVals.reduce((a, b) => a + b, 0) / lapThrottleVals.length
        : null;

  const avgBrake = validAvg(telemetryLap?.brake_pct);
  const peakBrake = validMax(telemetryLap?.brake_pct);

  const telMaxSpeed = validMax(telemetryLap?.speed_kmh);
  const lapSpeedVals = laps
    .map((l) => l.top_speed_kmh)
    .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));
  const peakSpeed =
    telMaxSpeed !== null
      ? telMaxSpeed
      : lapSpeedVals.length
        ? Math.max(...lapSpeedVals)
        : null;

  const tempVals = laps
    .map((l) => l.track_temp)
    .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));
  const avgTemp = tempVals.length ? tempVals.reduce((a, b) => a + b, 0) / tempVals.length : null;

  const gauges: GaugeItem[] = [
    {
      label: 'Throttle',
      valueText: avgThrottle !== null ? `${Math.round(avgThrottle)}` : 'N/A',
      unit: '%',
      pct: avgThrottle,
      color: '#10b981',
      sublabel: loading ? 'Loading...' : avgThrottle !== null ? 'Mean lap application' : 'Unavailable',
    },
    {
      label: 'Brake',
      valueText: avgBrake !== null ? `${Math.round(avgBrake)}` : 'N/A',
      unit: '%',
      pct: avgBrake,
      color: '#E10600',
      sublabel: peakBrake !== null ? `Peak ${Math.round(peakBrake)}%` : 'Unavailable',
    },
    {
      label: 'Speed',
      valueText: peakSpeed !== null ? `${Math.round(peakSpeed)}` : 'N/A',
      unit: 'km/h',
      pct: peakSpeed !== null ? (peakSpeed / 360) * 100 : null,
      color: '#22d3ee',
      sublabel: peakSpeed !== null ? 'Peak lap speed' : 'Unavailable',
    },
    {
      label: 'Track Temp',
      valueText: avgTemp !== null ? avgTemp.toFixed(1) : 'N/A',
      unit: '°C',
      pct: avgTemp !== null ? (avgTemp / 60) * 100 : null,
      color: '#f59e0b',
      sublabel: avgTemp !== null ? 'Asphalt temp' : 'Unavailable',
    },
  ];

  return (
    <section className="h-full rounded-xl border border-white/10 bg-[#101722] p-4 sm:p-5 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span className="h-4 w-[3px] rounded-full bg-[#E10600] shrink-0" aria-hidden="true" />
          <Activity className="h-4 w-4 text-cyan-400 shrink-0" />
          <h2 className="font-display text-sm font-semibold text-[#F2F4F7]">Performance Metrics</h2>
        </div>
        <Link
          to="/telemetry"
          className="text-[11px] font-mono text-[#9BA5B4] hover:text-[#F2F4F7] transition-colors"
        >
          Telemetry Lab →
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {gauges.map((g) => (
          <CircularGauge key={g.label} item={g} />
        ))}
      </div>
    </section>
  );
}
