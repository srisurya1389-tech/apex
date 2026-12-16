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
      ? 'bg-emerald-400'
      : statusState === 'loading'
        ? 'bg-sky-400'
        : statusState === 'unavailable'
          ? 'bg-[#e10600]'
          : 'bg-amber-400';

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/60 lg:hidden"
            onClick={onClose}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 w-[230px] flex flex-col justify-between border-r border-[#1f2330] bg-gradient-to-b from-[#1f070a] via-[#11080c] to-[#090a0f] transition-transform duration-200 lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Primary Sidebar"
      >
        <div>
          <div className="px-4 pt-4 pb-3.5 border-b border-white/10">
            <div className="flex items-center gap-2">
              <svg viewBox="0 0 48 16" className="h-4 w-10 shrink-0" aria-hidden="true">
                <path d="M2 14 L13 2 L34 2 L29 7 L16 7 L10 14 Z" fill="#e10600" />
                <path d="M27 14 L38 2 L45 2 L34 14 Z" fill="#e10600" />
              </svg>
              <span className="text-[14.5px] font-extrabold tracking-wide text-white whitespace-nowrap">
                APEX TYRE LAB
              </span>
            </div>
            <p className="mt-1 text-[10.5px] tracking-wide text-[#8b909c]">
              Mathematics • Data • Performance
            </p>
          </div>

          <nav className="px-2.5 py-3 flex flex-col gap-1">
            <div className="px-3 pb-1.5 text-[9.5px] font-mono uppercase tracking-[0.18em] text-[#6d7485]">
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
                    `relative w-full flex items-center gap-2.5 rounded-md px-3 py-2 text-left text-[12.5px] font-medium transition-colors ${
                      isActive
                        ? 'text-white bg-[#240a0d]'
                        : 'text-[#9ba1ae] hover:bg-white/[0.04] hover:text-white'
                    }`
                  }
                >
                  {active && (
                    <motion.span
                      layoutId="activeSidebarRail"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute left-0 top-1 bottom-1 w-[3px] rounded-r bg-[#e10600]"
                    />
                  )}
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#e10600]' : 'text-[#8b909c]'}`} />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="p-3 space-y-2 border-t border-white/5">
          <div className="relative overflow-hidden rounded-lg border border-white/10 bg-[#120b0e] px-3 py-2.5">
            <div className="flex items-center gap-2.5">
              <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${dotColor}`} aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-gray-200 truncate">
                  {sourceMode === 'fastf1' ? 'FastF1 + OpenF1' : 'Simulated Engine'}
                </div>
                <div className="text-[10.5px] text-[#8b909c] truncate">bacinger/f1-circuits GeoJSON</div>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-white/10 bg-[#0d0f15] px-3 py-2 flex items-center gap-2">
            <Database
              className={`h-3.5 w-3.5 shrink-0 ${
                supaStatus?.postgres_connected
                  ? 'text-emerald-400'
                  : supaStatus?.supabase_url_configured
                    ? 'text-sky-400'
                    : 'text-[#8b909c]'
              }`}
            />
            <div className="min-w-0">
              <div className="text-[10.5px] font-semibold text-gray-200 truncate">
                {supaStatus?.postgres_connected
                  ? `Supabase (${supaStatus.schema})`
                  : supaStatus?.supabase_url_configured
                    ? `Supabase Linked (${supaStatus.schema})`
                    : 'Local SQLite Cache'}
              </div>
              <div className="text-[10px] text-[#8b909c] truncate">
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
