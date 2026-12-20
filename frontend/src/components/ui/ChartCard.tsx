import { ReactNode } from 'react';
import { LoadingSkeleton } from './LoadingSkeleton';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';

export interface ChartCardProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  action?: ReactNode;
  loading?: boolean;
  error?: string;
  empty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  onFallbackToSimulated?: () => void;
  children: ReactNode;
  className?: string;
}

export function ChartCard({
  title,
  subtitle,
  icon,
  action,
  loading,
  error,
  empty,
  emptyTitle = 'No chart data',
  emptyDescription = 'Adjust filters or switch data mode to load telemetry.',
  onFallbackToSimulated,
  children,
  className,
}: ChartCardProps) {
  return (
    <section className={`telemetry-panel relative overflow-hidden rounded-xl p-4 sm:p-5 ${className || ''}`}>
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="h-4 w-[3px] rounded-full bg-[#ff1e2d] shrink-0" aria-hidden="true" />
          {icon}
          <div className="min-w-0">
            <h2 className="font-display text-sm font-semibold tracking-tight text-slate-50 truncate">{title}</h2>
            {subtitle && <p className="text-[11.5px] text-slate-400 truncate">{subtitle}</p>}
          </div>
        </div>
        {action}
      </div>

      {error ? (
        <ErrorState message={error} onFallbackToSimulated={onFallbackToSimulated} />
      ) : loading ? (
        <LoadingSkeleton variant="chart" />
      ) : empty ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div className="w-full max-w-full overflow-x-auto sm:overflow-visible">
          <div className="min-w-[300px] sm:min-w-0 w-full">{children}</div>
        </div>
      )}
    </section>
  );
}
