import { ArrowRight, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CircuitMapSvg } from '../CircuitMapSvg';
import type { CircuitInfo } from '../../types';

export interface CircuitIntelligenceCardProps {
  event: string;
  circuit?: CircuitInfo;
}

export function CircuitIntelligenceCard({ event, circuit }: CircuitIntelligenceCardProps) {
  return (
    <section className="h-full rounded-xl border border-white/10 bg-[#101722] p-4 sm:p-5 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-4 w-[3px] rounded-full bg-[#E10600] shrink-0" aria-hidden="true" />
            <MapPin className="h-4 w-4 text-[#E10600] shrink-0" />
            <h2 className="font-display text-sm font-semibold text-[#F2F4F7] truncate">
              Circuit Intelligence
            </h2>
          </div>
          <Link
            to="/circuits"
            className="pitwall-btn-ghost inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium shrink-0"
          >
            <span>Explore</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="mb-3">
          <div className="text-sm font-semibold text-[#F2F4F7] truncate">
            {circuit ? circuit.circuit : event}
          </div>
          <div className="text-[11px] text-[#9BA5B4]">
            {circuit ? `${circuit.country} · ${circuit.downforce} downforce` : 'Circuit details'}
          </div>
        </div>

        <div className="rounded-lg border border-white/10 bg-[#080B10]/80 p-2.5">
          <CircuitMapSvg event={event} />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
        <div className="rounded-lg border border-white/10 bg-[#151E2A] px-2.5 py-2">
          <div className="text-[9.5px] font-mono uppercase text-[#9BA5B4]">Length</div>
          <div className="mt-0.5 font-mono font-semibold text-[#F2F4F7] tabular-nums">
            {circuit ? `${circuit.length_km} km` : 'Unavailable'}
          </div>
        </div>
        <div className="rounded-lg border border-white/10 bg-[#151E2A] px-2.5 py-2">
          <div className="text-[9.5px] font-mono uppercase text-[#9BA5B4]">Turns</div>
          <div className="mt-0.5 font-mono font-semibold text-[#F2F4F7] tabular-nums">
            {circuit?.turns != null ? circuit.turns : 'Unavailable'}
          </div>
        </div>
        <div className="rounded-lg border border-white/10 bg-[#151E2A] px-2.5 py-2">
          <div className="text-[9.5px] font-mono uppercase text-[#9BA5B4]">DRS Zones</div>
          <div className="mt-0.5 font-mono font-semibold text-[#F2F4F7] tabular-nums">
            {circuit?.drs_zones != null ? circuit.drs_zones : 'Unavailable'}
          </div>
        </div>
      </div>
    </section>
  );
}
