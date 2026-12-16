import { Sigma } from 'lucide-react';
import { useState } from 'react';
import {
  LinearSystemsSection,
  LinearTransformationsSection,
  MatricesSection,
  VectorSpacesSection,
  VectorsSection,
} from '../components/math/Modules1to5';
import {
  EigenvaluesSection,
  ReciprocalSection,
  SvdSection,
  TheoryEq1Section,
  TheoryEq2Section,
} from '../components/math/Modules6to10';

const SYLLABUS_INDEX = [
  { id: 'module-1', num: '01', name: 'Scalars & Vectors' },
  { id: 'module-2', num: '02', name: 'Vector Spaces' },
  { id: 'module-3', num: '03', name: 'Matrices & Determinants' },
  { id: 'module-4', num: '04', name: 'Linear Transformations' },
  { id: 'module-5', num: '05', name: 'Linear Systems' },
  { id: 'module-6', num: '06', name: 'Eigenvalues & Eigenvectors' },
  { id: 'module-7', num: '07', name: 'Theory of Equations I' },
  { id: 'module-8', num: '08', name: 'Theory of Equations II' },
  { id: 'module-9', num: '09', name: 'Reciprocal Equations' },
  { id: 'module-10', num: '10', name: 'SVD' },
];

export function MathematicsEngine() {
  const [selectedId, setSelectedId] = useState<string>('all');

  const handleJump = (id: string) => {
    if (selectedId !== 'all') {
      setSelectedId(id);
      return;
    }
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const show = (id: string) => selectedId === 'all' || selectedId === id;

  return (
    <div className="space-y-4">
      <div className="telemetry-panel relative overflow-hidden rounded-xl p-4 sm:p-5 space-y-3">
        <div className="absolute inset-y-0 left-0 w-[3px] bg-[#e10600]" aria-hidden="true" />
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#e10600] font-semibold">
              NUMERICAL WORKBENCH · 10 APPLIED ALGEBRA MODULES
            </div>
            <h1 className="mt-0.5 text-base sm:text-lg font-bold tracking-tight text-white flex items-center gap-2">
              <Sigma className="h-4 w-4 text-[#e10600]" />
              <span>Mathematics Engine — 10 Syllabus Modules</span>
            </h1>
            <p className="text-xs text-[#8b909c]">
              Interactive linear algebra, numerical methods, and standalone polynomial experiments with step-by-step proofs
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedId('all')}
              className={`rounded-md px-2.5 py-1.5 text-[11px] font-medium border ${
                selectedId === 'all'
                  ? 'border-[#e10600] bg-[#e10600]/20 text-white'
                  : 'border-[#232838] bg-[#0d0f15] text-[#8b909c] hover:text-white'
              }`}
            >
              Show All 10 Sections
            </button>
            <button
              type="button"
              onClick={() => setSelectedId(selectedId === 'all' ? 'module-1' : 'all')}
              className="rounded-md px-2.5 py-1.5 text-[11px] font-medium border border-[#232838] bg-[#0d0f15] text-[#8b909c] hover:text-white"
            >
              {selectedId === 'all' ? 'Single-Module Focus' : 'Back to Full List'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5" role="navigation" aria-label="Mathematics syllabus index">
          {SYLLABUS_INDEX.map((item) => {
            const active = selectedId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleJump(item.id)}
                className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                  active
                    ? 'border-[#e10600] bg-[#e10600]/20 text-white font-semibold'
                    : 'border-[#232838] bg-[#0d0f15] text-gray-300 hover:border-[#e10600]/50 hover:text-white'
                }`}
              >
                <span className="font-mono text-[#e10600]">{item.num}</span>
                <span className="truncate">{item.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {show('module-1') && <VectorsSection />}
      {show('module-2') && <VectorSpacesSection />}
      {show('module-3') && <MatricesSection />}
      {show('module-4') && <LinearTransformationsSection />}
      {show('module-5') && <LinearSystemsSection />}
      {show('module-6') && <EigenvaluesSection />}
      {show('module-7') && <TheoryEq1Section />}
      {show('module-8') && <TheoryEq2Section />}
      {show('module-9') && <ReciprocalSection />}
      {show('module-10') && <SvdSection />}
    </div>
  );
}
