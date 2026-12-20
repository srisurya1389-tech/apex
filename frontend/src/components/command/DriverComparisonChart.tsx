import { ArrowRight, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CHART_AXIS_TICK, CHART_COLORS, CHART_GRID_PROPS, ChartCard } from '../ui';
import type { PcaResponse } from '../../types';

type DriverSummaryItem = NonNullable<PcaResponse['driver_summary']>[number];

export interface DriverComparisonChartProps {
  drivers: DriverSummaryItem[];
  activeDriver: string;
  loading: boolean;
  error?: string;
  sourceLabel?: string;
  onFallbackToSimulated?: () => void;
}

function DriverCompareTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload?: DriverSummaryItem }>;
}) {
  if (!active || !payload?.length || !payload[0]?.payload) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-xl border border-white/15 bg-[#101722]/95 backdrop-blur px-3 py-2 text-xs shadow-2xl space-y-1">
      <div className="font-semibold text-[#F2F4F7]">
        {d.driver} · {d.n_laps} clean laps
      </div>
      <div className="font-mono text-[#FF3030] tabular-nums">Avg Lap: {d.avg_lap_time.toFixed(3)}s</div>
      <div className="font-mono text-cyan-400 tabular-nums">Best Lap: {d.best_lap_time.toFixed(3)}s</div>
      <div className="font-mono text-[#9BA5B4] tabular-nums">
        Deg Slope k: {d.deg_slope_k >= 0 ? '+' : ''}
        {d.deg_slope_k.toFixed(4)} s/lap
      </div>
    </div>
  );
}

export function DriverComparisonChart({
  drivers,
  activeDriver,
  loading,
  error,
  sourceLabel,
  onFallbackToSimulated,
}: DriverComparisonChartProps) {
  return (
    <ChartCard
      title="Driver Comparison (Avg Lap, Best Lap & Degradation)"
      subtitle={sourceLabel || 'Multi-driver clean pace and OLS tyre degradation comparison'}
      icon={<Users className="h-4 w-4 text-cyan-400" />}
      loading={loading}
      error={error}
      onFallbackToSimulated={onFallbackToSimulated}
      empty={!loading && !error && drivers.length === 0}
      emptyTitle="Driver Comparison Unavailable"
      emptyDescription="No multi-driver summary returned for the selected session."
      action={
        <Link
          to="/performance"
          className="pitwall-btn-ghost inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium"
        >
          <span>PCA</span>
          <ArrowRight className="h-3 w-3" />
        </Link>
      }
    >
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={drivers} margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
          <CartesianGrid {...CHART_GRID_PROPS} />
          <XAxis dataKey="driver" interval={0} stroke={CHART_COLORS.axis} tick={CHART_AXIS_TICK} />
          <YAxis
            domain={[(dMin: number) => Math.floor((dMin - 0.4) * 10) / 10, (dMax: number) => Math.ceil((dMax + 0.4) * 10) / 10]}
            stroke={CHART_COLORS.axis}
            tick={CHART_AXIS_TICK}
            tickFormatter={(v: number) => `${v.toFixed(1)}s`}
            width={54}
          />
          <Tooltip
            isAnimationActive={false}
            cursor={{ fill: 'rgba(255,255,255,0.04)' }}
            wrapperStyle={{ outline: 'none', zIndex: 30, pointerEvents: 'none' }}
            content={<DriverCompareTooltip />}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar dataKey="avg_lap_time" name="Avg Lap (s)" radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {drivers.map((entry) => (
              <Cell
                key={entry.driver}
                fill={entry.driver === activeDriver ? '#E10600' : '#9BA5B4'}
              />
            ))}
          </Bar>
          <Bar
            dataKey="best_lap_time"
            name="Best Lap (s)"
            fill={CHART_COLORS.cyan}
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>

      {drivers.length > 0 && (
        <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2.5 border-t border-white/10">
          {drivers.slice(0, 4).map((d) => {
            const isSelected = d.driver === activeDriver;
            return (
              <div
                key={d.driver}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${
                  isSelected
                    ? 'border-[#E10600]/60 bg-[#E10600]/10'
                    : 'border-white/10 bg-[#151E2A]'
                }`}
              >
                <div className="flex items-center justify-between font-mono">
                  <span className={isSelected ? 'font-bold text-[#FF3030]' : 'font-semibold text-[#F2F4F7]'}>
                    {d.driver}
                  </span>
                  <span className="text-[#9BA5B4]">{d.n_laps}L</span>
                </div>
                <div className="mt-0.5 font-mono text-[10.5px] text-[#9BA5B4] tabular-nums">
                  k: <span className="text-[#F2F4F7]">{d.deg_slope_k >= 0 ? '+' : ''}{d.deg_slope_k.toFixed(3)}s</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </ChartCard>
  );
}
