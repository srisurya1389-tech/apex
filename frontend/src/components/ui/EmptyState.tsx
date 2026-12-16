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
    <div className={`rounded-xl border border-[#1f2330] bg-[#11131a] p-8 text-center flex flex-col items-center justify-center gap-3 ${className || ''}`}>
      <div className="h-11 w-11 rounded-full bg-[#1a1d28] border border-[#282d3d] flex items-center justify-center text-[#e10600]">
        {Icon}
      </div>
      <div>
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        <p className="mt-1 text-xs text-[#8b909c] max-w-md mx-auto">{displayMessage}</p>
      </div>
      {action}
    </div>
  );
}