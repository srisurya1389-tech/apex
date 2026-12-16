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
    <div className={`rounded-xl border border-[#e10600]/40 bg-[#e10600]/10 p-4 flex flex-wrap items-center justify-between gap-3 ${className || ''}`}>
      <div className="flex items-start gap-2.5 text-xs text-red-200">
        <AlertTriangle className="h-4 w-4 text-[#e10600] shrink-0 mt-0.5" />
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
            className="rounded-lg border border-[#2b3040] bg-[#11131a] px-3 py-1.5 text-xs font-medium text-gray-200 hover:text-white"
          >
            {retryLabel}
          </button>
        )}
        {onFallbackToSimulated && (
          <button
            type="button"
            onClick={onFallbackToSimulated}
            className="rounded-lg bg-[#e10600] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#c50500]"
          >
            Switch to Simulated
          </button>
        )}
      </div>
    </div>
  );
}