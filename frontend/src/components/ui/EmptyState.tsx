import { DatabaseZap, Construction } from 'lucide-react';
import { ReactNode } from 'react';

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  message?: string;
  description?: string;
  notBuiltYet?: boolean;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  message,
  description,
  notBuiltYet = false,
  action,
  className,
}: EmptyStateProps) {
  const displayMessage = message || description;
  const DefaultIcon = notBuiltYet ? Construction : DatabaseZap;
  const Icon = icon ? (icon as React.ReactElement) : <DefaultIcon className="h-5 w-5" />;

  return (
    <div
      className={`rounded-xl border border-white/[0.08] bg-[#12151e] p-8 text-center flex flex-col items-center justify-center gap-3 ${className || ''}`}
    >
      <div className="h-11 w-11 rounded-full bg-[#171b26] border border-white/[0.1] flex items-center justify-center text-[#ff1e2d]">
        {Icon}
      </div>
      <div>
        <h3 className="font-display text-sm font-semibold text-slate-100">{title}</h3>
        {displayMessage && (
          <p className="mt-1 text-xs text-slate-400 max-w-md mx-auto">{displayMessage}</p>
        )}
      </div>
      {action}
    </div>
  );
}
