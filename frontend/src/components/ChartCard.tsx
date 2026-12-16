import { ReactNode } from 'react';
import { ChartSkeleton } from './Skeletons';
import { EmptyState, ErrorState } from './StateCards';

interface ChartCardProps {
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
}: ChartCardProps) {
  return (
    <section className="rounded-xl border border-[#1f2330] bg-[#11131a] p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {icon}
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-white truncate">{title}</h2>
            {subtitle && <p className="text-xs text-[#8b909c] truncate">{subtitle}</p>}
          </div>
        </div>
        {action}
      </div>

      {error ? (
        <ErrorState message={error} onFallbackToSimulated={onFallbackToSimulated} />
      ) : loading ? (
        <ChartSkeleton />
      ) : empty ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div className="w-full overflow-x-auto sm:overflow-visible">
          <div className="min-w-[420px] sm:min-w-0 w-full">{children}</div>
        </div>
      )}
    </section>
  );
}
