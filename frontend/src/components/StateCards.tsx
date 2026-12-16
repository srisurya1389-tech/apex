import { AlertTriangle, Construction, DatabaseZap } from 'lucide-react';
import { ReactNode } from 'react';

export function EmptyState({
  title,
  description,
  notBuiltYet = false,
  action,
}: {
  title: string;
  description: string;
  notBuiltYet?: boolean;
  action?: ReactNode;
}) {
  const Icon = notBuiltYet ? Construction : DatabaseZap;
  return (
    <div className="rounded-xl border border-[#1f2330] bg-[#11131a] p-8 text-center flex flex-col items-center justify-center gap-3">
      <div className="h-11 w-11 rounded-full bg-[#1a1d28] border border-[#282d3d] flex items-center justify-center text-[#e10600]">
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        <p className="mt-1 text-xs text-[#8b909c] max-w-md mx-auto">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function ErrorState({
  message,
  onFallbackToSimulated,
  onRetry,
}: {
  message: string;
  onFallbackToSimulated?: () => void;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-xl border border-[#e10600]/40 bg-[#e10600]/10 p-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-start gap-2.5 text-xs text-red-200">
        <AlertTriangle className="h-4 w-4 text-[#e10600] shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-white">Data unavailable: </span>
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
            Retry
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
