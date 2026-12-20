import { motion } from 'framer-motion';
import { ArrowRight, Flag, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { CircuitInfo, DataSourceMode } from '../../types';

export interface CinematicHeroProps {
  season: number;
  event: string;
  session: string;
  driver: string;
  compound: string;
  sourceMode: DataSourceMode;
  fallback?: boolean;
  circuit?: CircuitInfo;
}

export function CinematicHero({
  season,
  event,
  session,
  driver,
  compound,
  sourceMode,
  fallback,
  circuit,
}: CinematicHeroProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
      className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#101722] min-h-[210px] sm:min-h-[235px] flex items-stretch"
      aria-label="Cinematic Grand Prix Hero"
    >
      {/* Background F1 Racing Car Local Asset */}
      <motion.img
        src="/assets/f1-hero-car.jpg"
        alt="Formula 1 car under dark trackside lighting"
        initial={{ scale: 1.04 }}
        animate={{ scale: 1 }}
        transition={{ duration: 1.1, ease: 'easeOut' }}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center sm:object-right opacity-75 select-none"
      />

      {/* Dark Graphite Cinematic Vignette & Left Readability Gradient */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(95deg, rgba(8,11,16,0.97) 0%, rgba(8,11,16,0.88) 44%, rgba(16,23,34,0.42) 78%, rgba(8,11,16,0.72) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Restrained Racing Red Light Streaks */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="hero-streak absolute -left-16 bottom-6 h-[2px] w-[58%] rounded-full"
          style={{
            background: 'linear-gradient(90deg, transparent, #E10600 45%, #FF3030 75%, transparent)',
          }}
        />
        <div
          className="hero-streak absolute left-8 bottom-10 h-[1px] w-[42%] rounded-full opacity-55"
          style={{
            background: 'linear-gradient(90deg, transparent, rgba(255,48,48,0.75), transparent)',
            animationDelay: '1.8s',
          }}
        />
        <div
          className="absolute inset-x-0 top-0 h-[2px]"
          style={{
            background: 'linear-gradient(90deg, #E10600 0%, rgba(255,48,48,0.35) 50%, transparent 90%)',
          }}
        />
      </div>

      {/* Foreground Content */}
      <div className="relative z-10 flex w-full flex-col justify-between p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E10600]/40 bg-[#E10600]/15 px-3 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-[0.18em] text-[#FF3030]">
              <Flag className="h-3 w-3" />
              <span>
                {season} FORMULA 1 WORKSTATION · {session}
              </span>
            </div>

            <h2 className="mt-2.5 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F2F4F7]">
              {event}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#9BA5B4] flex flex-wrap items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-[#E10600] shrink-0" />
              <span>
                {circuit ? `${circuit.circuit} · ${circuit.country}` : 'Grand Prix Telemetry & Degradation Lab'}
              </span>
              <span className="text-white/25">|</span>
              <span className="font-mono text-[#F2F4F7]">
                {driver} · {compound === 'ALL' ? 'All Compounds' : compound}
              </span>
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <span
              className={`rounded-full px-3 py-1 text-[10.5px] font-mono font-semibold border backdrop-blur-sm ${
                fallback
                  ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                  : sourceMode === 'fastf1'
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-amber-400/35 bg-amber-500/10 text-amber-200'
              }`}
            >
              {fallback ? 'SIMULATED FALLBACK' : sourceMode === 'fastf1' ? 'HISTORICAL FASTF1' : 'SIMULATED DATA'}
            </span>
          </div>
        </div>

        {/* Bottom Metadata Strip & Quick Navigation */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <span className="rounded-md border border-white/10 bg-[#080B10]/80 px-2.5 py-1 text-[#9BA5B4]">
              Length: <strong className="text-[#F2F4F7]">{circuit ? `${circuit.length_km} km` : 'Unavailable'}</strong>
            </span>
            <span className="rounded-md border border-white/10 bg-[#080B10]/80 px-2.5 py-1 text-[#9BA5B4]">
              Laps: <strong className="text-[#F2F4F7]">{circuit ? circuit.race_laps : 'Unavailable'}</strong>
            </span>
            <span className="rounded-md border border-white/10 bg-[#080B10]/80 px-2.5 py-1 text-[#9BA5B4]">
              Turns: <strong className="text-[#F2F4F7]">{circuit?.turns != null ? circuit.turns : 'Unavailable'}</strong>
            </span>
            <span className="rounded-md border border-white/10 bg-[#080B10]/80 px-2.5 py-1 text-[#9BA5B4]">
              DRS Zones: <strong className="text-[#F2F4F7]">{circuit?.drs_zones != null ? circuit.drs_zones : 'Unavailable'}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/degradation"
              className="pitwall-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
            >
              <span>Open Degradation Lab</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
