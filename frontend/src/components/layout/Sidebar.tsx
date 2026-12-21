import { NavLink, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  BarChart3,
  Disc,
  FileText,
  Flag,
  Home,
  MapPin,
  Sigma,
} from 'lucide-react';
import type { DataSourceMode, NavPageId, StatusBadgeState } from '../../types';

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

  const dotColor =
    statusState === 'connected'
      ? 'bg-emerald-400'
      : statusState === 'loading'
        ? 'bg-cyan-400'
        : statusState === 'unavailable'
          ? 'bg-[#FF3030]'
          : 'bg-amber-400';

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/75 backdrop-blur-[2px] lg:hidden"
            onClick={onClose}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 w-[224px] flex flex-col justify-between border-r border-white/10 bg-[#0B1018] transition-transform duration-200 lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Primary Sidebar"
      >
        <div className="flex flex-col min-h-0">
          {/* Top Branding */}
          <div className="px-4 pt-5 pb-4 border-b border-white/10">
            <div className="flex items-center gap-2">
              <svg viewBox="0 0 48 16" className="h-3.5 w-8 shrink-0" aria-hidden="true">
                <path d="M2 14 L13 2 L34 2 L29 7 L16 7 L10 14 Z" fill="#E10600" />
                <path d="M27 14 L38 2 L45 2 L34 14 Z" fill="#FF3030" />
              </svg>
              <span className="font-display text-[13.5px] font-bold tracking-tight text-[#F2F4F7] whitespace-nowrap leading-none">
                APEX <span className="text-[#E10600]">TYRE LAB</span>
              </span>
            </div>
            <p className="mt-1.5 text-[9.5px] font-mono uppercase tracking-[0.14em] leading-snug text-[#9BA5B4]">
              F1 Telemetry · Linear Algebra
            </p>
          </div>

          {/* Primary Navigation (Swiss Monospace Index + Labels) */}
          <nav className="px-2 py-4 flex flex-col gap-1 overflow-y-auto" aria-label="Dashboard modules">
            {NAV_SECTIONS.map((item, idx) => {
              const Icon = item.icon;
              const active = location.pathname === item.path;
              const num = String(idx + 1).padStart(2, '0');
              return (
                <NavLink
                  key={item.id}
                  to={item.path}
                  onClick={onClose}
                  end
                  aria-current={active ? 'page' : undefined}
                  className={({ isActive }: { isActive: boolean }) =>
                    `group relative w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[11px] font-medium transition-all duration-150 ${
                      isActive
                        ? 'bg-[#E10600] text-white shadow-[0_6px_18px_-6px_rgba(225,6,0,0.65)]'
                        : 'text-[#9BA5B4] hover:bg-[#151E2A] hover:text-[#F2F4F7]'
                    }`
                  }
                >
                  {active && (
                    <motion.span
                      layoutId="activeSidebarRail"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute -left-2 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#FF3030]"
                    />
                  )}
                  <span
                    className={`font-mono text-[9.5px] tabular-nums shrink-0 ${
                      active ? 'text-white/90 font-semibold' : 'text-[#6e7b8f] group-hover:text-[#9BA5B4]'
                    }`}
                  >
                    {num}
                  </span>
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 ${
                      active ? 'text-white' : 'text-[#9BA5B4] group-hover:text-[#FF3030]'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Bottom Motorsport Engineering Visual & Motto */}
        <div className="px-4 py-4 border-t border-white/10 space-y-3 bg-gradient-to-t from-[#080B10] to-transparent">
          {/* Restrained aerodynamic telemetry vector graphic */}
          <svg
            viewBox="0 0 180 34"
            className="w-full h-8 opacity-85"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="sidebarAeroGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#E10600" stopOpacity="0.1" />
                <stop offset="55%" stopColor="#E10600" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#FF3030" stopOpacity="0.15" />
              </linearGradient>
            </defs>
            <path
              d="M4 26 Q 48 25, 76 16 T 138 11 L 176 9"
              fill="none"
              stroke="url(#sidebarAeroGrad)"
              strokeWidth="1.6"
            />
            <path
              d="M12 30 Q 64 29, 98 22 T 168 18"
              fill="none"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <circle cx="138" cy="11" r="2.2" fill="#FF3030" />
          </svg>

          <div className="space-y-0.5 font-display text-[11px] font-bold tracking-[0.22em] text-[#9BA5B4] uppercase">
            <div className="text-[#F2F4F7]">ENGINEER</div>
            <div className="text-[#E10600]">ANALYSE</div>
            <div>OPTIMIZE</div>
          </div>

          <div className="pt-2 border-t border-white/[0.06] flex items-center gap-2 text-[10px] font-mono text-[#9BA5B4]">
            <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${dotColor}`} aria-hidden="true" />
            <span className="truncate">
              {sourceMode === 'fastf1' ? 'FastF1 + OpenF1' : 'Simulated Engine'}
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
