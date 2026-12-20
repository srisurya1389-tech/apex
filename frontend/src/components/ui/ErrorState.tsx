import { AlertTriangle } from 'lucide-react';

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  onFallbackToSimulated?: () => void;
  className?: string;
}

export function ErrorState({
  title = 'Data unavailable',
  message,
  onRetry,
  retryLabel = 'Retry',
  onFallbackToSimulated,
  className,
}: ErrorStateProps) {
  return (
    <div
      className={`rounded-xl border border-[#E10600]/45 bg-[#E10600]/10 p-4 flex flex-wrap items-center justify-between gap-3 ${className || ''}`}
    >
      <div className="flex items-start gap-2.5 text-xs text-rose-200">
        <AlertTriangle className="h-4 w-4 text-[#FF3030] shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-white">{title}: </span>
          <span>{message}</span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="pitwall-btn-ghost px-3 py-1.5 text-xs font-medium"
          >
            {retryLabel}
          </button>
        )}
        {onFallbackToSimulated && (
          <button
            type="button"
            onClick={onFallbackToSimulated}
            className="pitwall-btn-primary px-3 py-1.5 text-xs"
          >
            Switch to Simulated
          </button>
        )}
      </div>
    </div>
  );
}
