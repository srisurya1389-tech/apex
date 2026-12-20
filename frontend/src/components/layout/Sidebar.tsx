import { NavLink, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Database,
  Disc,
  FileText,
  Flag,
  Home,
  MapPin,
  Sigma,
} from 'lucide-react';
import type { DataSourceMode, NavPageId, StatusBadgeState, SupabaseStatus } from '../../types';

const NAV_SECTIONS: { id: NavPageId; label: string; icon: typeof Home; path: string }[] = [
  { id: 'command', label: 'Command Center', icon: Home, path: '/command' },
  { id: 'degradation', label: 'Tyre Degradation Lab', icon: Disc, path: '/degradation' },
  { id: 'telemetry', label: 'Telemetry Lab', icon: Activity, path: '/telemetry' },
  { id: 'circuits', label: 'Circuit Intelligence', icon: MapPin, path: '/circuits' },
  { id: 'strategy', label: 'Strategy Simulator', icon: Flag, path: '/strategy' },
  { id: 'performance', label: 'Performance Intelligence', icon: BarChart3, path: '/performance' },
  { id: 'math', label: 'Mathematics Engine', icon: Sigma, path: '/math' },
  { id: 'reports', label: 'Reports & Exports', icon: FileText, path: '/reports' },
];

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  sourceMode?: DataSourceMode;
  statusState?: StatusBadgeState;
}

export function Sidebar({
  isOpen,
  onClose,
  sourceMode = 'simulated',
  statusState = 'simulated',
}: SidebarProps) {
  const location = useLocation();
  const [supaStatus, setSupaStatus] = useState<SupabaseStatus | null>(null);

  useEffect(() => {
    fetch('/api/supabase/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: SupabaseStatus | null) => {
        if (d) setSupaStatus(d);
      })
      .catch(() => {});
  }, []);

  const dotColor =
    statusState === 'connected'
      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.75)]'
      : statusState === 'loading'
        ? 'bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.75)]'
        : statusState === 'unavailable'
          ? 'bg-[#ff1e2d] shadow-[0_0_8px_rgba(255,30,45,0.75)]'
          : 'bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.7)]';

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/70 backdrop-blur-[2px] lg:hidden"
            onClick={onClose}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 w-[236px] flex flex-col justify-between border-r border-white/[0.08] bg-gradient-to-b from-[#17090d] via-[#0d0e14] to-[#090b0f] transition-transform duration-200 lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Primary Sidebar"
      >
        <div className="flex flex-col min-h-0">
          <div className="px-4 pt-4 pb-3.5 border-b border-white/[0.08]">
            <div className="flex items-center gap-2.5">
              <svg viewBox="0 0 48 16" className="h-4 w-9 shrink-0" aria-hidden="true">
                <path d="M2 14 L13 2 L34 2 L29 7 L16 7 L10 14 Z" fill="#ff1e2d" />
                <path d="M27 14 L38 2 L45 2 L34 14 Z" fill="#ff1e2d" />
              </svg>
              <div className="min-w-0">
                <span className="font-display text-[15px] font-bold tracking-tight text-slate-50 whitespace-nowrap block leading-none">
                  APEX <span className="text-[#ff1e2d]">TYRE LAB</span>
                </span>
              </div>
            </div>
            <p className="mt-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-slate-400">
              Telemetry · Algebra · Strategy
            </p>
          </div>

          <nav className="px-2.5 py-3.5 flex flex-col gap-1 overflow-y-auto">
            <div className="px-3 pb-1.5 text-[9.5px] font-mono uppercase tracking-[0.18em] text-slate-500">
              Pit Wall Modules
            </div>
            {NAV_SECTIONS.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.path;
              return (
                <NavLink
                  key={item.id}
                  to={item.path}
                  onClick={onClose}
                  end
                  className={({ isActive }: { isActive: boolean }) =>
                    `relative w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[12.5px] font-medium transition-all ${
                      isActive
                        ? 'text-white bg-gradient-to-r from-[#ff1e2d]/18 via-[#ff1e2d]/8 to-transparent border border-[#ff1e2d]/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]'
                        : 'text-slate-400 border border-transparent hover:bg-white/[0.04] hover:text-slate-100'
                    }`
                  }
                >
                  {active && (
                    <motion.span
                      layoutId="activeSidebarRail"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#ff1e2d]"
                    />
                  )}
                  <Icon className={`h-4 w-4 shrink-0 transition-colors ${active ? 'text-[#ff1e2d]' : 'text-slate-500'}`} />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="p-3 space-y-2 border-t border-white/[0.06] bg-[#0a0c11]/70">
          <div className="rounded-lg border border-white/[0.08] bg-[#12151e] px-3 py-2.5">
            <div className="flex items-center gap-2.5">
              <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${dotColor}`} aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-slate-100 truncate">
                  {sourceMode === 'fastf1' ? 'FastF1 + OpenF1' : 'Simulated Engine'}
                </div>
                <div className="text-[10px] font-mono text-slate-400 truncate">f1-circuits GeoJSON</div>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-white/[0.08] bg-[#12151e] px-3 py-2 flex items-center gap-2.5">
            <Database
              className={`h-3.5 w-3.5 shrink-0 ${
                supaStatus?.postgres_connected
                  ? 'text-emerald-400'
                  : supaStatus?.supabase_url_configured
                    ? 'text-cyan-400'
                    : 'text-slate-400'
              }`}
            />
            <div className="min-w-0">
              <div className="text-[10.5px] font-semibold text-slate-200 truncate">
                {supaStatus?.postgres_connected
                  ? `Supabase (${supaStatus.schema})`
                  : supaStatus?.supabase_url_configured
                    ? `Supabase Linked (${supaStatus.schema})`
                    : 'Local SQLite Cache'}
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                {supaStatus?.postgres_connected
                  ? 'Postgres 17 · RLS active'
                  : supaStatus?.supabase_url_configured
                    ? 'SQLite active · Schema ready'
                    : 'SQLAlchemy persistence'}
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
