import { ReactNode } from 'react';
import { motion } from 'framer-motion';

export interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  actions?: ReactNode;
  meta?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  badge,
  actions,
  meta,
  children,
  className,
}: SectionHeaderProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className={`telemetry-panel relative overflow-hidden rounded-xl p-4 sm:p-5 space-y-3 ${className || ''}`}
    >
      <div className="absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-[#ff1e2d] via-[#ff1e2d] to-[#ff1e2d]/30" aria-hidden="true" />
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="min-w-0">
          {eyebrow && (
            <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#ff1e2d] font-semibold">
              {eyebrow}
            </div>
          )}
          <div className="mt-0.5 flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-50">{title}</h1>
            {badge}
          </div>
          {subtitle && <p className="mt-1 text-xs text-slate-400 leading-relaxed">{subtitle}</p>}
          {meta && <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">{meta}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
      </div>
      {children}
    </motion.section>
  );
}
