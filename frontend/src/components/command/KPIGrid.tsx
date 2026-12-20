import { Disc, Gauge, Thermometer, Timer } from 'lucide-react';
import { KpiCard, LoadingSkeleton } from '../ui';
import type { CompoundFit, DegradationAnalysis, LapRecord } from '../../types';

export interface KPIGridProps {
  laps: LapRecord[];
  degradation: DegradationAnalysis | null;
  activeFit: (CompoundFit & { compound: string }) | null;
  driver: string;
  session: string;
  loading: boolean;
}

export function KPIGrid({
  laps,
  degradation,
  activeFit,
  driver,
  session,
  loading,
}: KPIGridProps) {
  if (loading && !degradation) {
    return <LoadingSkeleton variant="kpi" count={4} />;
  }

  const lapTimes = laps.map((l) => l.lap_time).filter((v) => Number.isFinite(v));
  const bestLap = lapTimes.length > 0 ? Math.min(...lapTimes) : null;
  const avgLap = lapTimes.length > 0 ? lapTimes.reduce((a, b) => a + b, 0) / lapTimes.length : null;
  const bestVsAvg = bestLap !== null && avgLap !== null ? bestLap - avgLap : null;

  const speeds = laps
    .map((l) => l.top_speed_kmh)
    .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));
  const maxSpeed = speeds.length > 0 ? Math.max(...speeds) : null;
  const avgSpeed = speeds.length > 0 ? speeds.reduce((a, b) => a + b, 0) / speeds.length : null;

  const temps = laps
    .map((l) => l.track_temp)
    .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));
  const avgTrackTemp = temps.length > 0 ? temps.reduce((a, b) => a + b, 0) / temps.length : null;
  const minTrackTemp = temps.length > 0 ? Math.min(...temps) : null;
  const maxTrackTemp = temps.length > 0 ? Math.max(...temps) : null;

  const degSlope = activeFit ? activeFit.k : null;

  return (
    <section
      aria-label="Session Key Performance Indicators"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5"
    >
      <KpiCard
        label="Best Lap Time"
        value={bestLap !== null ? bestLap.toFixed(3) : 'Unavailable'}
        unit={bestLap !== null ? 's' : undefined}
        trend={bestVsAvg !== null && bestVsAvg <= 0 ? 'up' : 'neutral'}
        trendValue={bestVsAvg !== null ? `${bestVsAvg.toFixed(2)}s vs avg` : undefined}
        subtext={bestLap !== null ? `${driver} · ${session} (${lapTimes.length} laps)` : 'No valid lap times'}
        subtextTone="neutral"
        icon={Timer}
        accentColor="#10b981"
        sparkline={lapTimes.slice(0, 16)}
        delay={0}
      />

      <KpiCard
        label="Top Speed"
        value={maxSpeed !== null ? Math.round(maxSpeed) : 'Unavailable'}
        unit={maxSpeed !== null ? 'km/h' : undefined}
        trend="neutral"
        trendValue={avgSpeed !== null ? `Avg ${Math.round(avgSpeed)} km/h` : undefined}
        subtext={speeds.length > 0 ? `Peak speed trap (${speeds.length} laps)` : 'Speed trap absent in source'}
        subtextTone="neutral"
        icon={Gauge}
        accentColor="#22d3ee"
        sparkline={speeds.slice(0, 16)}
        delay={0.05}
      />

      <KpiCard
        label="Average Track Temp"
        value={avgTrackTemp !== null ? avgTrackTemp.toFixed(1) : 'Unavailable'}
        unit={avgTrackTemp !== null ? '°C' : undefined}
        trend="neutral"
        trendValue={
          minTrackTemp !== null && maxTrackTemp !== null
            ? `${minTrackTemp.toFixed(0)}–${maxTrackTemp.toFixed(0)}°C`
            : undefined
        }
        subtext={temps.length > 0 ? 'Asphalt track temp (track_temp)' : 'Track temp sensor unavailable'}
        subtextTone="neutral"
        icon={Thermometer}
        accentColor="#f59e0b"
        sparkline={temps.slice(0, 16)}
        delay={0.1}
      />

      <KpiCard
        label="Tyre Degradation"
        value={degSlope !== null ? `${degSlope >= 0 ? '+' : ''}${degSlope.toFixed(3)}` : 'Unavailable'}
        unit={degSlope !== null ? 's/lap' : undefined}
        trend={degSlope !== null ? (degSlope > 0.03 ? 'down' : 'up') : 'neutral'}
        trendValue={activeFit ? `R² ${activeFit.r2.toFixed(2)}` : undefined}
        subtext={
          activeFit
            ? `${activeFit.compound} linear slope (${degradation?.n_used ?? 0} clean laps)`
            : 'Insufficient clean laps for OLS fit'
        }
        subtextTone={degSlope !== null && degSlope > 0 ? 'down' : 'neutral'}
        icon={Disc}
        accentColor="#E10600"
        sparkline={
          activeFit
            ? laps.slice(0, 14).map((l) => Number((activeFit.T0 + activeFit.k * l.tyre_age).toFixed(3)))
            : undefined
        }
        delay={0.15}
      />
    </section>
  );
}
