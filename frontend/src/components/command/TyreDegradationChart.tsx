import { useMemo } from 'react';
import { ArrowRight, Disc } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CHART_AXIS_TICK,
  CHART_COLORS,
  CHART_GRID_PROPS,
  COMPOUND_COLORS,
  ChartCard,
} from '../ui';
import type { DegradationAnalysis, LapRecord } from '../../types';

export interface TyreDegradationChartProps {
  degradation: DegradationAnalysis | null;
  laps: LapRecord[];
  compound: string;
  onChangeCompound: (compound: string) => void;
  loading: boolean;
  error?: string;
  onFallbackToSimulated?: () => void;
  sourceMode: 'simulated' | 'fastf1';
  fallback?: boolean;
}

interface CompoundLapRow {
  lap: number;
  tyre_age: number;
  stint: number;
  compound: string;
  lap_time: number;
  SOFT?: number;
  MEDIUM?: number;
  HARD?: number;
  OTHER?: number;
  trend?: number;
  bandRange?: [number, number];
}

function CustomLapTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload?: CompoundLapRow }>;
}) {
  if (!active || !payload?.length || !payload[0]?.payload) return null;
  const row = payload[0].payload;
  const cmpColor = COMPOUND_COLORS[row.compound] || '#F2F4F7';
  return (
    <div className="rounded-xl border border-white/15 bg-[#101722]/95 backdrop-blur px-3 py-2 text-xs shadow-2xl space-y-1">
      <div className="font-semibold text-[#F2F4F7]">
        Lap {row.lap} · Stint {row.stint} · Tyre Age {row.tyre_age}
      </div>
      <div className="flex items-center gap-2 font-mono">
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: cmpColor }} />
        <span className="text-[#9BA5B4]">{row.compound}:</span>
        <span className="font-bold text-[#F2F4F7] tabular-nums">{row.lap_time.toFixed(3)}s</span>
      </div>
      {row.trend !== undefined && (
        <div className="font-mono text-cyan-400 tabular-nums">
          OLS Trend (T0 + kL): {row.trend.toFixed(3)}s
        </div>
      )}
      {row.bandRange && (
        <div className="font-mono text-[#9BA5B4] tabular-nums">
          95% CI: [{row.bandRange[0].toFixed(2)}s, {row.bandRange[1].toFixed(2)}s]
        </div>
      )}
    </div>
  );
}

