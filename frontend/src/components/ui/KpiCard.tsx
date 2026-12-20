import { useId } from 'react';
import { motion } from 'framer-motion';
import { LucideIcon } from 'lucide-react';
import { AnimatedNumber } from './AnimatedNumber';

export interface KpiCardProps {
  label: string;
  value: string | number;
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  subtext?: string;
  subtextTone?: 'up' | 'down' | 'neutral';
  icon?: LucideIcon;
  accentColor?: string;
  sparkline?: number[];
  className?: string;
}

export function KpiCard({
  label,
  value,
  trend,
  trendValue,
  subtext,
  subtextTone = 'neutral',
  icon: Icon,
  accentColor = '#22d3ee',
  sparkline,
  className,
}: KpiCardProps) {
  const gradId = useId();
  const hasSparkline = Boolean(sparkline && sparkline.length >= 2);
  const pts = hasSparkline ? (sparkline as number[]) : [0, 0];
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  const coords = pts.map((v, idx) => {
    const x = (idx / (pts.length - 1)) * 100;
    const y = 22 - ((v - min) / span) * 18;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const linePoints = coords.join(' ');
  const areaPoints = `0,24 ${linePoints} 100,24`;

  const trendColors = {
    up: 'text-emerald-400',
    down: 'text-[#ff4d5a]',
    neutral: 'text-slate-400',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.16 }}
      className={`telemetry-panel relative overflow-hidden rounded-xl px-4 py-3.5 transition-colors hover:border-white/[0.16] ${className || ''}`}
    >
      <div
        className="absolute inset-x-0 top-0 h-[2px] opacity-85"
        style={{ background: `linear-gradient(90deg, ${accentColor}, transparent 78%)` }}
        aria-hidden="true"
      />
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          {Icon && (
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#171b26]"
              style={{ color: accentColor }}
            >
              <Icon className="h-4 w-4" />
            </div>
          )}
          <div className="min-w-0">
            <div className="text-[10.5px] font-mono uppercase tracking-wider text-slate-400 truncate">{label}</div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-xl font-bold tracking-tight text-slate-50 font-mono tabular-nums truncate">
                <AnimatedNumber value={value} />
              </span>
              {trendValue && (
                <span className={`text-[11px] font-medium whitespace-nowrap ${trendColors[trend || 'neutral']}`}>
                  {trendValue}
                </span>
              )}
            </div>
            {subtext && (
              <div className="mt-0.5 text-[11px] font-medium whitespace-nowrap truncate">
                <span className={trendColors[subtextTone]}>{subtext}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {hasSparkline && (
        <svg
          viewBox="0 0 100 24"
          preserveAspectRatio="none"
          className="mt-2.5 h-5 w-full block opacity-90"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={accentColor} stopOpacity="0.28" />
              <stop offset="100%" stopColor={accentColor} stopOpacity="0.0" />
            </linearGradient>
          </defs>
          <polygon fill={`url(#${gradId})`} points={areaPoints} />
          <polyline fill="none" stroke={accentColor} strokeWidth="1.5" points={linePoints} />
        </svg>
      )}
    </motion.div>
  );
}
