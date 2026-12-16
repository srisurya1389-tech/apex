import { motion } from 'framer-motion';
import { LucideIcon } from 'lucide-react';

interface KpiCardProps {
  label: string;
  value: string;
  subtext?: string;
  subtextTone?: 'positive' | 'negative' | 'neutral';
  icon: LucideIcon;
  accentColor?: string;
  sparkline?: number[];
}

export function KpiCard({
  label,
  value,
  subtext,
  subtextTone = 'neutral',
  icon: Icon,
  accentColor = '#38bdf8',
  sparkline,
}: KpiCardProps) {
  const pts = sparkline && sparkline.length > 1 ? sparkline : [4, 6, 5, 8, 7, 10, 9, 12];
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

  const toneClass =
    subtextTone === 'positive'
      ? 'text-emerald-400'
      : subtextTone === 'negative'
        ? 'text-red-400'
        : 'text-[#8b909c]';

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="relative overflow-hidden rounded-xl border border-[#1f2330] bg-[#11131a] px-4 py-3.5 shadow-sm"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#171a24]"
            style={{ color: accentColor }}
          >
            <Icon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-[#8b909c] truncate">{label}</div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-xl font-bold tracking-tight text-white tabular-nums truncate">
                {value}
              </span>
              {subtext && (
                <span className={`text-[11px] font-medium whitespace-nowrap ${toneClass}`}>
                  {subtext}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <svg
        viewBox="0 0 100 24"
        preserveAspectRatio="none"
        className="mt-2.5 h-5 w-full block opacity-85"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`grad-${label.replace(/\s+/g, '-')}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.28" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <polygon fill={`url(#grad-${label.replace(/\s+/g, '-')})`} points={areaPoints} />
        <polyline fill="none" stroke={accentColor} strokeWidth="1.5" points={linePoints} />
      </svg>
    </motion.div>
  );
}
