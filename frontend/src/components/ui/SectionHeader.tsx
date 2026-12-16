import { ReactNode } from 'react';
import { motion } from 'framer-motion';

export interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  badge,
  actions,
  className,
}: SectionHeaderProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className={`telemetry-panel relative overflow-hidden rounded-xl px-4 sm:px-5 py-3.5 ${className || ''}`}
    >
      <div className="absolute inset-y-0 left-0 w-[3px] bg-[#e10600]" aria-hidden="true" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          {eyebrow && (
            <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#e10600] font-semibold">
              {eyebrow}
            </div>
          )}
          <div className="mt-0.5 flex flex-wrap items-center gap-2">
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">{title}</h1>
            {badge}
          </div>
          {subtitle && <p className="mt-0.5 text-xs text-[#94a3b8]">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </motion.section>
  );
}
