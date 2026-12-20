import React from 'react';

export type SkeletonVariant = 'kpi' | 'chart' | 'table' | 'text';
export type SkeletonSize = 'sm' | 'md' | 'lg';

export interface LoadingSkeletonProps {
  variant?: SkeletonVariant;
  size?: SkeletonSize;
  count?: number;
  rows?: number;
  className?: string;
  style?: React.CSSProperties;
}

export function LoadingSkeleton({
  variant = 'chart',
  size = 'md',
  count = 1,
  rows,
  className,
  style,
}: LoadingSkeletonProps) {
  const effectiveCount = rows ?? count;
  const baseClass =
    'animate-pulse bg-gradient-to-r from-[#151924] via-[#1c2130] to-[#151924] bg-[length:200%_100%]';
  const animationStyle = { animation: 'shimmer 1.5s infinite' };

  const variants = {
    kpi: (
      <div className={`grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 ${className || ''}`} style={style}>
        {Array.from({ length: effectiveCount }).map((_, i) => (
          <div
            key={i}
            className={`${baseClass} rounded-xl border border-white/[0.08] bg-[#12151e] p-4`}
            style={animationStyle}
          >
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-[#1e2331]" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-24 rounded bg-[#1e2331]" />
                <div className="h-6 w-28 rounded bg-[#262c3d]" />
              </div>
            </div>
            <div className="mt-3 h-5 w-full rounded bg-[#171b26]" />
          </div>
        ))}
      </div>
    ),
    chart: (
      <div
        className={`w-full ${size === 'sm' ? 'h-[200px]' : size === 'lg' ? 'h-[350px]' : 'h-[260px]'} rounded-lg bg-[#0d1017] border border-white/[0.06] ${className || ''}`}
        style={{ ...animationStyle, ...style }}
      >
        <div className="flex items-end gap-2 p-4 h-full">
          {Array.from({ length: 16 }).map((_, i) => (
            <div key={i} className="flex-1 rounded-t bg-[#1c2130]" style={{ height: `${30 + ((i * 19) % 60)}%` }} />
          ))}
        </div>
      </div>
    ),
    table: (
      <div className={`space-y-2.5 ${className || ''}`} style={style}>
        {Array.from({ length: effectiveCount }).map((_, i) => (
          <div key={i} className={`${baseClass} h-9 w-full rounded bg-[#171b26]`} style={animationStyle} />
        ))}
      </div>
    ),
    text: (
      <div className={`space-y-3 ${className || ''}`} style={style}>
        {Array.from({ length: effectiveCount }).map((_, i) => (
          <div
            key={i}
            className={`${baseClass} h-4 rounded ${i === count - 1 ? 'w-3/4' : 'w-full'}`}
            style={animationStyle}
          />
        ))}
      </div>
    ),
  };

  return variants[variant];
}