export function TyreDegradationChart({
  degradation,
  laps,
  compound,
  onChangeCompound,
  loading,
  error,
  onFallbackToSimulated,
  sourceMode,
  fallback,
}: TyreDegradationChartProps) {
  const rows = useMemo<CompoundLapRow[]>(() => {
    const regByLap = new Map((degradation?.series || []).map((s) => [s.lap, s]));
    return laps.map((l) => {
      const compUpper = (l.compound || 'UNKNOWN').toUpperCase();
      const reg = regByLap.get(l.lap);
      const row: CompoundLapRow = {
        lap: l.lap,
        tyre_age: l.tyre_age,
        stint: l.stint,
        compound: compUpper,
        lap_time: l.lap_time,
        trend: reg?.linear_pred,
        bandRange:
          reg && Number.isFinite(reg.linear_band_low) && Number.isFinite(reg.linear_band_high)
            ? [reg.linear_band_low, reg.linear_band_high]
            : undefined,
      };
      if (compUpper === 'SOFT') row.SOFT = l.lap_time;
      else if (compUpper === 'MEDIUM') row.MEDIUM = l.lap_time;
      else if (compUpper === 'HARD') row.HARD = l.lap_time;
      else row.OTHER = l.lap_time;
      return row;
    });
  }, [laps, degradation]);

  const compoundSlopes = useMemo(() => {
    const per = degradation?.per_compound_linear || {};
    return Object.entries(per).map(([comp, fit]) => ({
      compound: comp,
      k: fit.k,
      r2: fit.r2,
    }));
  }, [degradation]);

  const hasSoft = rows.some((r) => r.SOFT !== undefined);
  const hasMedium = rows.some((r) => r.MEDIUM !== undefined);
  const hasHard = rows.some((r) => r.HARD !== undefined);
  const hasOther = rows.some((r) => r.OTHER !== undefined);

  return (
    <ChartCard
      title="Lap Time & Tyre Degradation Progression"
      subtitle={`${
        fallback ? 'Simulated fallback' : sourceMode === 'simulated' ? 'Simulated laps' : 'FastF1 historical laps'
      } · Measured lap time (s) by compound with OLS linear trend`}
      icon={<Disc className="h-4 w-4 text-[#E10600]" />}
      loading={loading}
      error={error}
      onFallbackToSimulated={sourceMode === 'fastf1' ? onFallbackToSimulated : undefined}
      empty={!loading && !error && rows.length === 0}
      emptyTitle="No laps match selected compound"
      emptyDescription="Choose All compounds or adjust your session filter to view lap-time progression."
      action={
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-white/10 bg-[#151E2A] p-0.5 text-[10.5px]">
            {(['ALL', 'SOFT', 'MEDIUM', 'HARD'] as const).map((cmp) => (
              <button
                key={cmp}
                type="button"
                onClick={() => onChangeCompound(cmp)}
                className={`rounded-md px-2 py-0.5 font-mono font-semibold transition-colors ${
                  compound === cmp
                    ? 'bg-[#E10600] text-white'
                    : 'text-[#9BA5B4] hover:text-[#F2F4F7]'
                }`}
              >
                {cmp}
              </button>
            ))}
          </div>
          <Link
            to="/degradation"
            className="pitwall-btn-ghost inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium"
          >
            <span>Lab</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      }
    >
      {compoundSlopes.length > 0 && (
        <div className="mb-2.5 flex flex-wrap items-center gap-2 text-[11px]">
          <span className="font-mono text-[#9BA5B4]">Fitted slopes (T = T0 + kL):</span>
          {compoundSlopes.map((c) => (
            <span
              key={c.compound}
              className="rounded-md border border-white/10 bg-[#151E2A] px-2 py-0.5 font-mono text-[10.5px]"
              style={{ color: COMPOUND_COLORS[c.compound] || '#F2F4F7' }}
            >
              {c.compound}: {c.k >= 0 ? '+' : ''}
              {c.k.toFixed(3)}s/lap (R² {c.r2.toFixed(2)})
            </span>
          ))}
        </div>
      )}

      <ResponsiveContainer width="100%" height={255}>
        <ComposedChart data={rows} margin={{ top: 8, right: 12, left: 4, bottom: 24 }}>
          <CartesianGrid {...CHART_GRID_PROPS} />
          <XAxis
            dataKey="lap"
            stroke={CHART_COLORS.axis}
            tick={CHART_AXIS_TICK}
            label={{ value: 'Lap Number', position: 'insideBottom', offset: -4, fill: '#9BA5B4', fontSize: 11 }}
          />
          <YAxis
            domain={[(dMin: number) => Math.floor((dMin - 0.25) * 10) / 10, (dMax: number) => Math.ceil((dMax + 0.25) * 10) / 10]}
            stroke={CHART_COLORS.axis}
            tick={CHART_AXIS_TICK}
            tickFormatter={(v: number) => `${v.toFixed(1)}s`}
            width={56}
            label={{
              value: 'Lap Time (s)',
              angle: -90,
              position: 'insideLeft',
              offset: 6,
              fill: '#9BA5B4',
              fontSize: 11,
            }}
          />
          <Tooltip
            isAnimationActive={false}
            cursor={{ stroke: 'rgba(255,255,255,0.16)', strokeWidth: 1, strokeDasharray: '3 3' }}
            wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
            content={<CustomLapTooltip />}
          />
          <Legend wrapperStyle={{ fontSize: 11, paddingTop: 10 }} />
          <Area
            type="monotone"
            dataKey="bandRange"
            name="95% Student-t CI"
            stroke="none"
            fill={CHART_COLORS.cyan}
            fillOpacity={0.14}
            isAnimationActive={false}
          />
          {hasSoft && (
            <Line
              type="monotone"
              dataKey="SOFT"
              name="SOFT (Measured)"
              stroke={COMPOUND_COLORS.SOFT}
              strokeWidth={2}
              dot={{ r: 2.5, fill: COMPOUND_COLORS.SOFT, strokeWidth: 0 }}
              activeDot={{ r: 4.5, fill: COMPOUND_COLORS.SOFT, stroke: '#ffffff', strokeWidth: 1.5 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          )}
          {hasMedium && (
            <Line
              type="monotone"
              dataKey="MEDIUM"
              name="MEDIUM (Measured)"
              stroke={COMPOUND_COLORS.MEDIUM}
              strokeWidth={2}
              dot={{ r: 2.5, fill: COMPOUND_COLORS.MEDIUM, strokeWidth: 0 }}
              activeDot={{ r: 4.5, fill: COMPOUND_COLORS.MEDIUM, stroke: '#ffffff', strokeWidth: 1.5 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          )}
          {hasHard && (
            <Line
              type="monotone"
              dataKey="HARD"
              name="HARD (Measured)"
              stroke={COMPOUND_COLORS.HARD}
              strokeWidth={2}
              dot={{ r: 2.5, fill: COMPOUND_COLORS.HARD, strokeWidth: 0 }}
              activeDot={{ r: 4.5, fill: COMPOUND_COLORS.HARD, stroke: '#ffffff', strokeWidth: 1.5 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          )}
          {hasOther && (
            <Line
              type="monotone"
              dataKey="OTHER"
              name="INTER / WET"
              stroke={COMPOUND_COLORS.INTERMEDIATE}
              strokeWidth={2}
              dot={{ r: 2.5, fill: COMPOUND_COLORS.INTERMEDIATE, strokeWidth: 0 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          )}
          <Line
            type="monotone"
            dataKey="trend"
            name="OLS Linear Trend"
            stroke={CHART_COLORS.cyan}
            strokeWidth={1.6}
            strokeDasharray="5 4"
            dot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
