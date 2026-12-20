import { Sigma } from 'lucide-react';
import { useState } from 'react';
import { SectionHeader } from '../components/ui';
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
      <SectionHeader
        eyebrow="NUMERICAL WORKBENCH · 10 APPLIED ALGEBRA MODULES"
        title="Mathematics Engine — 10 Syllabus Modules"
        badge={<Sigma className="h-4 w-4 text-[#ff1e2d]" />}
        subtitle="Interactive linear algebra, numerical methods, and standalone polynomial experiments with step-by-step proofs"
        actions={
          <>
            <button
              type="button"
              onClick={() => setSelectedId('all')}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium border transition-all ${
                selectedId === 'all'
                  ? 'border-[#ff1e2d]/70 bg-[#ff1e2d]/16 text-white'
                  : 'border-white/[0.08] bg-[#171b26] text-slate-400 hover:border-white/[0.16] hover:text-white'
              }`}
            >
              Show All 10 Sections
            </button>
            <button
              type="button"
              onClick={() => setSelectedId(selectedId === 'all' ? 'module-1' : 'all')}
              className="pitwall-btn-ghost px-2.5 py-1.5 text-[11px] font-medium"
            >
              {selectedId === 'all' ? 'Single-Module Focus' : 'Back to Full List'}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 pt-1 border-t border-white/[0.06]" role="navigation" aria-label="Mathematics syllabus index">
          {SYLLABUS_INDEX.map((item) => {
            const active = selectedId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleJump(item.id)}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition-all ${
                  active
                    ? 'border-[#ff1e2d]/70 bg-[#ff1e2d]/16 text-white font-semibold'
                    : 'border-white/[0.08] bg-[#171b26] text-slate-300 hover:border-[#ff1e2d]/45 hover:text-white'
                }`}
              >
                <span className="font-mono text-[#ff1e2d]">{item.num}</span>
                <span className="truncate">{item.name}</span>
              </button>
            );
          })}
        </div>
      </SectionHeader>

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
