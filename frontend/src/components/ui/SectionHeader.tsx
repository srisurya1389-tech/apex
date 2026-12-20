import { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ChevronRight, Home } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  actions?: ReactNode;
  meta?: ReactNode;
  breadcrumb?: string;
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
  breadcrumb,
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
      <div
        className="absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-[#E10600] via-[#E10600] to-[#E10600]/30"
        aria-hidden="true"
      />
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[10.5px] font-mono text-[#9BA5B4]">
        <Link
          to="/command"
          className="inline-flex items-center gap-1 hover:text-[#F2F4F7] transition-colors"
        >
          <Home className="h-3 w-3 text-[#E10600]" />
          <span>Command Center</span>
        </Link>
        <ChevronRight className="h-3 w-3 text-[#6e7b8f]" />
        <span className="text-[#F2F4F7] truncate">{breadcrumb || title}</span>
      </nav>

      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="min-w-0">
          {eyebrow && (
            <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#FF3030] font-semibold">
              {eyebrow}
            </div>
          )}
          <div className="mt-0.5 flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#F2F4F7]">
              {title}
            </h1>
            {badge}
          </div>
          {subtitle && <p className="mt-1 text-xs text-[#9BA5B4] leading-relaxed">{subtitle}</p>}
          {meta && <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">{meta}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
      </div>
      {children}
    </motion.section>
  );
}
